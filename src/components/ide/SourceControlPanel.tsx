"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, GitBranch, History, Loader2, RotateCcw } from "lucide-react";
import {
  diffTrees,
  loadGuestSnapshots,
  saveGuestSnapshots,
  type Snapshot,
} from "@/lib/snapshots";
import type { TreeNode } from "@/lib/workspace";

interface SourceControlPanelProps {
  mode: "guest" | "cloud";
  projectId?: string;
  tree: TreeNode[];
  readOnly: boolean;
  repoUrl: string | null;
  onRepoUrlChange: (repoUrl: string | null) => void;
  onRestore: (tree: TreeNode[]) => void;
  onNotice: (text: string) => void;
}

/**
 * Local version history: commit = snapshot of the whole tree, restore =
 * go back to a snapshot. This does NOT push to GitHub yet (needs OAuth);
 * the linked repo URL is stored for reference / import origin.
 */
export default function SourceControlPanel({
  mode,
  projectId,
  tree,
  readOnly,
  repoUrl,
  onRepoUrlChange,
  onRestore,
  onNotice,
}: SourceControlPanelProps) {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [latestTree, setLatestTree] = useState<TreeNode[] | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [repoInput, setRepoInput] = useState(repoUrl ?? "");
  const [restoreTarget, setRestoreTarget] = useState<Snapshot | null>(null);

  const [lastRepoUrl, setLastRepoUrl] = useState(repoUrl);
  if (repoUrl !== lastRepoUrl) {
    setLastRepoUrl(repoUrl);
    setRepoInput(repoUrl ?? "");
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === "guest") {
        const guest = loadGuestSnapshots();
        setSnapshots(guest);
        setLatestTree(guest[0]?.tree ?? null);
      } else if (projectId && !readOnly) {
        const res = await fetch(`/api/projects/${projectId}/commits`);
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        setSnapshots(data.commits ?? []);
        setLatestTree(data.latestTree ?? null);
      }
    } catch {
      setError("History load হয়নি।");
    } finally {
      setLoading(false);
    }
  }, [mode, projectId, readOnly]);

  useEffect(() => {
    // Loading panel data from the API / localStorage on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const changes = useMemo(
    () => diffTrees(tree, latestTree),
    [tree, latestTree],
  );

  const commit = async () => {
    if (!message.trim() || changes.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "guest") {
        const snapshot: Snapshot = {
          id: `guest-${Date.now()}`,
          message: message.trim(),
          createdAt: new Date().toISOString(),
          fileCount: diffTrees(tree, null).length,
          tree: JSON.parse(JSON.stringify(tree)) as TreeNode[],
        };
        const next = [snapshot, ...snapshots];
        if (!saveGuestSnapshots(next)) {
          setError(
            "Browser storage ভরে গেছে — পুরনো snapshot রাখা যাচ্ছে না। Login করে cloud project ব্যবহার করো।",
          );
          return;
        }
        setSnapshots(next);
        setLatestTree(snapshot.tree ?? null);
      } else {
        const res = await fetch(`/api/projects/${projectId}/commits`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: message.trim(), tree }),
        });
        if (!res.ok) throw new Error("commit failed");
        await load();
      }
      setMessage("");
      onNotice("✓ Commit হয়েছে — snapshot save হয়ে গেছে।");
    } catch {
      setError("Commit হয়নি — আবার চেষ্টা করো।");
    } finally {
      setBusy(false);
    }
  };

  const restore = async (snapshot: Snapshot) => {
    setBusy(true);
    setError(null);
    try {
      let snapshotTree = snapshot.tree ?? null;
      if (!snapshotTree && mode === "cloud" && projectId) {
        const res = await fetch(
          `/api/projects/${projectId}/commits/${snapshot.id}`,
        );
        if (!res.ok) throw new Error("restore failed");
        const data = await res.json();
        snapshotTree = data.commit.tree as TreeNode[];
      }
      if (!snapshotTree) throw new Error("no tree");
      onRestore(JSON.parse(JSON.stringify(snapshotTree)) as TreeNode[]);
      onNotice(`↩ "${snapshot.message}" snapshot-এ ফিরে গেছো।`);
      setRestoreTarget(null);
    } catch {
      setError("Restore হয়নি — আবার চেষ্টা করো।");
    } finally {
      setBusy(false);
    }
  };

  const saveRepoUrl = async () => {
    if (mode !== "cloud" || !projectId || readOnly) return;
    const value = repoInput.trim() || null;
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repoUrl: value }),
    });
    if (res.ok) {
      onRepoUrlChange(value);
      onNotice(
        value ? "✓ GitHub repo link save হয়েছে।" : "Repo link সরানো হয়েছে।",
      );
    } else {
      setError("Repo link save হয়নি।");
    }
  };

  if (readOnly) {
    return (
      <PanelShell>
        <p className="text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
          এটা অন্যের public project — version history শুধু owner দেখতে পারে।
          নিজের copy চাইলে উপরে Fork করো।
        </p>
      </PanelShell>
    );
  }

  return (
    <PanelShell>
      <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
        Commit মানে project-এর একটা snapshot এই IDE-তেই save রাখা — পরে যেকোনো
        snapshot-এ ফিরে যাওয়া যাবে। GitHub-এ push এখনো হয় না।
        {mode === "guest" && " Guest mode-এ snapshot এই browser-এ থাকে।"}
      </p>

      {mode === "cloud" && (
        <div className="mt-4">
          <label className="text-[12px] font-medium text-slate-600 dark:text-slate-300">
            GitHub repo link
          </label>
          <div className="mt-1 flex gap-1.5">
            <input
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[13px] outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-[#2a2a2a]"
            />
            <button
              type="button"
              onClick={() => void saveRepoUrl()}
              className="shrink-0 rounded-md border border-slate-300 px-2.5 py-1.5 text-[13px] transition hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
            >
              Save
            </button>
          </div>
        </div>
      )}

      <div className="mt-5">
        <h3 className="text-[12px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          পরিবর্তন ({changes.length})
        </h3>
        {loading ? (
          <p className="mt-2 flex items-center gap-2 text-[13px] text-slate-400">
            <Loader2 size={14} className="animate-spin" /> Load হচ্ছে…
          </p>
        ) : changes.length === 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-[13px] text-emerald-600 dark:text-emerald-400">
            <Check size={14} /> কোনো পরিবর্তন নেই — সব commit করা।
          </p>
        ) : (
          <ul className="mt-2 space-y-1">
            {changes.map((change) => (
              <li
                key={change.path}
                className="flex items-center gap-2 text-[13px]"
              >
                <span
                  className={`grid size-4 shrink-0 place-items-center rounded text-[10px] font-bold ${
                    change.kind === "added"
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : change.kind === "modified"
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        : "bg-red-500/15 text-red-600 dark:text-red-400"
                  }`}
                >
                  {change.kind === "added"
                    ? "A"
                    : change.kind === "modified"
                      ? "M"
                      : "D"}
                </span>
                <span className="truncate font-mono text-[12px]">
                  {change.path}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4">
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void commit();
          }}
          placeholder="Commit message (যেমন: login page যোগ করলাম)"
          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-[13px] outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-[#2a2a2a]"
        />
        <button
          type="button"
          disabled={busy || !message.trim() || changes.length === 0}
          onClick={() => void commit()}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-emerald-500 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <GitBranch size={15} />
          )}
          Commit
        </button>
        {error && <p className="mt-2 text-[13px] text-red-500">{error}</p>}
      </div>

      <div className="mt-6">
        <h3 className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <History size={13} /> History ({snapshots.length})
        </h3>
        {snapshots.length === 0 && !loading ? (
          <p className="mt-2 text-[13px] text-slate-400">
            এখনো কোনো commit নেই।
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {snapshots.map((snapshot) => (
              <li
                key={snapshot.id}
                className="rounded-lg border border-slate-200 p-2.5 dark:border-white/10"
              >
                <p className="text-[13px] font-medium leading-snug">
                  {snapshot.message}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {new Date(snapshot.createdAt).toLocaleString("en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  · {snapshot.fileCount}টা file
                </p>
                {restoreTarget?.id === snapshot.id ? (
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="text-[12px] text-amber-600 dark:text-amber-400">
                      বর্তমান code বদলে যাবে — নিশ্চিত?
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void restore(snapshot)}
                      className="rounded bg-amber-500 px-2 py-1 text-[12px] font-medium text-white disabled:opacity-50"
                    >
                      হ্যাঁ, restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestoreTarget(null)}
                      className="rounded px-2 py-1 text-[12px] text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      না
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRestoreTarget(snapshot)}
                    className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-emerald-600 transition hover:text-emerald-500 dark:text-emerald-400"
                  >
                    <RotateCcw size={12} /> এই snapshot-এ ফিরে যাও
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </PanelShell>
  );
}

function PanelShell({ children }: { children: React.ReactNode }) {
  return (
    <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-slate-50 px-3 py-3 dark:border-white/10 dark:bg-[#181818]">
      <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Source Control
      </h2>
      {children}
    </aside>
  );
}

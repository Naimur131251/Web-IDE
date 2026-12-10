"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

export interface SecretItem {
  key: string;
  value: string;
}

interface SecretsPanelProps {
  mode: "guest" | "cloud";
  projectId?: string;
  readOnly: boolean;
  loggedIn: boolean;
  onLoginClick: () => void;
  onSecretsChange: (secrets: Record<string, string>) => void;
}

/**
 * Env secrets for this project (owner only). Values are masked in the UI,
 * stored encrypted on the server, and injected into JS run + preview as
 * process.env.KEY / window.__ENV__.KEY. Never shared, forked or zipped.
 */
export default function SecretsPanel({
  mode,
  projectId,
  readOnly,
  loggedIn,
  onLoginClick,
  onSecretsChange,
}: SecretsPanelProps) {
  const [secrets, setSecrets] = useState<SecretItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const usable = mode === "cloud" && !readOnly && loggedIn;

  const load = useCallback(async () => {
    if (!usable || !projectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/secrets`);
      if (!res.ok) throw new Error("load failed");
      const data = await res.json();
      const items = (data.secrets ?? []) as SecretItem[];
      setSecrets(items);
      onSecretsChange(Object.fromEntries(items.map((s) => [s.key, s.value])));
    } catch {
      setError("Secrets load হয়নি।");
    } finally {
      setLoading(false);
    }
  }, [usable, projectId, onSecretsChange]);

  useEffect(() => {
    // Loading panel data from the API / localStorage on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const save = async () => {
    const key = newKey.trim();
    if (!key) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/secrets`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: newValue }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Secret save হয়নি।");
        return;
      }
      setNewKey("");
      setNewValue("");
      setEditing(null);
      await load();
    } catch {
      setError("Secret save হয়নি — আবার চেষ্টা করো।");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (key: string) => {
    setBusy(true);
    try {
      await fetch(`/api/projects/${projectId}/secrets`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!usable) {
    return (
      <PanelShell>
        <p className="text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
          {readOnly
            ? "এটা অন্যের public project — secret শুধু owner দেখতে পারে।"
            : "Env secrets cloud project-এ থাকে, যাতে server-এ encrypt করে রাখা যায়। Guest mode-এ secret নেই — login করে project খোলো।"}
        </p>
        {!loggedIn && (
          <button
            type="button"
            onClick={onLoginClick}
            className="mt-3 rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600"
          >
            Login
          </button>
        )}
      </PanelShell>
    );
  }

  return (
    <PanelShell>
      <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
        API key জাতীয় গোপন মান এখানে রাখো — code-এ লিখো না। JS run আর
        preview-তে পাবে <code className="font-mono">process.env.KEY</code> বা{" "}
        <code className="font-mono">window.__ENV__.KEY</code> দিয়ে। Share, fork
        বা ZIP-এ secret যায় না।
      </p>

      {loading ? (
        <p className="mt-3 flex items-center gap-2 text-[13px] text-slate-400">
          <Loader2 size={14} className="animate-spin" /> Load হচ্ছে…
        </p>
      ) : secrets.length === 0 ? (
        <p className="mt-3 text-[13px] text-slate-400">এখনো কোনো secret নেই।</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {secrets.map((secret) => (
            <li
              key={secret.key}
              className="rounded-lg border border-slate-200 p-2.5 dark:border-white/10"
            >
              <div className="flex items-center gap-1">
                <span className="min-w-0 flex-1 truncate font-mono text-[12px] font-semibold">
                  {secret.key}
                </span>
                <IconButton
                  label={shown.has(secret.key) ? "লুকাও" : "দেখাও"}
                  onClick={() =>
                    setShown((prev) => {
                      const next = new Set(prev);
                      if (next.has(secret.key)) next.delete(secret.key);
                      else next.add(secret.key);
                      return next;
                    })
                  }
                  icon={
                    shown.has(secret.key) ? (
                      <EyeOff size={14} />
                    ) : (
                      <Eye size={14} />
                    )
                  }
                />
                <IconButton
                  label="Edit"
                  onClick={() => {
                    setEditing(secret.key);
                    setNewKey(secret.key);
                    setNewValue(secret.value);
                  }}
                  icon={<Pencil size={14} />}
                />
                <IconButton
                  label="Delete"
                  onClick={() => void remove(secret.key)}
                  icon={<Trash2 size={14} />}
                />
              </div>
              <p className="mt-1 truncate font-mono text-[12px] text-slate-500 dark:text-slate-400">
                {shown.has(secret.key)
                  ? secret.value || "(খালি)"
                  : "••••••••••"}
              </p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 border-t border-slate-200 pt-3 dark:border-white/10">
        <h3 className="text-[12px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {editing ? `"${editing}" বদলাও` : "নতুন secret"}
        </h3>
        <input
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
          placeholder="KEY (যেমন: API_KEY)"
          className="mt-2 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 font-mono text-[13px] outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-[#2a2a2a]"
        />
        <input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="Value (গোপন মান)"
          type="password"
          className="mt-2 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 font-mono text-[13px] outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-[#2a2a2a]"
        />
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            disabled={busy || !newKey.trim()}
            onClick={() => void save()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Plus size={15} />
            )}
            {editing ? "Update করো" : "যোগ করো"}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setNewKey("");
                setNewValue("");
              }}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-white/15"
            >
              বাতিল
            </button>
          )}
        </div>
        {error && <p className="mt-2 text-[13px] text-red-500">{error}</p>}
      </div>
    </PanelShell>
  );
}

function IconButton({
  label,
  onClick,
  icon,
}: {
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="grid size-7 shrink-0 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
    >
      {icon}
    </button>
  );
}

function PanelShell({ children }: { children: React.ReactNode }) {
  return (
    <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-slate-50 px-3 py-3 dark:border-white/10 dark:bg-[#181818]">
      <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        <KeyRound size={13} /> Env Secrets
      </h2>
      {children}
    </aside>
  );
}

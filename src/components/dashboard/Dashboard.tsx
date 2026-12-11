"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Code2,
  Download,
  FolderGit2,
  GitFork,
  Globe,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { signOut, useSession } from "@/lib/auth-client";
import { TEMPLATES } from "@/lib/templates";
import AuthDialog from "@/components/ide/AuthDialog";
import ShareDialog from "@/components/ide/ShareDialog";
import InstallBanner from "./InstallBanner";
import { downloadProjectZip, readZipFile } from "@/lib/zip";

interface ProjectSummary {
  id: string;
  name: string;
  visibility: "private" | "public";
  fileCount: number;
  createdAt: string;
  updatedAt: string;
}

export default function Dashboard() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = useSession();
  const user = session?.user ?? null;

  const [dbConfigured, setDbConfigured] = useState<boolean | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [search, setSearch] = useState("");
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<ProjectSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<ProjectSummary | null>(null);
  const [uploading, setUploading] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    fetch("/api/config")
      .then((res) => res.json())
      .then((data) => setDbConfigured(Boolean(data.dbConfigured)))
      .catch(() => setDbConfigured(false));
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects");
      if (!res.ok) throw new Error("load failed");
      const data = await res.json();
      setProjects(data.projects ?? []);
    } catch {
      setProjects([]);
      setError("Project list load হয়নি।");
    }
  }, []);

  useEffect(() => {
    // Fetching the project list when the session is known.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user && dbConfigured) void loadProjects();
  }, [user, dbConfigured, loadProjects]);

  const toggleVisibility = async (project: ProjectSummary) => {
    const visibility = project.visibility === "public" ? "private" : "public";
    setProjects((prev) =>
      prev?.map((p) => (p.id === project.id ? { ...p, visibility } : p)) ?? prev,
    );
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility }),
    });
    if (!res.ok) void loadProjects();
  };

  const forkProject = async (project: ProjectSummary) => {
    const res = await fetch(`/api/projects/${project.id}/fork`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      router.push(`/editor/${data.project.id}`);
    } else {
      setError("Fork হয়নি।");
    }
  };

  const downloadZip = async (project: ProjectSummary) => {
    const res = await fetch(`/api/projects/${project.id}`);
    if (!res.ok) {
      setError("ZIP download হয়নি।");
      return;
    }
    const data = await res.json();
    downloadProjectZip(project.name, data.project.tree);
  };

  const uploadZip = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const imported = await readZipFile(file);
      const name = file.name.replace(/\.zip$/i, "").slice(0, 80) || "uploaded-project";
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          tree: imported.tree,
          openTabs: imported.firstFile ? [imported.firstFile] : [],
          activePath: imported.firstFile,
        }),
      });
      if (!res.ok) throw new Error("create failed");
      const data = await res.json();
      router.push(`/editor/${data.project.id}`);
    } catch (err) {
      const message =
        err instanceof Error && err.message === "ZIP_TOO_LARGE"
          ? "ZIP-টা বড় — text file মোট 1MB-এর মধ্যে রাখো।"
          : err instanceof Error && err.message === "ZIP_EMPTY"
            ? "ZIP-এ কোনো text/code file পাওয়া যায়নি।"
            : "ZIP upload হয়নি — ঠিকঠাক .zip file দাও।";
      setError(message);
      setUploading(false);
    }
  };

  const visibleProjects = (projects ?? []).filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="min-h-dvh bg-[#141414] text-slate-100">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <span className="grid size-8 place-items-center rounded-md bg-emerald-500 text-white">
            <Code2 size={18} />
          </span>
          <span className="font-semibold">Web IDE</span>
          <div className="ml-auto flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden items-center gap-2 text-sm text-slate-300 sm:flex">
                  <span className="grid size-8 place-items-center rounded-full bg-emerald-500/15 font-semibold text-emerald-400">
                    {(user.name || user.email).charAt(0).toUpperCase()}
                  </span>
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setProjects(null);
                  }}
                  className="flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-sm transition hover:bg-white/10"
                >
                  <LogOut size={14} /> Logout
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthDialogOpen(true)}
                className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600"
              >
                <LogIn size={14} /> Login
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <h1 className="text-2xl font-bold">
          {user ? `স্বাগতম, ${user.name.split(" ")[0]}!` : "Web IDE-তে স্বাগতম!"}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {user
            ? "তোমার project গুলো এখানে। যেকোনোটা খুলে code লেখা শুরু করো।"
            : "Login ছাড়াই guest হিসেবে code লিখতে পারো, অথবা login করে project database-এ রাখো।"}
        </p>

        <InstallBanner />
        {dbConfigured === false && (
          <p className="mt-4 rounded-md bg-amber-500/10 px-3 py-2 text-[13px] text-amber-400">
            Database এখনো setup করা হয়নি — login আর cloud project বন্ধ আছে।{" "}
            <code className="font-mono">client/.env.local</code>-এ MONGODB_URI বসালে চালু হবে।
            Guest project এখনো চলবে।
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
            {error}
          </p>
        )}

        {/* Guest card */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/editor/guest"
            className="group rounded-xl border border-dashed border-white/20 p-5 transition hover:border-emerald-500 hover:bg-emerald-500/5"
          >
            <FolderGit2 size={24} className="text-slate-400 group-hover:text-emerald-400" />
            <h2 className="mt-3 font-medium">Guest project</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-400">
              Login ছাড়া editor — code এই browser-এ save থাকে।
            </p>
          </Link>

          {user && (
            <label className="group cursor-pointer rounded-xl border border-dashed border-white/20 p-5 transition hover:border-emerald-500 hover:bg-emerald-500/5">
              <input
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadZip(file);
                  e.target.value = "";
                }}
              />
              {uploading ? (
                <Loader2 size={24} className="animate-spin text-emerald-400" />
              ) : (
                <Upload size={24} className="text-slate-400 group-hover:text-emerald-400" />
              )}
              <h2 className="mt-3 font-medium">Upload ZIP</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-400">
                {uploading
                  ? "Upload হচ্ছে…"
                  : "নিজের project-এর ZIP তুলে editor-এ খোলো।"}
              </p>
            </label>
          )}

          {user && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="group rounded-xl border border-dashed border-white/20 p-5 text-left transition hover:border-emerald-500 hover:bg-emerald-500/5"
            >
              <FolderGit2 size={24} className="text-slate-400 group-hover:text-emerald-400" />
              <h2 className="mt-3 font-medium">Import from GitHub</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-400">
                Public repo-র link দিয়ে project হিসেবে নিয়ে আসো।
              </p>
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="group rounded-xl border border-dashed border-white/20 p-5 text-left transition hover:border-emerald-500 hover:bg-emerald-500/5"
            >
              <Plus size={24} className="text-slate-400 group-hover:text-emerald-400" />
              <h2 className="mt-3 font-medium">New project</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-400">
                Template বেছে নতুন project বানাও।
              </p>
            </button>
          )}
        </div>

        {user && (
          <>
            <div className="mt-10 flex items-center gap-3">
              <h2 className="text-lg font-semibold">আমার project</h2>
              <div className="relative ml-auto">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Project খোঁজো…"
                  className="w-40 rounded-md sm:w-52 border border-white/15 bg-[#1f1f1f] py-1.5 pl-8 pr-3 text-sm outline-none transition focus:border-emerald-500"
                />
              </div>
            </div>

            {projects === null || sessionPending ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Project load হচ্ছে">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="animate-pulse rounded-xl border border-white/10 bg-[#1c1c1c] p-5">
                    <div className="h-4 w-2/3 rounded bg-white/10" />
                    <div className="mt-3 h-3 w-1/3 rounded bg-white/10" />
                    <div className="mt-6 h-8 w-24 rounded-md bg-white/10" />
                  </div>
                ))}
              </div>
            ) : visibleProjects.length === 0 ? (
              <p className="mt-6 text-sm text-slate-400">
                {search
                  ? "এই নামে কোনো project নেই।"
                  : "এখনো কোনো project নেই — উপরের New project দিয়ে প্রথমটা বানাও।"}
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleProjects.map((project) => (
                  <div
                    key={project.id}
                    className="group rounded-xl border border-white/10 bg-[#1c1c1c] p-5 transition hover:border-emerald-500/60"
                  >
                    <div className="flex items-start gap-2">
                      <Link href={`/editor/${project.id}`} className="min-w-0 flex-1">
                        <h3 className="truncate font-medium group-hover:text-emerald-400">
                          {project.name}
                        </h3>
                      </Link>
                      <span
                        className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          project.visibility === "public"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {project.visibility === "public" ? (
                          <Globe size={11} />
                        ) : (
                          <Lock size={11} />
                        )}
                        {project.visibility}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] text-slate-400">
                      {project.fileCount}টা file ·{" "}
                      {new Date(project.updatedAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    <div className="mt-4 flex items-center gap-1">
                      <Link
                        href={`/editor/${project.id}`}
                        className="rounded-md bg-emerald-500 px-3 py-1.5 text-[13px] font-medium text-white transition hover:bg-emerald-600"
                      >
                        Open
                      </Link>
                      <div className="ml-auto flex items-center gap-0.5">
                        <CardAction
                          label="Share"
                          onClick={() => setShareTarget(project)}
                          icon={<Share2 size={15} />}
                        />
                        <CardAction
                          label="Fork"
                          onClick={() => void forkProject(project)}
                          icon={<GitFork size={15} />}
                        />
                        <CardAction
                          label="Download ZIP"
                          onClick={() => void downloadZip(project)}
                          icon={<Download size={15} />}
                        />
                        <CardAction
                          label={
                            project.visibility === "public"
                              ? "Make private"
                              : "Make public"
                          }
                          onClick={() => void toggleVisibility(project)}
                          icon={
                            project.visibility === "public" ? (
                              <Lock size={15} />
                            ) : (
                              <Globe size={15} />
                            )
                          }
                        />
                        <CardAction
                          label="Rename"
                          onClick={() => setRenameTarget(project)}
                          icon={<Pencil size={15} />}
                        />
                        <CardAction
                          label="Delete"
                          onClick={() => setDeleteTarget(project)}
                          icon={<Trash2 size={15} />}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {authDialogOpen && (
        <div className="dark">
          <AuthDialog
            dbConfigured={Boolean(dbConfigured)}
            onClose={() => setAuthDialogOpen(false)}
            onSuccess={() => setAuthDialogOpen(false)}
          />
        </div>
      )}

      {shareTarget && (
        <div className="dark">
          <ShareDialog
            projectId={shareTarget.id}
            projectName={shareTarget.name}
            visibility={shareTarget.visibility}
            onVisibilityChange={(visibility) => {
              setShareTarget({ ...shareTarget, visibility });
              setProjects((prev) =>
                prev?.map((p) =>
                  p.id === shareTarget.id ? { ...p, visibility } : p,
                ) ?? prev,
              );
            }}
            onClose={() => setShareTarget(null)}
          />
        </div>
      )}

      {importOpen && (
        <ImportGitHubDialog
          onClose={() => setImportOpen(false)}
          onImported={(id) => {
            setImportOpen(false);
            router.push(`/editor/${id}`);
          }}
        />
      )}

      {createOpen && (
        <CreateProjectDialog
          onClose={() => setCreateOpen(false)}
          onCreated={(id) => {
            setCreateOpen(false);
            router.push(`/editor/${id}`);
          }}
        />
      )}

      {renameTarget && (
        <RenameDialog
          project={renameTarget}
          onClose={() => setRenameTarget(null)}
          onDone={() => {
            setRenameTarget(null);
            void loadProjects();
          }}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#252526] p-5 shadow-2xl">
            <p className="font-medium">
              &ldquo;{deleteTarget.name}&rdquo; delete করবে?
            </p>
            <p className="mt-1 text-[13px] text-slate-400">
              Project-এর সব file মুছে যাবে, ফেরত পাওয়া যাবে না।
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-md px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/10"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-red-600"
                onClick={async () => {
                  await fetch(`/api/projects/${deleteTarget.id}`, { method: "DELETE" });
                  setDeleteTarget(null);
                  void loadProjects();
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CardAction({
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
      className="grid size-8 place-items-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white"
    >
      {icon}
    </button>
  );
}

function CreateProjectDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState(TEMPLATES[1].id);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), templateId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "failed");
      onCreated(data.project.id);
    } catch {
      setError("Project তৈরি হয়নি। আবার চেষ্টা করো।");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-lg rounded-xl bg-[#252526] p-5 shadow-2xl"
      >
        <div className="flex items-center">
          <h2 className="font-semibold">New project</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ml-auto grid size-7 place-items-center rounded text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Project-এর নাম (যেমন: my-website)"
          required
          autoFocus
          className="mt-4 w-full rounded-md border border-white/15 bg-[#2a2a2a] px-3 py-2 text-sm outline-none transition focus:border-emerald-500"
        />
        <p className="mt-4 text-[13px] font-medium text-slate-300">Template বেছে নাও</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => setTemplateId(template.id)}
              className={`rounded-lg border p-3 text-left transition ${
                templateId === template.id
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-white/10 hover:border-white/30"
              }`}
            >
              <span className="block text-sm font-medium">{template.name}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-slate-400">
                {template.description}
              </span>
            </button>
          ))}
        </div>
        {error && (
          <p className="mt-3 rounded-md bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="flex items-center gap-2 rounded-md bg-emerald-500 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-60"
          >
            {loading && <Loader2 size={15} className="animate-spin" />}
            Create
          </button>
        </div>
      </form>
    </div>
  );
}

function RenameDialog({
  project,
  onClose,
  onDone,
}: {
  project: ProjectSummary;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(project.name);
  const [loading, setLoading] = useState(false);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <form
        className="w-full max-w-sm rounded-xl bg-[#252526] p-5 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          await fetch(`/api/projects/${project.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name.trim() }),
          });
          onDone();
        }}
      >
        <h2 className="font-semibold">Project rename</h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
          className="mt-4 w-full rounded-md border border-white/15 bg-[#2a2a2a] px-3 py-2 text-sm outline-none transition focus:border-emerald-500"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="rounded-md bg-emerald-500 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-60"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}


function ImportGitHubDialog({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (id: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [branch, setBranch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/import-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), branch: branch.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Import হয়নি — আবার চেষ্টা করো।");
        setLoading(false);
        return;
      }
      onImported(data.project.id);
    } catch {
      setError("Import হয়নি — internet check করে আবার চেষ্টা করো।");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-xl bg-[#252526] p-5 shadow-2xl"
      >
        <div className="flex items-center">
          <h2 className="flex items-center gap-2 font-semibold">
            <FolderGit2 size={18} /> GitHub থেকে import
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ml-auto grid size-7 place-items-center rounded text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
          Public repo-র link দাও। সর্বোচ্চ 200টা text/code file (মোট 1MB)
          আসবে — binary file, node_modules বাদ যাবে।
        </p>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
          required
          autoFocus
          className="mt-4 w-full rounded-md border border-white/15 bg-[#2a2a2a] px-3 py-2 text-sm outline-none transition focus:border-emerald-500"
        />
        <input
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
          placeholder="Branch (খালি রাখলে default branch)"
          className="mt-2 w-full rounded-md border border-white/15 bg-[#2a2a2a] px-3 py-2 text-sm outline-none transition focus:border-emerald-500"
        />
        {error && (
          <p className="mt-3 rounded-md bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="flex items-center gap-2 rounded-md bg-emerald-500 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-60"
          >
            {loading && <Loader2 size={15} className="animate-spin" />}
            Import
          </button>
        </div>
      </form>
    </div>
  );
}

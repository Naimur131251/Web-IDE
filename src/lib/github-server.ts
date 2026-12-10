import { fileNode, folderNode, type TreeNode } from "./workspace";

/** Import a public GitHub repo as a project tree (Phase 9). */

export const MAX_IMPORT_FILES = 200;
export const MAX_IMPORT_BYTES = 1_000_000;

const SKIP_DIRS = new Set([
  "node_modules", ".git", ".next", "dist", "build", "out", ".cache",
  "__pycache__", ".venv", "venv", "target", ".idea", ".vscode",
]);

const BINARY_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "ico", "bmp", "svgz", "mp3", "mp4",
  "wav", "ogg", "webm", "mov", "zip", "tar", "gz", "rar", "7z", "pdf",
  "woff", "woff2", "ttf", "otf", "eot", "exe", "dll", "so", "dylib",
  "class", "jar", "wasm", "bin", "db", "sqlite",
]);

export interface ParsedRepo {
  owner: string;
  repo: string;
  branch: string | null;
}

/** Accept github.com/owner/repo, owner/repo, .git suffix, /tree/branch. */
export function parseGitHubUrl(input: string): ParsedRepo | null {
  const text = input.trim().replace(/\.git$/i, "").replace(/\/+$/, "");
  const match = text.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\/tree\/([\w./-]+))?$/i,
  ) ?? text.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (!match) return null;
  return { owner: match[1], repo: match[2], branch: match[3] ?? null };
}

export function isImportablePath(path: string): boolean {
  const parts = path.split("/");
  if (parts.some((part) => SKIP_DIRS.has(part))) return false;
  const ext = parts[parts.length - 1].split(".").pop()?.toLowerCase() ?? "";
  return !BINARY_EXTENSIONS.has(ext);
}

/** Turn a flat [{path, content}] list into the nested editor tree. */
export function buildTree(files: { path: string; content: string }[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const file of files) {
    const parts = file.path.split("/").filter(Boolean);
    let level = root;
    for (let i = 0; i < parts.length - 1; i++) {
      let folder = level.find((n) => n.type === "folder" && n.name === parts[i]);
      if (!folder) {
        folder = folderNode(parts[i], []);
        level.push(folder);
      }
      level = folder.children ?? [];
      folder.children = level;
    }
    level.push(fileNode(parts[parts.length - 1], file.content));
  }
  const sortLevel = (nodes: TreeNode[]) => {
    nodes.sort((a, b) =>
      a.type === b.type ? a.name.localeCompare(b.name) : a.type === "folder" ? -1 : 1,
    );
    for (const node of nodes) if (node.children) sortLevel(node.children);
  };
  sortLevel(root);
  return root;
}

function githubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "web-ide-import",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

export type ImportResult =
  | {
      ok: true;
      tree: TreeNode[];
      name: string;
      branch: string;
      repoUrl: string;
      fileCount: number;
      skipped: number;
      firstFile: string | null;
    }
  | { ok: false; error: string; message: string };

interface TreeEntry {
  path: string;
  type: string;
  sha: string;
  size?: number;
}

export async function importGitHubRepo(
  parsed: ParsedRepo,
  branchOverride?: string | null,
): Promise<ImportResult> {
  const { owner, repo } = parsed;
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  const headers = githubHeaders();

  let branch = branchOverride?.trim() || parsed.branch;
  if (!branch) {
    const metaRes = await fetch(api, { headers }).catch(() => null);
    if (!metaRes) {
      return { ok: false, error: "GITHUB_UNREACHABLE", message: "GitHub-এর সাথে যোগাযোগ হয়নি — একটু পরে আবার চেষ্টা করো।" };
    }
    if (metaRes.status === 404) {
      return { ok: false, error: "REPO_NOT_FOUND", message: "Repo খুঁজে পাওয়া যায়নি — public repo কিনা আর link ঠিক আছে কিনা দেখো।" };
    }
    if (metaRes.status === 403 || metaRes.status === 429) {
      return { ok: false, error: "GITHUB_RATE_LIMIT", message: "GitHub-এর limit শেষ — কিছুক্ষণ পরে আবার চেষ্টা করো।" };
    }
    if (!metaRes.ok) {
      return { ok: false, error: "GITHUB_ERROR", message: "GitHub থেকে repo আনা যায়নি।" };
    }
    const meta = (await metaRes.json()) as { default_branch?: string };
    branch = meta.default_branch ?? "main";
  }

  const treeRes = await fetch(
    `${api}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers },
  ).catch(() => null);
  if (!treeRes) {
    return { ok: false, error: "GITHUB_UNREACHABLE", message: "GitHub-এর সাথে যোগাযোগ হয়নি — একটু পরে আবার চেষ্টা করো।" };
  }
  if (treeRes.status === 404) {
    return { ok: false, error: "BRANCH_NOT_FOUND", message: `Branch "${branch}" পাওয়া যায়নি — repo বা branch-এর নাম দেখো।` };
  }
  if (treeRes.status === 403 || treeRes.status === 429) {
    return { ok: false, error: "GITHUB_RATE_LIMIT", message: "GitHub-এর limit শেষ — কিছুক্ষণ পরে আবার চেষ্টা করো।" };
  }
  if (!treeRes.ok) {
    return { ok: false, error: "GITHUB_ERROR", message: "GitHub থেকে repo আনা যায়নি।" };
  }
  const treeData = (await treeRes.json()) as { tree?: TreeEntry[]; truncated?: boolean };
  const entries = (treeData.tree ?? []).filter((e) => e.type === "blob");

  const importable = entries.filter(
    (e) => isImportablePath(e.path) && (e.size ?? 0) <= MAX_IMPORT_BYTES,
  );
  let skipped = entries.length - importable.length;
  const selected: TreeEntry[] = [];
  let totalBytes = 0;
  for (const entry of importable) {
    if (selected.length >= MAX_IMPORT_FILES || totalBytes + (entry.size ?? 0) > MAX_IMPORT_BYTES) {
      skipped++;
      continue;
    }
    selected.push(entry);
    totalBytes += entry.size ?? 0;
  }
  if (selected.length === 0) {
    return { ok: false, error: "REPO_EMPTY", message: "Repo-তে import করার মতো text/code file পাওয়া যায়নি।" };
  }

  // Fetch blobs in small batches so we stay friendly with the API.
  const files: { path: string; content: string }[] = [];
  for (let i = 0; i < selected.length; i += 10) {
    const batch = selected.slice(i, i + 10);
    const results = await Promise.all(
      batch.map(async (entry) => {
        const res = await fetch(`${api}/git/blobs/${entry.sha}`, {
          headers: { ...headers, Accept: "application/vnd.github.raw+json" },
        }).catch(() => null);
        if (!res || !res.ok) return null;
        const content = await res.text();
        if (content.includes("\0")) return null; // binary that slipped through
        return { path: entry.path, content };
      }),
    );
    for (const file of results) {
      if (file) files.push(file);
      else skipped++;
    }
  }
  if (files.length === 0) {
    return { ok: false, error: "REPO_EMPTY", message: "Repo থেকে কোনো file আনা যায়নি।" };
  }
  files.sort((a, b) => a.path.localeCompare(b.path));
  const firstFile =
    files.find((f) => f.path === "index.html")?.path ??
    files.find((f) => /^readme\.md$/i.test(f.path))?.path ??
    files[0].path;

  return {
    ok: true,
    tree: buildTree(files),
    name: repo.slice(0, 80),
    branch,
    repoUrl: `https://github.com/${owner}/${repo}`,
    fileCount: files.length,
    skipped,
    firstFile,
  };
}

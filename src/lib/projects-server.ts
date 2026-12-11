import { ObjectId } from "mongodb";
import { auth } from "./auth";
import { getDb } from "./mongodb";
import type { TreeNode } from "./workspace";
import { LIMITS } from "./limits";

export interface ProjectDoc {
  _id?: ObjectId;
  userId: string;
  name: string;
  tree: TreeNode[];
  openTabs: string[];
  activePath: string | null;
  visibility: "private" | "public";
  /** Linked GitHub repo (Phase 9 import / Source Control panel). */
  repoUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Local version-history snapshot stored per project (Phase 9). */
export interface CommitDoc {
  _id?: ObjectId;
  projectId: string;
  ownerId: string;
  message: string;
  tree: TreeNode[];
  fileCount: number;
  createdAt: Date;
}

export function commitsCollection() {
  const db = getDb();
  return db ? db.collection<CommitDoc>("project_commits") : null;
}

export const MAX_TREE_BYTES = LIMITS.maxTreeBytes;
export const MAX_PROJECTS_PER_USER = LIMITS.maxProjectsPerUser;

export function projectsCollection() {
  const db = getDb();
  return db ? db.collection<ProjectDoc>("projects") : null;
}

export async function requireUser(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  return session?.user ?? null;
}

export function parseProjectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export function countFiles(nodes: TreeNode[]): number {
  return nodes.reduce(
    (sum, node) => sum + (node.type === "file" ? 1 : countFiles(node.children ?? [])),
    0,
  );
}


/**
 * Validate a project tree coming from the client (save / ZIP import /
 * snapshot). Rejects malformed nodes, unsafe names, and over-limit trees
 * so a hand-crafted request cannot store junk in MongoDB.
 */
export function validateTree(
  tree: unknown,
): { ok: true; tree: TreeNode[] } | { ok: false; error: string; message: string } {
  if (!Array.isArray(tree)) {
    return { ok: false, error: "INVALID_TREE", message: "Project-এর file list ঠিক নেই।" };
  }
  if (JSON.stringify(tree).length > LIMITS.maxTreeBytes) {
    return {
      ok: false,
      error: "PROJECT_TOO_LARGE",
      message: "Project খুব বড় — মোট size 1MB-এর মধ্যে রাখো।",
    };
  }
  let files = 0;
  let folders = 0;
  const seen = new Set<string>();
  const walk = (nodes: unknown[], depth: number, prefix: string): string | null => {
    if (depth > LIMITS.maxTreeDepth) return "Folder অনেক গভীরে চলে গেছে।";
    for (const raw of nodes) {
      const node = raw as Partial<TreeNode> | null;
      if (!node || typeof node !== "object") return "File list-এ ভুল entry আছে।";
      const name = node.name;
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.length > LIMITS.maxFileNameLength ||
        name.includes("/") ||
        name.includes("\\") ||
        name.includes("\0") ||
        name === "." ||
        name === ".."
      ) {
        return `File/folder-এর নাম ঠিক নেই: ${String(name).slice(0, 40)}`;
      }
      const path = prefix ? `${prefix}/${name}` : name;
      if (seen.has(path)) return `একই নামের file দুইবার আছে: ${path}`;
      seen.add(path);
      if (node.type === "file") {
        files += 1;
        if (files > LIMITS.maxFilesPerProject)
          return `সর্বোচ্চ ${LIMITS.maxFilesPerProject}টা file রাখা যাবে।`;
        if (node.content !== undefined && typeof node.content !== "string")
          return `File-এর content ঠিক নেই: ${path}`;
      } else if (node.type === "folder") {
        folders += 1;
        if (folders > LIMITS.maxFoldersPerProject)
          return `সর্বোচ্চ ${LIMITS.maxFoldersPerProject}টা folder রাখা যাবে।`;
        if (node.children !== undefined && !Array.isArray(node.children))
          return `Folder ঠিক নেই: ${path}`;
        const err = walk(node.children ?? [], depth + 1, path);
        if (err) return err;
      } else {
        return "File list-এ ভুল entry আছে।";
      }
    }
    return null;
  };
  const problem = walk(tree, 0, "");
  if (problem) return { ok: false, error: "INVALID_TREE", message: problem };
  return { ok: true, tree: tree as TreeNode[] };
}

/** Project name: 1–80 chars, no control characters. */
export function cleanProjectName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!name || name.length > LIMITS.maxProjectNameLength) return null;
  return name;
}

/** Linked repo URL must be an https GitHub URL (or empty to clear). */
export function cleanRepoUrl(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const url = value.trim();
  if (!url) return null;
  if (url.length > 300) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.hostname !== "github.com")
      return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

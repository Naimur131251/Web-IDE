import { LIMITS } from "./limits";
import { flattenTree } from "./zip";
import type { TreeNode } from "./workspace";

/** A local version-history snapshot ("commit") of a project tree. */
export interface Snapshot {
  id: string;
  message: string;
  createdAt: string;
  fileCount: number;
  /** Present only when a single snapshot is fetched for restore / guest storage. */
  tree?: TreeNode[];
}

export interface FileChange {
  path: string;
  kind: "added" | "modified" | "deleted";
}

/** Compare the current tree against a snapshot tree (null = no snapshot yet). */
export function diffTrees(current: TreeNode[], snapshot: TreeNode[] | null): FileChange[] {
  const now = new Map(flattenTree(current).map((f) => [f.path, f.content]));
  if (!snapshot) {
    return [...now.keys()].sort().map((path) => ({ path, kind: "added" as const }));
  }
  const before = new Map(flattenTree(snapshot).map((f) => [f.path, f.content]));
  const changes: FileChange[] = [];
  for (const [path, content] of now) {
    if (!before.has(path)) changes.push({ path, kind: "added" });
    else if (before.get(path) !== content) changes.push({ path, kind: "modified" });
  }
  for (const path of before.keys()) {
    if (!now.has(path)) changes.push({ path, kind: "deleted" });
  }
  return changes.sort((a, b) => a.path.localeCompare(b.path));
}

const GUEST_KEY = "web-ide-guest-commits-v1";
export const MAX_SNAPSHOTS = LIMITS.maxSnapshots;

export function loadGuestSnapshots(): Snapshot[] {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    const parsed = raw ? (JSON.parse(raw) as Snapshot[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestSnapshots(snapshots: Snapshot[]): boolean {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(snapshots.slice(0, MAX_SNAPSHOTS)));
    return true;
  } catch {
    return false; // storage full
  }
}

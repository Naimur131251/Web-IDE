import { ObjectId } from "mongodb";
import { auth } from "./auth";
import { getDb } from "./mongodb";
import type { TreeNode } from "./workspace";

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

export const MAX_TREE_BYTES = 1_000_000;
export const MAX_PROJECTS_PER_USER = 50;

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
    (sum, node) =>
      sum + (node.type === "file" ? 1 : countFiles(node.children ?? [])),
    0,
  );
}

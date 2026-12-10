import { NextResponse } from "next/server";
import {
  commitsCollection,
  parseProjectId,
  projectsCollection,
  requireUser,
} from "@/lib/projects-server";

type Params = { params: Promise<{ id: string; commitId: string }> };

/** Fetch one snapshot with its tree (owner only) — used for restore. */
export async function GET(request: Request, { params }: Params) {
  const { id, commitId } = await params;
  const projects = projectsCollection();
  const commits = commitsCollection();
  if (!projects || !commits) {
    return NextResponse.json({ error: "DB_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const projectId = parseProjectId(id);
  const snapshotId = parseProjectId(commitId);
  if (!projectId || !snapshotId) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  const project = await projects.findOne({ _id: projectId, userId: user.id });
  if (!project) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  const doc = await commits.findOne({
    _id: snapshotId,
    projectId: id,
    ownerId: user.id,
  });
  if (!doc) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json({
    commit: {
      id: doc._id?.toString(),
      message: doc.message,
      fileCount: doc.fileCount,
      createdAt: doc.createdAt,
      tree: doc.tree,
    },
  });
}

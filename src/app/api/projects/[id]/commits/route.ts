import { NextResponse } from "next/server";
import {
  commitsCollection,
  countFiles,
  parseProjectId,
  projectsCollection,
  requireUser,
  validateTree,
} from "@/lib/projects-server";
import { LIMITS } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_SNAPSHOTS } from "@/lib/snapshots";

type Params = { params: Promise<{ id: string }> };

async function requireOwner(request: Request, id: string) {
  const projects = projectsCollection();
  const commits = commitsCollection();
  if (!projects || !commits) return { error: "DB_NOT_CONFIGURED", status: 503 } as const;
  const user = await requireUser(request);
  if (!user) return { error: "UNAUTHORIZED", status: 401 } as const;
  const objectId = parseProjectId(id);
  if (!objectId) return { error: "NOT_FOUND", status: 404 } as const;
  const project = await projects.findOne({ _id: objectId, userId: user.id });
  if (!project) return { error: "NOT_FOUND", status: 404 } as const;
  return { user, project, commits } as const;
}

/** List snapshots (owner only; trees are not included). */
export async function GET(request: Request, { params }: Params) {
  const ctx = await requireOwner(request, (await params).id);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const docs = await ctx.commits
    .find({ projectId: (await params).id, ownerId: ctx.user.id })
    .sort({ createdAt: -1 })
    .limit(MAX_SNAPSHOTS)
    .toArray();
  // Include the newest snapshot's tree so the panel can diff against it.
  const latest = docs[0];
  return NextResponse.json({
    commits: docs.map((doc) => ({
      id: doc._id?.toString(),
      message: doc.message,
      fileCount: doc.fileCount,
      createdAt: doc.createdAt,
    })),
    latestTree: latest ? latest.tree : null,
  });
}

/** Create a snapshot. Body: { message, tree } */
export async function POST(request: Request, { params }: Params) {
  const id = (await params).id;
  const ctx = await requireOwner(request, id);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const limited = rateLimit(`commit:${ctx.user.id}`, 60, 3_600_000);
  if (limited) return limited;
  let body: { message?: unknown; tree?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  const message =
    typeof body.message === "string" && body.message.trim()
      ? body.message.trim().slice(0, LIMITS.maxCommitMessageLength)
      : "";
  if (!message) {
    return NextResponse.json({ error: "MESSAGE_REQUIRED" }, { status: 400 });
  }
  const checked = validateTree(body.tree);
  if (!checked.ok) {
    return NextResponse.json(
      { error: checked.error, message: checked.message },
      { status: checked.error === "PROJECT_TOO_LARGE" ? 413 : 400 },
    );
  }
  const tree = checked.tree;
  const doc = {
    projectId: id,
    ownerId: ctx.user.id,
    message,
    tree,
    fileCount: countFiles(tree),
    createdAt: new Date(),
  };
  const result = await ctx.commits.insertOne(doc);

  // Keep only the newest MAX_SNAPSHOTS snapshots.
  const all = await ctx.commits
    .find({ projectId: id, ownerId: ctx.user.id })
    .sort({ createdAt: -1 })
    .skip(MAX_SNAPSHOTS)
    .toArray();
  if (all.length > 0) {
    await ctx.commits.deleteMany({ _id: { $in: all.map((d) => d._id) } });
  }

  return NextResponse.json(
    {
      commit: {
        id: result.insertedId.toString(),
        message,
        fileCount: doc.fileCount,
        createdAt: doc.createdAt,
      },
    },
    { status: 201 },
  );
}

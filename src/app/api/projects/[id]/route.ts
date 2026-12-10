import { NextResponse } from "next/server";
import {
  commitsCollection,
  MAX_TREE_BYTES,
  parseProjectId,
  projectsCollection,
  requireUser,
} from "@/lib/projects-server";
import { secretsCollection } from "@/lib/secrets-server";
import type { TreeNode } from "@/lib/workspace";

type Params = { params: Promise<{ id: string }> };

/**
 * GET    -> full project. Owner always; anyone if visibility is public
 *           (response says whether the viewer is the owner).
 * PUT    -> owner saves workspace { tree, openTabs, activePath }
 * PATCH  -> owner renames / changes visibility { name?, visibility? }
 * DELETE -> owner deletes
 */

export async function GET(request: Request, { params }: Params) {
  const projects = projectsCollection();
  if (!projects) {
    return NextResponse.json({ error: "DB_NOT_CONFIGURED" }, { status: 503 });
  }
  const objectId = parseProjectId((await params).id);
  if (!objectId) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const doc = await projects.findOne({ _id: objectId });
  if (!doc) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const user = await requireUser(request);
  const isOwner = user?.id === doc.userId;
  if (!isOwner && doc.visibility !== "public") {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  return NextResponse.json({
    project: {
      id: doc._id?.toString(),
      name: doc.name,
      tree: doc.tree,
      openTabs: doc.openTabs,
      activePath: doc.activePath,
      visibility: doc.visibility,
      repoUrl: doc.repoUrl ?? null,
      isOwner,
      updatedAt: doc.updatedAt,
    },
  });
}

export async function PUT(request: Request, { params }: Params) {
  const projects = projectsCollection();
  if (!projects) {
    return NextResponse.json({ error: "DB_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const objectId = parseProjectId((await params).id);
  if (!objectId) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  let body: { tree?: unknown; openTabs?: unknown; activePath?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  if (!Array.isArray(body.tree)) {
    return NextResponse.json({ error: "INVALID_TREE" }, { status: 400 });
  }
  if (JSON.stringify(body.tree).length > MAX_TREE_BYTES) {
    return NextResponse.json({ error: "PROJECT_TOO_LARGE" }, { status: 413 });
  }
  const openTabs = Array.isArray(body.openTabs)
    ? body.openTabs.filter((t): t is string => typeof t === "string")
    : [];
  const activePath = typeof body.activePath === "string" ? body.activePath : null;

  const result = await projects.updateOne(
    { _id: objectId, userId: user.id },
    {
      $set: {
        tree: body.tree as TreeNode[],
        openTabs,
        activePath,
        updatedAt: new Date(),
      },
    },
  );
  if (result.matchedCount === 0) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request, { params }: Params) {
  const projects = projectsCollection();
  if (!projects) {
    return NextResponse.json({ error: "DB_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const objectId = parseProjectId((await params).id);
  if (!objectId) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  let body: { name?: unknown; visibility?: unknown; repoUrl?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const update: {
    name?: string;
    visibility?: "private" | "public";
    repoUrl?: string | null;
    updatedAt: Date;
  } = {
    updatedAt: new Date(),
  };
  if (typeof body.name === "string" && body.name.trim()) {
    update.name = body.name.trim().slice(0, 80);
  }
  if (body.visibility === "private" || body.visibility === "public") {
    update.visibility = body.visibility;
  }
  if (typeof body.repoUrl === "string") {
    const repoUrl = body.repoUrl.trim().slice(0, 300);
    update.repoUrl = repoUrl === "" ? null : repoUrl;
  } else if (body.repoUrl === null) {
    update.repoUrl = null;
  }

  const result = await projects.updateOne(
    { _id: objectId, userId: user.id },
    { $set: update },
  );
  if (result.matchedCount === 0) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: Params) {
  const projects = projectsCollection();
  if (!projects) {
    return NextResponse.json({ error: "DB_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const objectId = parseProjectId((await params).id);
  if (!objectId) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const result = await projects.deleteOne({ _id: objectId, userId: user.id });
  if (result.deletedCount === 0) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  // Snapshots and secrets belong to the project — remove them too.
  const projectId = (await params).id;
  await commitsCollection()?.deleteMany({ projectId, ownerId: user.id });
  await secretsCollection()?.deleteMany({ projectId, ownerId: user.id });
  return NextResponse.json({ ok: true });
}

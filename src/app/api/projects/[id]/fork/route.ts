import { NextResponse } from "next/server";
import {
  MAX_PROJECTS_PER_USER,
  parseProjectId,
  projectsCollection,
  requireUser,
  type ProjectDoc,
} from "@/lib/projects-server";

/** Fork a public project (or your own) into your account as a private copy. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const source = await projects.findOne({ _id: objectId });
  if (!source || (source.userId !== user.id && source.visibility !== "public")) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const existing = await projects.countDocuments({ userId: user.id });
  if (existing >= MAX_PROJECTS_PER_USER) {
    return NextResponse.json({ error: "PROJECT_LIMIT" }, { status: 403 });
  }

  const now = new Date();
  const doc: ProjectDoc = {
    userId: user.id,
    name: `${source.name} (fork)`.slice(0, 80),
    tree: JSON.parse(JSON.stringify(source.tree)),
    openTabs: source.openTabs,
    activePath: source.activePath,
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  };
  const result = await projects.insertOne(doc);
  return NextResponse.json(
    { project: { id: result.insertedId.toString(), name: doc.name } },
    { status: 201 },
  );
}

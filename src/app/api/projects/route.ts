import { NextResponse } from "next/server";
import {
  countFiles,
  MAX_PROJECTS_PER_USER,
  projectsCollection,
  requireUser,
  type ProjectDoc,
} from "@/lib/projects-server";
import { TEMPLATES } from "@/lib/templates";

/** List the logged-in user's projects (newest activity first). */
export async function GET(request: Request) {
  const projects = projectsCollection();
  if (!projects) {
    return NextResponse.json({ error: "DB_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const docs = await projects
    .find({ userId: user.id })
    .sort({ updatedAt: -1 })
    .toArray();

  return NextResponse.json({
    projects: docs.map((doc) => ({
      id: doc._id?.toString(),
      name: doc.name,
      visibility: doc.visibility,
      fileCount: countFiles(doc.tree),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    })),
  });
}

/** Create a project from a template. Body: { name, templateId } */
export async function POST(request: Request) {
  const projects = projectsCollection();
  if (!projects) {
    return NextResponse.json({ error: "DB_NOT_CONFIGURED" }, { status: 503 });
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  let body: { name?: unknown; templateId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!name) {
    return NextResponse.json({ error: "NAME_REQUIRED" }, { status: 400 });
  }
  const template = TEMPLATES.find((t) => t.id === body.templateId) ?? TEMPLATES[0];

  const existing = await projects.countDocuments({ userId: user.id });
  if (existing >= MAX_PROJECTS_PER_USER) {
    return NextResponse.json({ error: "PROJECT_LIMIT" }, { status: 403 });
  }

  const now = new Date();
  const doc: ProjectDoc = {
    userId: user.id,
    name,
    // Deep-copy so edits never mutate the template definition.
    tree: JSON.parse(JSON.stringify(template.tree)),
    openTabs: [template.openFile],
    activePath: template.openFile,
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  };
  const result = await projects.insertOne(doc);

  return NextResponse.json(
    { project: { id: result.insertedId.toString(), name, visibility: "private" } },
    { status: 201 },
  );
}

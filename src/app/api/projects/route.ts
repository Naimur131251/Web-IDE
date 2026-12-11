import { NextResponse } from "next/server";
import {
  cleanProjectName,
  countFiles,
  MAX_PROJECTS_PER_USER,
  projectsCollection,
  requireUser,
  validateTree,
  type ProjectDoc,
} from "@/lib/projects-server";
import { LIMITS } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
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

  const limited = rateLimit(`create-project:${user.id}`, 30, 3_600_000);
  if (limited) return limited;

  let body: {
    name?: unknown;
    templateId?: unknown;
    tree?: unknown;
    openTabs?: unknown;
    activePath?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const name = cleanProjectName(body.name);
  if (!name) {
    return NextResponse.json(
      { error: "NAME_REQUIRED", message: `Project-এর নাম দাও (সর্বোচ্চ ${LIMITS.maxProjectNameLength} অক্ষর)।` },
      { status: 400 },
    );
  }
  const template = TEMPLATES.find((t) => t.id === body.templateId) ?? TEMPLATES[0];

  // ZIP import sends a ready-made tree instead of a template.
  let importedTree = null;
  if (body.tree !== undefined) {
    const checked = validateTree(body.tree);
    if (!checked.ok) {
      return NextResponse.json(
        { error: checked.error, message: checked.message },
        { status: checked.error === "PROJECT_TOO_LARGE" ? 413 : 400 },
      );
    }
    importedTree = checked.tree;
  }
  const importedTabs = Array.isArray(body.openTabs)
    ? body.openTabs
        .filter((t): t is string => typeof t === "string")
        .slice(0, LIMITS.maxOpenTabs)
    : [];

  const existing = await projects.countDocuments({ userId: user.id });
  if (existing >= MAX_PROJECTS_PER_USER) {
    return NextResponse.json(
      { error: "PROJECT_LIMIT", message: `সর্বোচ্চ ${MAX_PROJECTS_PER_USER}টা project রাখা যাবে — আগের কিছু delete করো।` },
      { status: 403 },
    );
  }

  const now = new Date();
  const doc: ProjectDoc = {
    userId: user.id,
    name,
    // Deep-copy so edits never mutate the template definition.
    tree: importedTree ?? JSON.parse(JSON.stringify(template.tree)),
    openTabs: importedTree ? importedTabs : [template.openFile],
    activePath: importedTree
      ? typeof body.activePath === "string"
        ? body.activePath
        : (importedTabs[0] ?? null)
      : template.openFile,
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

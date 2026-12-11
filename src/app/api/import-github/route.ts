import { NextResponse } from "next/server";
import { importGitHubRepo, parseGitHubUrl } from "@/lib/github-server";
import {
  MAX_PROJECTS_PER_USER,
  projectsCollection,
  requireUser,
  type ProjectDoc,
} from "@/lib/projects-server";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

/**
 * Import a public GitHub repo into a new project.
 * Body: { url, branch? } — url may be github.com/owner/repo or owner/repo.
 */
export async function POST(request: Request) {
  const projects = projectsCollection();
  if (!projects) {
    return NextResponse.json(
      { error: "DB_NOT_CONFIGURED", message: "Database setup করা হয়নি — login/import বন্ধ আছে।" },
      { status: 503 },
    );
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Import করতে আগে login করো।" },
      { status: 401 },
    );
  }

  const limited = rateLimit(`import:${user.id}`, 10, 3_600_000);
  if (limited) return limited;

  let body: { url?: unknown; branch?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON", message: "ভুল request।" }, { status: 400 });
  }
  const parsed = typeof body.url === "string" ? parseGitHubUrl(body.url) : null;
  if (!parsed) {
    return NextResponse.json(
      {
        error: "INVALID_URL",
        message: "GitHub link ঠিকমতো দাও — যেমন: https://github.com/owner/repo",
      },
      { status: 400 },
    );
  }

  const existing = await projects.countDocuments({ userId: user.id });
  if (existing >= MAX_PROJECTS_PER_USER) {
    return NextResponse.json(
      { error: "PROJECT_LIMIT", message: "Project-এর limit শেষ — আগের কিছু delete করো।" },
      { status: 403 },
    );
  }

  const result = await importGitHubRepo(
    parsed,
    typeof body.branch === "string" ? body.branch : null,
  );
  if (!result.ok) {
    const status =
      result.error === "REPO_NOT_FOUND" || result.error === "BRANCH_NOT_FOUND" ? 404 : 502;
    return NextResponse.json({ error: result.error, message: result.message }, { status });
  }

  const now = new Date();
  const doc: ProjectDoc = {
    userId: user.id,
    name: result.name,
    tree: result.tree,
    openTabs: result.firstFile ? [result.firstFile] : [],
    activePath: result.firstFile,
    visibility: "private",
    repoUrl: result.repoUrl,
    createdAt: now,
    updatedAt: now,
  };
  const inserted = await projects.insertOne(doc);
  return NextResponse.json(
    {
      project: { id: inserted.insertedId.toString(), name: result.name },
      branch: result.branch,
      fileCount: result.fileCount,
      skipped: result.skipped,
    },
    { status: 201 },
  );
}

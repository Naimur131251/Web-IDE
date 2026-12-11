import { NextResponse } from "next/server";
import { parseProjectId, projectsCollection, requireUser } from "@/lib/projects-server";
import {
  decryptValue,
  encryptValue,
  MAX_SECRET_VALUE_LENGTH,
  MAX_SECRETS_PER_PROJECT,
  SECRET_KEY_PATTERN,
  secretsCollection,
  secretsConfigured,
} from "@/lib/secrets-server";
import { rateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ id: string }> };

/**
 * Per-project env secrets — owner only, always. Values are decrypted only
 * for the owner; they never appear in the public project GET, share, fork
 * or ZIP export (those only carry the file tree).
 */
async function requireOwner(request: Request, id: string) {
  const projects = projectsCollection();
  const secrets = secretsCollection();
  if (!projects || !secrets) return { error: "DB_NOT_CONFIGURED", status: 503 } as const;
  const user = await requireUser(request);
  if (!user) return { error: "UNAUTHORIZED", status: 401 } as const;
  const objectId = parseProjectId(id);
  if (!objectId) return { error: "NOT_FOUND", status: 404 } as const;
  const project = await projects.findOne({ _id: objectId, userId: user.id });
  if (!project) return { error: "NOT_FOUND", status: 404 } as const;
  return { user, secrets } as const;
}

export async function GET(request: Request, { params }: Params) {
  const id = (await params).id;
  const ctx = await requireOwner(request, id);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const docs = await ctx.secrets
    .find({ projectId: id, ownerId: ctx.user.id })
    .sort({ key: 1 })
    .toArray();
  return NextResponse.json({
    configured: secretsConfigured(),
    secrets: docs.map((doc) => ({
      key: doc.key,
      value: decryptValue(doc.valueEnc) ?? "",
      updatedAt: doc.updatedAt,
    })),
  });
}

/** Add or update one secret. Body: { key, value } */
export async function PUT(request: Request, { params }: Params) {
  const id = (await params).id;
  const ctx = await requireOwner(request, id);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  if (!secretsConfigured()) {
    return NextResponse.json(
      {
        error: "SECRETS_NOT_CONFIGURED",
        message: "Server-এ BETTER_AUTH_SECRET বসানো নেই — secret encrypt করা যাচ্ছে না।",
      },
      { status: 503 },
    );
  }
  const limited = rateLimit(`secret:${ctx.user.id}`, 60, 60_000);
  if (limited) return limited;
  let body: { key?: unknown; value?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  const key = typeof body.key === "string" ? body.key.trim() : "";
  const value = typeof body.value === "string" ? body.value : null;
  if (!SECRET_KEY_PATTERN.test(key) || key.length > 64) {
    return NextResponse.json(
      { error: "INVALID_KEY", message: "Key শুধু অক্ষর, সংখ্যা আর _ দিয়ে হবে, সংখ্যা দিয়ে শুরু করা যাবে না।" },
      { status: 400 },
    );
  }
  if (value === null || value.length > MAX_SECRET_VALUE_LENGTH) {
    return NextResponse.json(
      { error: "INVALID_VALUE", message: `Value সর্বোচ্চ ${MAX_SECRET_VALUE_LENGTH} অক্ষর হতে পারবে।` },
      { status: 400 },
    );
  }
  const existing = await ctx.secrets.findOne({
    projectId: id,
    ownerId: ctx.user.id,
    key,
  });
  if (!existing) {
    const count = await ctx.secrets.countDocuments({ projectId: id, ownerId: ctx.user.id });
    if (count >= MAX_SECRETS_PER_PROJECT) {
      return NextResponse.json(
        { error: "SECRET_LIMIT", message: `সর্বোচ্চ ${MAX_SECRETS_PER_PROJECT}টা secret রাখা যাবে।` },
        { status: 403 },
      );
    }
  }
  const valueEnc = encryptValue(value);
  if (!valueEnc) {
    return NextResponse.json({ error: "SECRETS_NOT_CONFIGURED" }, { status: 503 });
  }
  await ctx.secrets.updateOne(
    { projectId: id, ownerId: ctx.user.id, key },
    { $set: { valueEnc, updatedAt: new Date() } },
    { upsert: true },
  );
  return NextResponse.json({ ok: true, key });
}

/** Delete one secret. Body: { key } */
export async function DELETE(request: Request, { params }: Params) {
  const id = (await params).id;
  const ctx = await requireOwner(request, id);
  if ("error" in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  let body: { key?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  const key = typeof body.key === "string" ? body.key.trim() : "";
  if (!key) {
    return NextResponse.json({ error: "INVALID_KEY" }, { status: 400 });
  }
  await ctx.secrets.deleteOne({ projectId: id, ownerId: ctx.user.id, key });
  return NextResponse.json({ ok: true });
}

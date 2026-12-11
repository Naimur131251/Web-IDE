import { NextResponse } from "next/server";

/**
 * Tiny in-memory fixed-window rate limiter (Phase 12).
 * Per server instance — on Vercel each instance counts separately, so
 * this is abuse friction, not a hard quota. No external service needed.
 */
interface Bucket { count: number; resetAt: number }
const buckets: Map<string, Bucket> =
  (globalThis as { _webIdeRateBuckets?: Map<string, Bucket> })._webIdeRateBuckets ??
  new Map();
(globalThis as { _webIdeRateBuckets?: Map<string, Bucket> })._webIdeRateBuckets = buckets;

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

/** Returns a 429 Bangla response when over the limit, else null. */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): NextResponse | null {
  const now = Date.now();
  // Opportunistic cleanup so the map cannot grow without bound.
  if (buckets.size > 10_000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  bucket.count += 1;
  if (bucket.count <= limit) return null;
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return NextResponse.json(
    {
      error: "RATE_LIMITED",
      message: `খুব বেশি request হয়ে গেছে — ${retryAfterSeconds} সেকেন্ড পরে আবার চেষ্টা করো।`,
      retryAfterSeconds,
    },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

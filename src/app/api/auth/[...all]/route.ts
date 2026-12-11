import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

/** Rate-limit credential attempts per IP before Better Auth sees them. */
export async function POST(request: Request) {
  const path = new URL(request.url).pathname;
  if (path.includes("/sign-in") || path.includes("/sign-up")) {
    const limited = rateLimit(`auth:${clientIp(request)}`, 30, 10 * 60_000);
    if (limited) return limited;
  }
  return handler.POST(request);
}

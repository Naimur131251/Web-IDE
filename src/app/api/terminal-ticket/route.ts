import { createHmac } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Gives a logged-in user a 2-minute signed ticket for the terminal
 * server. The terminal server verifies it with the same
 * TERMINAL_SECRET, so it never needs database access.
 *
 * The email travels inside the signed ticket: on a host without
 * Docker (e.g. Render free) the owner account gets the full shell
 * and every other logged-in user gets the restricted terminal.
 */
export async function GET(request: Request) {
  const secret = process.env.TERMINAL_SECRET;
  const terminalUrl = process.env.NEXT_PUBLIC_TERMINAL_URL;
  if (!secret || !terminalUrl) {
    return NextResponse.json({ error: "TERMINAL_NOT_CONFIGURED" }, { status: 503 });
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const limited = rateLimit(`ticket:${session.user.id}`, 30, 60_000);
  if (limited) return limited;

  const payload = Buffer.from(
    JSON.stringify({
      sub: session.user.id,
      email: session.user.email,
      exp: Date.now() + 2 * 60 * 1000,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");

  return NextResponse.json({
    ticket: `${payload}.${signature}`,
    terminalUrl,
  });
}

import { createHmac } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Gives a logged-in user a 2-minute signed ticket for the terminal
 * server. The terminal server verifies it with the same
 * TERMINAL_SECRET, so it never needs database access.
 *
 * When TERMINAL_OWNER_EMAIL is set (host-shell mode on a free host
 * like Render, where there is no Docker sandbox), only that one
 * account gets a ticket — everyone else gets 403. The email also
 * travels inside the signed ticket so the terminal server can
 * enforce the same rule on its side.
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

  const ownerEmail = (process.env.TERMINAL_OWNER_EMAIL || "")
    .trim()
    .toLowerCase();
  if (
    ownerEmail &&
    (session.user.email || "").trim().toLowerCase() !== ownerEmail
  ) {
    return NextResponse.json({ error: "TERMINAL_OWNER_ONLY" }, { status: 403 });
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

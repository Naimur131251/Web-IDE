import { createHmac } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

/**
 * Gives a logged-in user a 2-minute signed ticket for the terminal
 * server. The terminal server verifies it with the same
 * TERMINAL_SECRET, so it never needs database access.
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

  const payload = Buffer.from(
    JSON.stringify({ sub: session.user.id, exp: Date.now() + 2 * 60 * 1000 }),
  ).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");

  return NextResponse.json({
    ticket: `${payload}.${signature}`,
    terminalUrl,
  });
}

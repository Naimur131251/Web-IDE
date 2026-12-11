import { connection, NextResponse } from "next/server";
import { isDbConfigured } from "@/lib/mongodb";

/** Lets the UI know what is set up yet. Booleans only — never secrets. */
export async function GET() {
  // Read env at request time, not build time.
  await connection();
  return NextResponse.json({
    dbConfigured: isDbConfigured,
    terminalConfigured: Boolean(
      process.env.TERMINAL_SECRET && process.env.NEXT_PUBLIC_TERMINAL_URL,
    ),
    githubImportConfigured: true,
  });
}

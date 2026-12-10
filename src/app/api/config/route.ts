import { connection, NextResponse } from "next/server";
import { isDbConfigured } from "@/lib/mongodb";

/** Lets the UI know whether login/database is set up yet. */
export async function GET() {
  // Read env at request time, not build time.
  await connection();
  return NextResponse.json({ dbConfigured: isDbConfigured });
}

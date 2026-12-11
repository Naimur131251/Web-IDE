import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { LIMITS } from "@/lib/limits";

/**
 * Code execution proxy.
 *
 * Default: Wandbox public API (free, no key) — good enough to start,
 * but it is a shared public service, so runs can be slow at times.
 *
 * Production path: self-host Piston on a VPS and set
 * CODE_RUNNER_URL=http://your-vps:2000 in .env.local — this route then
 * uses Piston instead, no code change needed.
 *
 * (Piston's own public API is no longer free for individual projects.)
 */

// Wandbox can be slow; allow the function up to 60s (Vercel Hobby max).
export const maxDuration = 60;

type Language = "python" | "cpp" | "c" | "java" | "javascript";

const WANDBOX_COMPILERS: Record<Exclude<Language, "javascript">, string> = {
  python: "cpython-3.12.16",
  cpp: "gcc-13.2.0",
  c: "gcc-13.2.0-c",
  java: "openjdk-jdk-21+35",
};

const PISTON_LANGUAGES: Record<Language, { language: string; version: string; file: string }> = {
  python: { language: "python", version: "3.12.0", file: "main.py" },
  cpp: { language: "c++", version: "10.2.0", file: "main.cpp" },
  c: { language: "c", version: "10.2.0", file: "main.c" },
  java: { language: "java", version: "15.0.2", file: "Main.java" },
  javascript: { language: "javascript", version: "18.15.0", file: "main.js" },
};

const MAX_CODE_BYTES = LIMITS.maxRunCodeBytes;
const MAX_STDIN_BYTES = LIMITS.maxRunStdinBytes;
const RUN_TIMEOUT_MS = 60_000;

interface RunResult {
  stdout: string;
  stderr: string;
  compileError: string;
  exitCode: number | null;
  runner: string;
}

async function runWithWandbox(
  language: Exclude<Language, "javascript">,
  code: string,
  stdin: string,
): Promise<RunResult> {
  const res = await fetch("https://wandbox.org/api/compile.json", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      compiler: WANDBOX_COMPILERS[language],
      options: language === "cpp" || language === "c" ? "warning,optimize" : "",
      stdin,
      save: false,
    }),
    signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`wandbox ${res.status}`);
  const data = await res.json();
  return {
    stdout: data.program_output ?? "",
    stderr: data.program_error ?? "",
    compileError: data.compiler_error ?? "",
    exitCode: data.status !== undefined && data.status !== "" ? Number(data.status) : null,
    runner: "Wandbox",
  };
}

async function runWithPiston(
  baseUrl: string,
  language: Language,
  code: string,
  stdin: string,
): Promise<RunResult> {
  const spec = PISTON_LANGUAGES[language];
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v2/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      language: spec.language,
      version: spec.version,
      files: [{ name: spec.file, content: code }],
      stdin,
      run_timeout: 10_000,
      compile_timeout: 10_000,
    }),
    signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`piston ${res.status}`);
  const data = await res.json();
  return {
    stdout: data.run?.stdout ?? "",
    stderr: data.run?.stderr ?? "",
    compileError: data.compile?.stderr ?? data.compile?.output ?? "",
    exitCode: data.run?.code ?? null,
    runner: "Piston (self-hosted)",
  };
}

export async function POST(request: Request) {
  const limited = rateLimit(`run:${clientIp(request)}`, 30, 60_000);
  if (limited) return limited;
  let body: { language?: unknown; code?: unknown; stdin?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const language = body.language as Language;
  if (!["python", "cpp", "c", "java", "javascript"].includes(language)) {
    return NextResponse.json({ error: "UNSUPPORTED_LANGUAGE" }, { status: 400 });
  }
  const code = typeof body.code === "string" ? body.code : "";
  const stdin = typeof body.stdin === "string" ? body.stdin : "";
  if (!code.trim()) {
    return NextResponse.json({ error: "EMPTY_CODE" }, { status: 400 });
  }
  if (code.length > MAX_CODE_BYTES || stdin.length > MAX_STDIN_BYTES) {
    return NextResponse.json(
      { error: "TOO_LARGE", message: "Code বা input খুব বড় — code সর্বোচ্চ 100KB, input 10KB।" },
      { status: 413 },
    );
  }

  const started = Date.now();
  try {
    const pistonUrl = process.env.CODE_RUNNER_URL;
    const result = pistonUrl
      ? await runWithPiston(pistonUrl, language, code, stdin)
      : language === "javascript"
        ? // JavaScript normally runs in the browser; this is a fallback error.
          (() => {
            throw new Error("JS runs in browser");
          })()
        : await runWithWandbox(language, code, stdin);
    return NextResponse.json({ ...result, timeMs: Date.now() - started });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return NextResponse.json(
      {
        error: timedOut ? "RUN_TIMEOUT" : "RUNNER_UNAVAILABLE",
        timeMs: Date.now() - started,
      },
      { status: timedOut ? 504 : 502 },
    );
  }
}

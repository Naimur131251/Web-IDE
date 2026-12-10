export type RunnableLanguage = "javascript" | "python" | "cpp" | "c" | "java";

export function runnableLanguage(path: string): RunnableLanguage | null {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "js":
    case "mjs":
      return "javascript";
    case "py":
      return "python";
    case "cpp":
    case "cc":
    case "cxx":
      return "cpp";
    case "c":
      return "c";
    case "java":
      return "java";
    default:
      return null;
  }
}

export interface RunOutput {
  stdout: string;
  stderr: string;
  compileError: string;
  exitCode: number | null;
  timeMs: number;
  runner: string;
}

const JS_TIMEOUT_MS = 5_000;

/**
 * Run JavaScript in a Web Worker: instant, no server needed.
 * console.log/error are captured; an infinite loop is killed by timeout.
 * (stdin is not available for JS in the browser.)
 */
export function runJavaScript(
  code: string,
  env: Record<string, string> = {},
): {
  promise: Promise<RunOutput>;
  stop: () => void;
} {
  const started = Date.now();
  const workerSource = `
    const format = (value) => {
      if (typeof value === "string") return value;
      try { return JSON.stringify(value, null, 2) ?? String(value); }
      catch { return String(value); }
    };
    console.log = (...args) => postMessage({ type: "stdout", text: args.map(format).join(" ") });
    console.info = console.log;
    console.warn = (...args) => postMessage({ type: "stderr", text: args.map(format).join(" ") });
    console.error = console.warn;
    onmessage = (e) => {
      try {
        // Env secrets: process.env.KEY and self.__ENV__ (Phase 9).
        self.__ENV__ = e.data.env;
        self.process = { env: e.data.env };
        const result = new Function(e.data.code)();
        if (result && typeof result.then === "function") {
          result.then(
            () => postMessage({ type: "done" }),
            (err) => { postMessage({ type: "stderr", text: String(err && err.stack || err) }); postMessage({ type: "done" }); },
          );
        } else {
          postMessage({ type: "done" });
        }
      } catch (err) {
        postMessage({ type: "stderr", text: String(err && err.stack || err) });
        postMessage({ type: "done" });
      }
    };
  `;
  const worker = new Worker(
    URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" })),
  );

  let stdout = "";
  let stderr = "";
  let settled = false;
  let resolvePromise: (value: RunOutput) => void = () => {};
  const promise = new Promise<RunOutput>((resolve) => {
    resolvePromise = resolve;
  });

  const finish = (timedOut = false) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    worker.terminate();
    resolvePromise({
      stdout,
      stderr: timedOut
        ? `${stderr}⏱ ${JS_TIMEOUT_MS / 1000} second-এ শেষ হয়নি — infinite loop হতে পারে, run বন্ধ করা হয়েছে।\n`
        : stderr,
      compileError: "",
      exitCode: timedOut ? null : stderr ? 1 : 0,
      timeMs: Date.now() - started,
      runner: "Browser",
    });
  };

  const timer = setTimeout(() => finish(true), JS_TIMEOUT_MS);
  worker.onmessage = (e: MessageEvent<{ type: string; text?: string }>) => {
    if (e.data.type === "stdout") stdout += `${e.data.text}\n`;
    else if (e.data.type === "stderr") stderr += `${e.data.text}\n`;
    else if (e.data.type === "done") finish();
  };
  worker.onerror = (e) => {
    stderr += `${e.message}\n`;
    finish();
  };
  worker.postMessage({ code, env });

  return { promise, stop: () => finish() };
}

/** Run Python/C/C++/Java through our /api/run proxy. */
export async function runRemote(
  language: Exclude<RunnableLanguage, "javascript">,
  code: string,
  stdin: string,
  signal: AbortSignal,
): Promise<RunOutput> {
  const res = await fetch("/api/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ language, code, stdin }),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? "RUN_FAILED");
  }
  return data as RunOutput;
}

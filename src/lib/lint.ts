"use client";

import type { Problem } from "./problems";

/**
 * In-browser ESLint (Phase 10) via eslint-linter-browserify.
 * TS/JSX is first stripped to plain JS with Sucrase (already a
 * dependency for React preview); Sucrase keeps line numbers, so
 * reported positions still match the original file closely.
 * Style rules (semi/quotes/indent) are off — Prettier owns style.
 */

const LINTABLE = /\.(js|mjs|cjs|jsx|ts|tsx)$/i;

export function isLintable(path: string): boolean {
  return LINTABLE.test(path);
}

// Browser + common Node globals so no-undef does not cry wolf.
const GLOBALS: Record<string, "readonly" | "writable"> = Object.fromEntries(
  [
    "window", "document", "console", "fetch", "localStorage", "sessionStorage",
    "setTimeout", "clearTimeout", "setInterval", "clearInterval",
    "requestAnimationFrame", "cancelAnimationFrame", "alert", "confirm",
    "prompt", "location", "history", "navigator", "URL", "URLSearchParams",
    "FormData", "Blob", "File", "FileReader", "Image", "Audio", "Event",
    "CustomEvent", "HTMLElement", "Element", "Node", "getComputedStyle",
    "matchMedia", "IntersectionObserver", "MutationObserver", "ResizeObserver",
    "WebSocket", "Worker", "process", "require", "module", "exports",
    "__dirname", "__filename", "Buffer", "global", "React", "ReactDOM",
  ].map((name) => [name, "readonly" as const]),
);

type LinterInstance = {
  verify: (code: string, config: unknown) => {
    ruleId: string | null;
    severity: number;
    message: string;
    line: number;
    column: number;
    endLine?: number;
    endColumn?: number;
    fatal?: boolean;
  }[];
};

let linterPromise: Promise<LinterInstance> | null = null;

function loadLinter(): Promise<LinterInstance> {
  if (!linterPromise) {
    linterPromise = import("eslint-linter-browserify").then((mod) => {
      const Linter = (mod as { Linter: new () => LinterInstance }).Linter;
      return new Linter();
    });
  }
  return linterPromise;
}

const CONFIG = {
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
    globals: GLOBALS,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
  rules: {
    "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    "no-undef": "error",
    eqeqeq: ["error", "always", { null: "ignore" }],
    "no-var": "warn",
    "prefer-const": "warn",
    "no-console": "warn",
    "no-debugger": "warn",
    "no-duplicate-imports": "warn",
    "no-unreachable": "warn",
    "no-constant-condition": "warn",
    "use-isnan": "error",
    "valid-typeof": "error",
  },
};

/** Lint one file. Returns [] for non-JS/TS files or unparseable code
 *  (Monaco/TS diagnostics already report syntax errors). */
export async function lintFile(path: string, content: string): Promise<Problem[]> {
  if (!isLintable(path)) return [];
  let code = content;
  if (/\.(ts|tsx|jsx)$/i.test(path)) {
    try {
      const { transform } = await import("sucrase");
      code = transform(content, {
        transforms: ["typescript", "jsx"],
        jsxRuntime: "classic",
        production: true,
      }).code;
    } catch {
      return []; // syntax error: TS diagnostics will show it
    }
  }
  try {
    const linter = await loadLinter();
    const messages = linter.verify(code, CONFIG);
    return messages
      .filter((m) => !m.fatal)
      .map((m) => ({
        path,
        line: m.line,
        column: m.column,
        endLine: m.endLine,
        endColumn: m.endColumn,
        severity: m.severity === 2 ? ("error" as const) : ("warning" as const),
        message: m.message,
        source: "ESLint",
        ruleId: m.ruleId ?? undefined,
      }));
  } catch {
    return [];
  }
}

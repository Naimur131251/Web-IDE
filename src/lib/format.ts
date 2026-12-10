"use client";

import type { EditorSettings } from "./settings";

/**
 * Prettier formatting in the browser (Phase 10).
 * Prettier + plugins are dynamically imported on first use so the
 * initial bundle stays light.
 */

const PARSER_BY_EXTENSION: Record<string, string> = {
  js: "babel",
  mjs: "babel",
  cjs: "babel",
  jsx: "babel",
  ts: "typescript",
  tsx: "typescript",
  json: "json",
  css: "css",
  scss: "scss",
  less: "less",
  html: "html",
  htm: "html",
  md: "markdown",
  markdown: "markdown",
  yaml: "yaml",
  yml: "yaml",
};

export function isFormattable(path: string): boolean {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return ext in PARSER_BY_EXTENSION;
}

type PrettierModule = typeof import("prettier/standalone");

let prettierPromise: Promise<{ prettier: PrettierModule; plugins: unknown[] }> | null =
  null;

function loadPrettier() {
  if (!prettierPromise) {
    prettierPromise = (async () => {
      const [prettier, babel, estree, typescript, postcss, html, markdown, yaml] =
        await Promise.all([
          import("prettier/standalone"),
          import("prettier/plugins/babel"),
          import("prettier/plugins/estree"),
          import("prettier/plugins/typescript"),
          import("prettier/plugins/postcss"),
          import("prettier/plugins/html"),
          import("prettier/plugins/markdown"),
          import("prettier/plugins/yaml"),
        ]);
      return {
        prettier,
        plugins: [
          babel.default ?? babel,
          estree.default ?? estree,
          typescript.default ?? typescript,
          postcss.default ?? postcss,
          html.default ?? html,
          markdown.default ?? markdown,
          yaml.default ?? yaml,
        ],
      };
    })();
  }
  return prettierPromise;
}

/**
 * Format `content`. Throws on syntax error (caller shows a Bangla
 * message in Output). Returns the formatted text.
 */
export async function formatCode(
  path: string,
  content: string,
  settings: EditorSettings,
): Promise<string> {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const parser = PARSER_BY_EXTENSION[ext];
  if (!parser) throw new Error("UNSUPPORTED");
  const { prettier, plugins } = await loadPrettier();
  return prettier.format(content, {
    parser,
    // Plugin module shapes differ per bundler; Prettier accepts these.
    plugins: plugins as never[],
    tabWidth: settings.tabSize,
    useTabs: false,
    singleQuote: settings.singleQuote,
    semi: settings.semi,
    printWidth: settings.printWidth,
    trailingComma: "all",
    endOfLine: "lf",
  });
}

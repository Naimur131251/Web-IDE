import { findNode, type TreeNode } from "./workspace";

/** All .html files in the tree, as paths. */
export function htmlFiles(tree: TreeNode[], prefix = ""): string[] {
  const result: string[] = [];
  for (const node of tree) {
    const path = prefix ? `${prefix}/${node.name}` : node.name;
    if (node.type === "folder")
      result.push(...htmlFiles(node.children ?? [], path));
    else if (/\.html?$/i.test(node.name)) result.push(path);
  }
  return result;
}

/** Pick the preview entry: active HTML file, else index.html, else first HTML. */
export function previewEntry(
  tree: TreeNode[],
  activePath: string | null,
): string | null {
  if (activePath && /\.html?$/i.test(activePath)) return activePath;
  const files = htmlFiles(tree);
  return files.find((f) => f === "index.html") ?? files[0] ?? null;
}

export type PreviewTarget = { kind: "html" | "react"; path: string };

const REACT_ENTRY_CANDIDATES = [
  "src/main.jsx",
  "src/main.tsx",
  "src/index.jsx",
  "src/index.tsx",
  "main.jsx",
  "main.tsx",
  "index.jsx",
  "index.tsx",
  "src/App.jsx",
  "src/App.tsx",
  "App.jsx",
  "App.tsx",
];

/** React entry file if this looks like a React project, else null. */
export function reactEntry(tree: TreeNode[]): string | null {
  for (const candidate of REACT_ENTRY_CANDIDATES) {
    if (fileContent(tree, candidate) !== null) return candidate;
  }
  // index.html pointing at a JSX/TSX module (Vite-style) also counts.
  const html = fileContent(tree, "index.html");
  const match = html?.match(/<script[^>]+src=["']([^"']+\.(?:jsx|tsx))["']/i);
  if (match) {
    const resolved = resolvePath("", match[1]);
    if (fileContent(tree, resolved) !== null) return resolved;
  }
  return null;
}

/**
 * What the Preview button should open: the active HTML/JSX file wins,
 * then a React entry, then index.html / first HTML.
 */
export function previewTarget(
  tree: TreeNode[],
  activePath: string | null,
): PreviewTarget | null {
  if (activePath && /\.(jsx|tsx)$/i.test(activePath)) {
    return { kind: "react", path: reactEntry(tree) ?? activePath };
  }
  if (activePath && /\.html?$/i.test(activePath)) {
    // A Vite-style index.html belongs to the React preview.
    const react = reactEntry(tree);
    if (react && activePath === "index.html")
      return { kind: "react", path: react };
    return { kind: "html", path: activePath };
  }
  const react = reactEntry(tree);
  if (react) return { kind: "react", path: react };
  const html = previewEntry(tree, activePath);
  return html ? { kind: "html", path: html } : null;
}

export function resolvePath(fromDir: string, ref: string): string {
  const clean = ref.split(/[?#]/)[0].replace(/^\.\//, "");
  if (clean.startsWith("/")) return clean.slice(1);
  const parts = (fromDir ? fromDir.split("/") : []).concat(clean.split("/"));
  const out: string[] = [];
  for (const part of parts) {
    if (part === "..") out.pop();
    else if (part && part !== ".") out.push(part);
  }
  return out.join("/");
}

export function fileContent(tree: TreeNode[], path: string): string | null {
  const node = findNode(tree, path);
  return node?.type === "file" ? (node.content ?? "") : null;
}

export const CONSOLE_BRIDGE = `<script>
(function () {
  var format = function (v) {
    if (typeof v === "string") return v;
    try { return JSON.stringify(v) ?? String(v); } catch (e) { return String(v); }
  };
  ["log", "info", "warn", "error"].forEach(function (level) {
    var original = console[level].bind(console);
    console[level] = function () {
      var args = Array.prototype.slice.call(arguments);
      parent.postMessage(
        { source: "web-ide-preview", level: level, text: args.map(format).join(" ") },
        "*",
      );
      original.apply(null, args);
    };
  });
  window.addEventListener("error", function (e) {
    parent.postMessage(
      { source: "web-ide-preview", level: "error", text: e.message },
      "*",
    );
  });
})();
</script>`;

/**
 * Build a single self-contained HTML document for the preview iframe:
 * linked local CSS/JS files are inlined, external URLs are left alone.
 */
/** Env secrets for the preview: window.__ENV__ and a process.env shim. */
export function envScript(env: Record<string, string>): string {
  const json = JSON.stringify(env).replace(/</g, "\\u003c");
  return `<script>window.__ENV__ = ${json}; window.process = { env: window.__ENV__ };</script>`;
}

export function buildPreviewHtml(
  tree: TreeNode[],
  entryPath: string,
  env: Record<string, string> = {},
): string {
  const html = fileContent(tree, entryPath) ?? "";
  const dir = entryPath.includes("/")
    ? entryPath.slice(0, entryPath.lastIndexOf("/"))
    : "";

  let result = html.replace(
    /<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi,
    (tag, href: string) => {
      if (/^(https?:)?\/\//i.test(href) || href.startsWith("data:")) return tag;
      if (!/rel=["']?stylesheet/i.test(tag) && !href.endsWith(".css"))
        return tag;
      const css = fileContent(tree, resolvePath(dir, href));
      if (css === null) return `<!-- ${href} not found -->`;
      return `<style>\n${css.replace(/<\/style/gi, "<\\/style")}\n</style>`;
    },
  );

  result = result.replace(
    /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (tag, src: string) => {
      if (/^(https?:)?\/\//i.test(src) || src.startsWith("data:")) return tag;
      const js = fileContent(tree, resolvePath(dir, src));
      if (js === null) return `<!-- ${src} not found -->`;
      return `<script>\n${js.replace(/<\/script/gi, "<\\/script")}\n</script>`;
    },
  );

  // Console bridge + env go first so they catch/serve everything after.
  const head = `${CONSOLE_BRIDGE}\n${envScript(env)}`;
  if (/<head[^>]*>/i.test(result)) {
    result = result.replace(/<head[^>]*>/i, (tag) => `${tag}\n${head}`);
  } else {
    result = `${head}\n${result}`;
  }
  return result;
}

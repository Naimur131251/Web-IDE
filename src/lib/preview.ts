import { findNode, type TreeNode } from "./workspace";

/** All .html files in the tree, as paths. */
export function htmlFiles(tree: TreeNode[], prefix = ""): string[] {
  const result: string[] = [];
  for (const node of tree) {
    const path = prefix ? `${prefix}/${node.name}` : node.name;
    if (node.type === "folder") result.push(...htmlFiles(node.children ?? [], path));
    else if (/\.html?$/i.test(node.name)) result.push(path);
  }
  return result;
}

/** Pick the preview entry: active HTML file, else index.html, else first HTML. */
export function previewEntry(tree: TreeNode[], activePath: string | null): string | null {
  if (activePath && /\.html?$/i.test(activePath)) return activePath;
  const files = htmlFiles(tree);
  return files.find((f) => f === "index.html") ?? files[0] ?? null;
}

function resolvePath(fromDir: string, ref: string): string {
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

function fileContent(tree: TreeNode[], path: string): string | null {
  const node = findNode(tree, path);
  return node?.type === "file" ? (node.content ?? "") : null;
}

const CONSOLE_BRIDGE = `<script>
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
export function buildPreviewHtml(tree: TreeNode[], entryPath: string): string {
  const html = fileContent(tree, entryPath) ?? "";
  const dir = entryPath.includes("/")
    ? entryPath.slice(0, entryPath.lastIndexOf("/"))
    : "";

  let result = html.replace(
    /<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi,
    (tag, href: string) => {
      if (/^(https?:)?\/\//i.test(href) || href.startsWith("data:")) return tag;
      if (!/rel=["']?stylesheet/i.test(tag) && !href.endsWith(".css")) return tag;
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

  // Console bridge goes first so it catches everything after it.
  if (/<head[^>]*>/i.test(result)) {
    result = result.replace(/<head[^>]*>/i, (head) => `${head}\n${CONSOLE_BRIDGE}`);
  } else {
    result = `${CONSOLE_BRIDGE}\n${result}`;
  }
  return result;
}

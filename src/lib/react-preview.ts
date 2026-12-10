import { CONSOLE_BRIDGE, envScript, fileContent, resolvePath } from "./preview";
import { flattenTree } from "./zip";
import type { TreeNode } from "./workspace";

/**
 * React preview without a build server: every project module is
 * transformed in the browser (sucrase: JSX/TSX + ESM->CJS), then run
 * inside the preview iframe with a tiny require() registry. React and
 * ReactDOM (18.3.1 UMD) are inlined, so preview works offline.
 */


const MODULE_EXTENSIONS = [".jsx", ".tsx", ".js", ".ts", ".mjs", ".json", ".css"];

function isModuleFile(path: string): boolean {
  return MODULE_EXTENSIONS.some((ext) => path.toLowerCase().endsWith(ext));
}

function errorHtml(title: string, detail: string): string {
  const escape = (text: string) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">${CONSOLE_BRIDGE}</head>
<body style="font-family:sans-serif;padding:24px;color:#991b1b;background:#fef2f2">
<h2 style="margin:0 0 8px">${escape(title)}</h2>
<pre style="white-space:pre-wrap;font-size:13px">${escape(detail)}</pre>
<script>console.error(${JSON.stringify(`${title} ${detail}`)});</script>
</body></html>`;
}

export async function buildReactPreviewHtml(
  tree: TreeNode[],
  entryPath: string,
  env: Record<string, string> = {},
): Promise<string> {
  let transform: typeof import("sucrase").transform;
  let reactUmd: string;
  let reactDomUmd: string;
  try {
    ({ transform } = await import("sucrase"));
    ({ REACT_UMD: reactUmd, REACT_DOM_UMD: reactDomUmd } = await import("./react-umd"));
  } catch {
    return errorHtml("React preview load হয়নি", "Transformer load হয়নি — page refresh করে আবার চেষ্টা করো।");
  }

  const files = flattenTree(tree).filter((f) => isModuleFile(f.path));
  const modules: Record<string, string> = {};
  for (const file of files) {
    if (file.path.endsWith(".css")) {
      modules[file.path] = `module.exports = {};`;
      continue;
    }
    if (file.path.endsWith(".json")) {
      modules[file.path] = `module.exports = ${file.content || "{}"};`;
      continue;
    }
    try {
      const result = transform(file.content, {
        transforms: ["jsx", "typescript", "imports"],
        jsxRuntime: "classic",
        filePath: file.path,
      });
      modules[file.path] = result.code;
    } catch (err) {
      return errorHtml(
        `Code-এ ভুল আছে: ${file.path}`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }
  if (!modules[entryPath]) {
    return errorHtml("React entry file পাওয়া যায়নি", entryPath);
  }

  const cssFiles = files.filter((f) => f.path.endsWith(".css"));
  const styles = cssFiles
    .map((f) => `<style data-file="${f.path}">\n${f.content.replace(/<\/style/gi, "<\\/style")}\n</style>`)
    .join("\n");

  // Keep the project's index.html shell (title, #root, linked CSS) when present.
  const indexHtml = fileContent(tree, "index.html");
  const title = indexHtml?.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "React Preview";

  const bundle = JSON.stringify(modules).replace(/</g, "\\u003c");
  const entryJson = JSON.stringify(entryPath);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title.replace(/</g, "&lt;")}</title>
${CONSOLE_BRIDGE}
${envScript(env)}
${styles}
</head>
<body>
<div id="root"></div>
<script>${reactUmd.replace(/<\/script/gi, "<\\/script")}</script>
<script>${reactDomUmd.replace(/<\/script/gi, "<\\/script")}</script>
<script>
const React = window.React;
const ReactDOMClient = window.ReactDOM;
const modules = ${bundle};
const cache = {};

function resolve(fromPath, request) {
  if (request === "react") return "react";
  if (request === "react-dom" || request === "react-dom/client") return "react-dom/client";
  if (!request.startsWith(".") && !request.startsWith("/")) {
    throw new Error('Package "' + request + '" preview-তে নেই — শুধু react, react-dom আর নিজের file import করা যাবে।');
  }
  const dir = fromPath.includes("/") ? fromPath.slice(0, fromPath.lastIndexOf("/")) : "";
  const base = request.startsWith("/")
    ? request.slice(1)
    : (dir ? dir + "/" : "") + request;
  const parts = [];
  for (const part of base.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  const joined = parts.join("/");
  const candidates = [joined, ...${JSON.stringify(MODULE_EXTENSIONS)}.map((ext) => joined + ext),
    ...${JSON.stringify(MODULE_EXTENSIONS)}.map((ext) => joined + "/index" + ext)];
  for (const candidate of candidates) {
    if (candidate in modules) return candidate;
  }
  throw new Error('File খুঁজে পাওয়া যায়নি: "' + request + '" (' + fromPath + ' থেকে)');
}

function requireModule(fromPath, request) {
  const resolved = resolve(fromPath, request);
  if (resolved === "react") return React;
  if (resolved === "react-dom/client") return ReactDOMClient;
  if (cache[resolved]) return cache[resolved].exports;
  const module = { exports: {} };
  cache[resolved] = module;
  const fn = new Function("module", "exports", "require", "React", "process", modules[resolved]);
  fn(module, module.exports, (req) => requireModule(resolved, req), React, window.process);
  return module.exports;
}

try {
  const entryExports = requireModule("", "./" + ${entryJson});
  // Entry is a bare App component (no main.jsx): mount it ourselves.
  const rootEl = document.getElementById("root");
  if (rootEl && !rootEl.hasChildNodes()) {
    const App = entryExports && (entryExports.default || entryExports.App);
    if (typeof App === "function") {
      ReactDOMClient.createRoot(rootEl).render(React.createElement(App));
    }
  }
} catch (err) {
  console.error(err && err.stack ? err.stack : String(err));
  document.getElementById("root").innerHTML =
    '<div style="font-family:sans-serif;padding:24px;color:#991b1b;background:#fef2f2">' +
    '<h2 style="margin:0 0 8px">React app চলেনি</h2><pre style="white-space:pre-wrap;font-size:13px"></pre></div>';
  document.querySelector("#root pre").textContent = String(err && err.message ? err.message : err);
}
</script>
</body>
</html>`;
}

export { resolvePath };

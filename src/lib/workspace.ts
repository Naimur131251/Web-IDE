export type NodeType = "file" | "folder";

export interface TreeNode {
  name: string;
  type: NodeType;
  /** files only */
  content?: string;
  /** folders only */
  children?: TreeNode[];
}

export const PROJECT_NAME = "my-first-project";

export function fileNode(name: string, content = ""): TreeNode {
  return { name, type: "file", content };
}

export function folderNode(name: string, children: TreeNode[] = []): TreeNode {
  return { name, type: "folder", children };
}

export const INITIAL_TREE: TreeNode[] = [
  fileNode(
    "script.js",
    `// Welcome to your Web IDE!
function greet(name) {
  return \`Hello, \${name}!\`;
}

const message = greet("Coder");
console.log(message);

for (let i = 1; i <= 5; i++) {
  console.log("Count:", i);
}
`,
  ),
  fileNode(
    "index.html",
    `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>My First Project</title>
    <link rel="stylesheet" href="style.css" />
  </head>
  <body>
    <h1>Hello, World!</h1>
    <p>This page was written inside the Web IDE.</p>
    <script src="script.js"></script>
  </body>
</html>
`,
  ),
  fileNode(
    "style.css",
    `body {
  font-family: sans-serif;
  background: #0f172a;
  color: #f8fafc;
  display: grid;
  place-items: center;
  min-height: 100vh;
  margin: 0;
}

h1 {
  font-size: 3rem;
}
`,
  ),
  folderNode("src", [
    fileNode(
      "utils.js",
      `export function add(a, b) {
  return a + b;
}

export function multiply(a, b) {
  return a * b;
}
`,
    ),
  ]),
  fileNode(
    "main.py",
    `# Welcome to your Web IDE!
def greet(name):
    return f"Hello, {name}!"

message = greet("Coder")
print(message)

for i in range(1, 6):
    print("Count:", i)
`,
  ),
  fileNode(
    "main.cpp",
    `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, Coder!" << endl;

    for (int i = 1; i <= 5; i++) {
        cout << "Count: " << i << endl;
    }
    return 0;
}
`,
  ),
  fileNode(
    "README.md",
    `# My First Project

This project lives inside the Web IDE.

- Hover a file in the explorer to rename or delete it
- Use the icons at the top of the explorer to create files and folders
- Type \`src/app.js\` as a file name to create folders automatically
`,
  ),
];

// ---------- language detection ----------

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  js: "javascript",
  mjs: "javascript",
  ts: "typescript",
  jsx: "javascript",
  tsx: "typescript",
  html: "html",
  css: "css",
  scss: "scss",
  py: "python",
  cpp: "cpp",
  cc: "cpp",
  c: "c",
  h: "cpp",
  java: "java",
  json: "json",
  md: "markdown",
  txt: "plaintext",
  sh: "shell",
  sql: "sql",
  php: "php",
  go: "go",
  rs: "rust",
};

export function languageFromName(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return LANGUAGE_BY_EXTENSION[ext] ?? "plaintext";
}

const EXTENSION_COLORS: Record<string, string> = {
  js: "#facc15",
  ts: "#38bdf8",
  jsx: "#facc15",
  tsx: "#38bdf8",
  html: "#fb923c",
  css: "#60a5fa",
  py: "#4ade80",
  cpp: "#f472b6",
  c: "#f472b6",
  java: "#f87171",
  md: "#a78bfa",
  json: "#fbbf24",
};

export function fileColor(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_COLORS[ext] ?? "#94a3b8";
}

export function languageLabel(language: string): string {
  const labels: Record<string, string> = {
    javascript: "JavaScript",
    typescript: "TypeScript",
    html: "HTML",
    css: "CSS",
    scss: "SCSS",
    python: "Python",
    cpp: "C++",
    c: "C",
    java: "Java",
    markdown: "Markdown",
    json: "JSON",
    plaintext: "Plain Text",
    shell: "Shell",
    sql: "SQL",
    php: "PHP",
    go: "Go",
    rust: "Rust",
  };
  return labels[language] ?? language;
}

/** Starter content for a newly created file, based on its extension. */
export function defaultContent(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "html":
      return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Document</title>
  </head>
  <body>
  </body>
</html>
`;
    case "py":
      return `# ${name}\n\nprint("Hello, World!")\n`;
    case "cpp":
    case "cc":
      return `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, World!" << endl;
    return 0;
}
`;
    case "c":
      return `#include <stdio.h>

int main() {
    printf("Hello, World!\\n");
    return 0;
}
`;
    case "java": {
      const className = name.replace(/\.java$/i, "") || "Main";
      return `public class ${className} {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}
`;
    }
    case "json":
      return `{\n  \n}\n`;
    case "md":
      return `# ${name.replace(/\.md$/i, "")}\n\n`;
    case "css":
      return `/* ${name} */\n\n`;
    default:
      return "";
  }
}

// ---------- tree helpers (all immutable: they return a new tree) ----------

function cloneTree(tree: TreeNode[]): TreeNode[] {
  return JSON.parse(JSON.stringify(tree)) as TreeNode[];
}

function sortNodes(nodes: TreeNode[]): TreeNode[] {
  return [...nodes].sort((a, b) => {
    if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export function findNode(tree: TreeNode[], path: string): TreeNode | null {
  const parts = path.split("/");
  let nodes = tree;
  let found: TreeNode | null = null;
  for (const part of parts) {
    found = nodes.find((n) => n.name === part) ?? null;
    if (!found) return null;
    nodes = found.children ?? [];
  }
  return found;
}

function childrenOf(tree: TreeNode[], parentPath: string): TreeNode[] | null {
  if (!parentPath) return tree;
  const parent = findNode(tree, parentPath);
  return parent?.children ?? null;
}

export function siblingExists(
  tree: TreeNode[],
  parentPath: string,
  name: string,
): boolean {
  const siblings = childrenOf(tree, parentPath);
  return !!siblings?.some((n) => n.name.toLowerCase() === name.toLowerCase());
}

/** All file paths under a node (or the node itself if it is a file). */
export function collectFilePaths(node: TreeNode, prefix: string): string[] {
  if (node.type === "file") return [prefix];
  return (node.children ?? []).flatMap((child) =>
    collectFilePaths(child, `${prefix}/${child.name}`),
  );
}

export function updateFileContent(
  tree: TreeNode[],
  path: string,
  content: string,
): TreeNode[] {
  const next = cloneTree(tree);
  const node = findNode(next, path);
  if (node && node.type === "file") node.content = content;
  return next;
}

/**
 * Create a file or folder inside parentPath. The name may contain slashes
 * ("src/app.js") — intermediate folders are created automatically.
 * Returns the new tree and the created node's path, or an error message.
 */
export function createNode(
  tree: TreeNode[],
  parentPath: string,
  rawName: string,
  type: NodeType,
): { tree: TreeNode[]; path: string } | { error: string } {
  const segments = rawName
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return { error: "নাম দিতে হবে।" };

  const next = cloneTree(tree);
  let currentPath = parentPath;
  let siblings = childrenOf(next, parentPath);
  if (!siblings) return { error: "Folder খুঁজে পাওয়া যায়নি।" };

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const isLast = i === segments.length - 1;
    const existing = siblings.find(
      (n) => n.name.toLowerCase() === segment.toLowerCase(),
    );

    if (isLast) {
      if (existing) return { error: `"${segment}" নামে আগে থেকেই আছে।` };
      siblings.push(
        type === "file"
          ? fileNode(segment, defaultContent(segment))
          : folderNode(segment),
      );
      const sorted = sortNodes(siblings);
      siblings.splice(0, siblings.length, ...sorted);
      return {
        tree: next,
        path: currentPath ? `${currentPath}/${segment}` : segment,
      };
    }

    if (existing && existing.type === "file") {
      return { error: `"${segment}" একটা file, folder না।` };
    }
    if (!existing) {
      siblings.push(folderNode(segment));
      const sorted = sortNodes(siblings);
      siblings.splice(0, siblings.length, ...sorted);
    }
    currentPath = currentPath ? `${currentPath}/${segment}` : segment;
    siblings = childrenOf(next, currentPath) ?? [];
  }
  return { error: "কিছু একটা ভুল হয়েছে।" };
}

export function renameNode(
  tree: TreeNode[],
  path: string,
  newName: string,
): { tree: TreeNode[]; path: string } | { error: string } {
  const name = newName.trim();
  if (!name) return { error: "নাম দিতে হবে।" };
  if (name.includes("/")) return { error: "নামে / দেওয়া যাবে না।" };

  const parentPath = path.includes("/")
    ? path.slice(0, path.lastIndexOf("/"))
    : "";
  const oldName = path.split("/").pop() ?? "";
  if (name !== oldName && siblingExists(tree, parentPath, name)) {
    return { error: `"${name}" নামে আগে থেকেই আছে।` };
  }

  const next = cloneTree(tree);
  const node = findNode(next, path);
  if (!node) return { error: "খুঁজে পাওয়া যায়নি।" };
  node.name = name;

  const siblings = childrenOf(next, parentPath);
  if (siblings) {
    const sorted = sortNodes(siblings);
    siblings.splice(0, siblings.length, ...sorted);
  }
  return { tree: next, path: parentPath ? `${parentPath}/${name}` : name };
}

export function deleteNode(tree: TreeNode[], path: string): TreeNode[] {
  const next = cloneTree(tree);
  const parentPath = path.includes("/")
    ? path.slice(0, path.lastIndexOf("/"))
    : "";
  const name = path.split("/").pop() ?? "";
  const siblings = childrenOf(next, parentPath);
  if (siblings) {
    const index = siblings.findIndex((n) => n.name === name);
    if (index >= 0) siblings.splice(index, 1);
  }
  return next;
}

/** Remap open-tab paths after a rename (folder rename moves children too). */
export function remapPaths(
  paths: string[],
  oldPath: string,
  newPath: string,
): string[] {
  return paths.map((p) => {
    if (p === oldPath) return newPath;
    if (p.startsWith(`${oldPath}/`)) return newPath + p.slice(oldPath.length);
    return p;
  });
}

export function isValidName(name: string): boolean {
  return !/[\\:*?"<>|]/.test(name);
}

/** Every file in the tree as {path, content} (Phase 10 helpers). */
export function flattenFiles(
  tree: TreeNode[],
  prefix = "",
): { path: string; content: string }[] {
  return tree.flatMap((node) => {
    const path = prefix ? `${prefix}/${node.name}` : node.name;
    return node.type === "file"
      ? [{ path, content: node.content ?? "" }]
      : flattenFiles(node.children ?? [], path);
  });
}

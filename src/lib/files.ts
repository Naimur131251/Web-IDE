export interface IdeFile {
  name: string;
  language: string;
  content: string;
}

export const PROJECT_NAME = "my-first-project";

export const INITIAL_FILES: IdeFile[] = [
  {
    name: "script.js",
    language: "javascript",
    content: `// Welcome to your Web IDE!
function greet(name) {
  return \`Hello, \${name}!\`;
}

const message = greet("Coder");
console.log(message);

for (let i = 1; i <= 5; i++) {
  console.log("Count:", i);
}
`,
  },
  {
    name: "index.html",
    language: "html",
    content: `<!DOCTYPE html>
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
  },
  {
    name: "style.css",
    language: "css",
    content: `body {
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
  },
  {
    name: "main.py",
    language: "python",
    content: `# Welcome to your Web IDE!
def greet(name):
    return f"Hello, {name}!"

message = greet("Coder")
print(message)

for i in range(1, 6):
    print("Count:", i)
`,
  },
  {
    name: "main.cpp",
    language: "cpp",
    content: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, Coder!" << endl;

    for (int i = 1; i <= 5; i++) {
        cout << "Count: " << i << endl;
    }
    return 0;
}
`,
  },
  {
    name: "README.md",
    language: "markdown",
    content: `# My First Project

This project lives inside the Web IDE.

- Edit any file from the explorer
- Switch tabs at the top
- Toggle dark / light theme from the top bar
`,
  },
];

const EXTENSION_COLORS: Record<string, string> = {
  js: "#facc15",
  ts: "#38bdf8",
  html: "#fb923c",
  css: "#60a5fa",
  py: "#4ade80",
  cpp: "#f472b6",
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
    python: "Python",
    cpp: "C++",
    markdown: "Markdown",
    json: "JSON",
  };
  return labels[language] ?? language;
}

import { fileNode, folderNode, type TreeNode } from "./workspace";

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  tree: TreeNode[];
  openFile: string;
}

export const TEMPLATES: ProjectTemplate[] = [
  {
    id: "blank",
    name: "Blank",
    description: "খালি project, একটা README দিয়ে শুরু",
    tree: [fileNode("README.md", "# My Project\n\n")],
    openFile: "README.md",
  },
  {
    id: "web",
    name: "HTML / CSS / JS",
    description: "Website বানানোর তৈরি কাঠামো",
    tree: [
      fileNode(
        "index.html",
        `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>My Website</title>
    <link rel="stylesheet" href="style.css" />
  </head>
  <body>
    <h1>Hello, World!</h1>
    <button id="btn">Click me</button>
    <script src="script.js"></script>
  </body>
</html>
`,
      ),
      fileNode(
        "style.css",
        `body {
  font-family: sans-serif;
  display: grid;
  place-items: center;
  min-height: 100vh;
  margin: 0;
}
`,
      ),
      fileNode(
        "script.js",
        `const btn = document.getElementById("btn");

btn.addEventListener("click", () => {
  alert("Button clicked!");
});
`,
      ),
    ],
    openFile: "index.html",
  },
  {
    id: "python",
    name: "Python",
    description: "main.py দিয়ে Python project",
    tree: [
      fileNode(
        "main.py",
        `def main():
    print("Hello, World!")


if __name__ == "__main__":
    main()
`,
      ),
      fileNode("README.md", "# Python Project\n\nRun: `python main.py`\n"),
    ],
    openFile: "main.py",
  },
  {
    id: "cpp",
    name: "C++",
    description: "main.cpp দিয়ে C++ project",
    tree: [
      fileNode(
        "main.cpp",
        `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, World!" << endl;
    return 0;
}
`,
      ),
      fileNode("README.md", "# C++ Project\n"),
    ],
    openFile: "main.cpp",
  },
  {
    id: "react",
    name: "React",
    description: "src/App.jsx সহ React — Preview-তে সরাসরি চলবে",
    tree: [
      folderNode("src", [
        fileNode(
          "App.jsx",
          `import { useState } from "react";
import "./index.css";

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <h1>Count: {count}</h1>
      <button onClick={() => setCount(count + 1)}>+</button>
    </div>
  );
}
`,
        ),
        fileNode(
          "index.css",
          `body {
  font-family: sans-serif;
  display: grid;
  place-items: center;
  min-height: 100vh;
  margin: 0;
  background: #0f172a;
  color: #f8fafc;
}

button {
  font-size: 1.25rem;
  padding: 0.25rem 1rem;
  border-radius: 0.5rem;
  border: none;
  background: #10b981;
  color: white;
  cursor: pointer;
}
`,
        ),
        fileNode(
          "main.jsx",
          `import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(<App />);
`,
        ),
      ]),
      fileNode(
        "index.html",
        `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>React App</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`,
      ),
      fileNode(
        "package.json",
        `{
  "name": "react-app",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "vite": "^6.0.0"
  }
}
`,
      ),
    ],
    openFile: "src/App.jsx",
  },
];

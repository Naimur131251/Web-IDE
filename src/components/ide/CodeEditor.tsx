"use client";

import * as monaco from "monaco-editor";
import Editor, { loader } from "@monaco-editor/react";
import { languageFromName } from "@/lib/workspace";

// Use the locally installed Monaco instead of the CDN,
// so the editor also works without internet after install.
loader.config({ monaco });

if (typeof window !== "undefined") {
  self.MonacoEnvironment = {
    getWorker(_workerId: string, label: string) {
      if (label === "json") {
        return new Worker(
          new URL(
            "monaco-editor/language/json/json.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
      }
      if (label === "css" || label === "scss" || label === "less") {
        return new Worker(
          new URL("monaco-editor/language/css/css.worker.js", import.meta.url),
          { type: "module" },
        );
      }
      if (label === "html" || label === "handlebars" || label === "razor") {
        return new Worker(
          new URL(
            "monaco-editor/language/html/html.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
      }
      if (label === "typescript" || label === "javascript") {
        return new Worker(
          new URL(
            "monaco-editor/language/typescript/ts.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
      }
      return new Worker(
        new URL("monaco-editor/editor/editor.worker.js", import.meta.url),
        { type: "module" },
      );
    },
  };
}

interface CodeEditorProps {
  readOnly?: boolean;
  path: string;
  content: string;
  theme: "dark" | "light";
  onChange: (path: string, content: string) => void;
  onCursorChange: (line: number, column: number) => void;
}

export default function CodeEditor({
  readOnly,
  path,
  content,
  theme,
  onChange,
  onCursorChange,
}: CodeEditorProps) {
  return (
    <Editor
      height="100%"
      path={path}
      language={languageFromName(path)}
      value={content}
      theme={theme === "dark" ? "vs-dark" : "light"}
      onChange={(value) => onChange(path, value ?? "")}
      onMount={(editor) => {
        editor.onDidChangeCursorPosition((e) => {
          onCursorChange(e.position.lineNumber, e.position.column);
        });
        editor.focus();
      }}
      options={{
        fontSize: 14,
        fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
        minimap: { enabled: true },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        tabSize: 2,
        wordWrap: "on",
        padding: { top: 12 },
        smoothScrolling: true,
        cursorBlinking: "smooth",
        readOnly: Boolean(readOnly),
      }}
    />
  );
}

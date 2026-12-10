"use client";

import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import Editor, { loader } from "@monaco-editor/react";
import { languageFromName } from "@/lib/workspace";
import type { EditorSettings } from "@/lib/settings";
import type { Problem } from "@/lib/problems";

// Use the locally installed Monaco instead of the CDN,
// so the editor also works without internet after install.
loader.config({ monaco });

if (typeof window !== "undefined") {
  self.MonacoEnvironment = {
    getWorker(_workerId: string, label: string) {
      if (label === "json") {
        return new Worker(
          new URL("monaco-editor/language/json/json.worker.js", import.meta.url),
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
          new URL("monaco-editor/language/html/html.worker.js", import.meta.url),
          { type: "module" },
        );
      }
      if (label === "typescript" || label === "javascript") {
        return new Worker(
          new URL("monaco-editor/language/typescript/ts.worker.js", import.meta.url),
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

// ---- TypeScript/JavaScript intelligence (Phase 10) ----
// Configure Monaco's built-in TS language service once: JSX, JS files,
// cross-file imports (models exist for every project JS/TS file),
// hover / go-to-definition / IntelliSense, semantic diagnostics.
let tsConfigured = false;
function configureTypeScript() {
  if (tsConfigured) return;
  tsConfigured = true;
  const ts = monaco.typescript;
  const compilerOptions: monaco.typescript.CompilerOptions = {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    jsx: ts.JsxEmit.ReactJSX,
    allowJs: true,
    checkJs: false,
    allowNonTsExtensions: true,
    allowSyntheticDefaultImports: true,
    esModuleInterop: true,
    resolveJsonModule: true,
    strict: false,
    noEmit: true,
    skipLibCheck: true,
  };
  for (const defaults of [ts.typescriptDefaults, ts.javascriptDefaults]) {
    defaults.setCompilerOptions(compilerOptions);
    defaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
      // 2307 = cannot find module (npm packages are not installed in
      // the browser), 7016 = missing declaration file. Both would
      // be noise in almost every project here.
      diagnosticCodesToIgnore: [2307, 7016, 2688],
    });
    defaults.setEagerModelSync(true);
  }
  // Lightweight React types so JSX + hooks get IntelliSense without
  // shipping the full @types/react.
  const reactTypes = `
declare module "react" {
  const React: any;
  export default React;
  export const useState: any;
  export const useEffect: any;
  export const useRef: any;
  export const useMemo: any;
  export const useCallback: any;
  export const useContext: any;
  export const useReducer: any;
  export const Fragment: any;
  export const createElement: any;
  export type ReactNode = any;
  export type FC<P = any> = (props: P) => any;
}
declare module "react-dom" {
  const ReactDOM: any;
  export default ReactDOM;
  export const createRoot: any;
}
declare module "react-dom/client" {
  export const createRoot: any;
  const ReactDOM: any;
  export default ReactDOM;
}
declare namespace JSX {
  interface IntrinsicElements { [elemName: string]: any; }
}
`;
  ts.typescriptDefaults.addExtraLib(reactTypes, "file:///node_modules/@types/react/index.d.ts");
  ts.javascriptDefaults.addExtraLib(reactTypes, "file:///node_modules/@types/react/index.d.ts");
}

export interface ProjectFile {
  path: string;
  content: string;
}

interface CodeEditorProps {
  readOnly?: boolean;
  path: string;
  content: string;
  settings: EditorSettings;
  /** All project JS/TS files, so imports resolve across files. */
  projectFiles: ProjectFile[];
  /** ESLint problems for the active file (shown as squiggles). */
  lintProblems: Problem[];
  onChange: (path: string, content: string) => void;
  onCursorChange: (line: number, column: number) => void;
  /** Monaco TS/JS diagnostics for the active file. */
  onDiagnostics: (path: string, problems: Problem[]) => void;
  onEditorMount: (editor: monaco.editor.IStandaloneCodeEditor) => void;
  /** Go-to-definition into another project file. */
  onOpenFileAt: (path: string, line: number, column: number) => void;
  /** IDE shortcuts, registered inside Monaco so they win over
   *  Monaco's own Ctrl+P / Ctrl+Shift+P / Ctrl+S bindings. */
  onShortcut: (action: ShortcutAction) => void;
}

export type ShortcutAction =
  | "save"
  | "run"
  | "quick-open"
  | "command-palette"
  | "toggle-sidebar"
  | "toggle-panel"
  | "format";

export default function CodeEditor({
  readOnly,
  path,
  content,
  settings,
  projectFiles,
  lintProblems,
  onChange,
  onCursorChange,
  onDiagnostics,
  onEditorMount,
  onOpenFileAt,
  onShortcut,
}: CodeEditorProps) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const shortcutRef = useRef(onShortcut);
  const diagnosticsRef = useRef(onDiagnostics);
  const pathRef = useRef(path);
  useEffect(() => {
    diagnosticsRef.current = onDiagnostics;
    shortcutRef.current = onShortcut;
    pathRef.current = path;
    registerDefinitionOpener(onOpenFileAt);
  }, [onDiagnostics, path, onOpenFileAt, onShortcut]);

  // Keep a Monaco model for every JS/TS project file so the TS
  // worker can resolve relative imports, hover and definitions.
  useEffect(() => {
    configureTypeScript();
    const wanted = new Set<string>();
    for (const file of projectFiles.slice(0, 200)) {
      const uri = monaco.Uri.parse(`file:///${file.path}`);
      wanted.add(uri.toString());
      const model = monaco.editor.getModel(uri);
      if (!model) {
        monaco.editor.createModel(file.content, languageFromName(file.path), uri);
      } else if (file.path !== pathRef.current && model.getValue() !== file.content) {
        model.setValue(file.content);
      }
    }
    // Dispose models of deleted/renamed files (never the active one).
    for (const model of monaco.editor.getModels()) {
      const uri = model.uri.toString();
      if (
        model.uri.scheme === "file" &&
        !wanted.has(uri) &&
        model.uri.path !== `/${pathRef.current}` &&
        /\.(js|mjs|cjs|jsx|ts|tsx|json)$/i.test(model.uri.path)
      ) {
        model.dispose();
      }
    }
  }, [projectFiles]);

  // ESLint squiggles on the active model.
  useEffect(() => {
    const uri = monaco.Uri.parse(`file:///${path}`);
    const model = monaco.editor.getModel(uri);
    if (!model) return;
    monaco.editor.setModelMarkers(
      model,
      "eslint",
      lintProblems.map((p) => ({
        startLineNumber: p.line,
        startColumn: p.column,
        endLineNumber: p.endLine ?? p.line,
        endColumn: p.endColumn ?? p.column + 1,
        message: p.ruleId ? `${p.message} (${p.ruleId})` : p.message,
        severity:
          p.severity === "error"
            ? monaco.MarkerSeverity.Error
            : p.severity === "warning"
              ? monaco.MarkerSeverity.Warning
              : monaco.MarkerSeverity.Info,
        source: "ESLint",
      })),
    );
  }, [lintProblems, path]);

  return (
    <Editor
      height="100%"
      path={`file:///${path}`}
      language={languageFromName(path)}
      value={content}
      theme={settings.theme === "dark" ? "vs-dark" : "light"}
      onChange={(value) => onChange(path, value ?? "")}
      onValidate={(markers) => {
        // Everything except our own ESLint markers = TS/JS diagnostics.
        const problems: Problem[] = markers
          .filter((m) => m.owner !== "eslint")
          .map((m) => ({
            path: pathRef.current,
            line: m.startLineNumber,
            column: m.startColumn,
            endLine: m.endLineNumber,
            endColumn: m.endColumn,
            severity:
              m.severity === monaco.MarkerSeverity.Error
                ? "error"
                : m.severity === monaco.MarkerSeverity.Warning
                  ? "warning"
                  : "info",
            message: m.message,
            source: /\.(ts|tsx)$/i.test(pathRef.current) ? "TypeScript" : "JavaScript",
          }));
        diagnosticsRef.current(pathRef.current, problems);
      }}
      beforeMount={() => configureTypeScript()}
      onMount={(editor) => {
        editorRef.current = editor;
        editor.onDidChangeCursorPosition((e) => {
          onCursorChange(e.position.lineNumber, e.position.column);
        });
        const run = (action: ShortcutAction) => () => shortcutRef.current(action);
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, run("save"));
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, run("run"));
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyP, run("quick-open"));
        editor.addCommand(
          monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyP,
          run("command-palette"),
        );
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyB, run("toggle-sidebar"));
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Backquote, run("toggle-panel"));
        editor.addCommand(
          monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF,
          run("format"),
        );
        onEditorMount(editor);
        editor.focus();
      }}
      options={{
        fontSize: settings.fontSize,
        fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
        minimap: { enabled: settings.minimap },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        tabSize: settings.tabSize,
        insertSpaces: true,
        wordWrap: settings.wordWrap ? "on" : "off",
        lineNumbers: settings.lineNumbers ? "on" : "off",
        padding: { top: 12 },
        smoothScrolling: true,
        cursorBlinking: "smooth",
        readOnly: Boolean(readOnly),
        quickSuggestions: true,
        suggestOnTriggerCharacters: true,
        parameterHints: { enabled: true },
        hover: { enabled: "on" },
        definitionLinkOpensInPeek: false,
        formatOnType: false,
        formatOnPaste: false,
      }}
    />
  );
}

// Registered once: go-to-definition into another file opens that
// file in our tab UI instead of Monaco trying to swap models itself.
let openerRegistered = false;
export function registerDefinitionOpener(
  openFileAt: (path: string, line: number, column: number) => void,
) {
  if (openerRegistered) return;
  openerRegistered = true;
  monaco.editor.registerEditorOpener({
    openCodeEditor(_source, resource, selectionOrPosition) {
      if (resource.scheme !== "file") return false;
      const targetPath = resource.path.replace(/^\//, "");
      let line = 1;
      let column = 1;
      if (selectionOrPosition) {
        if ("startLineNumber" in selectionOrPosition) {
          line = selectionOrPosition.startLineNumber;
          column = selectionOrPosition.startColumn;
        } else {
          line = selectionOrPosition.lineNumber;
          column = selectionOrPosition.column;
        }
      }
      openFileAt(targetPath, line, column);
      return true;
    },
  });
}

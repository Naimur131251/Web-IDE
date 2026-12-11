"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileCode2, Loader2 } from "lucide-react";
import {
  collectFilePaths,
  createNode,
  deleteNode,
  findNode,
  flattenFiles,
  INITIAL_TREE,
  languageFromName,
  PROJECT_NAME,
  remapPaths,
  renameNode,
  updateFileContent,
  type NodeType,
  type TreeNode,
} from "@/lib/workspace";
import type { ProjectTemplate } from "@/lib/templates";
import { signOut, useSession } from "@/lib/auth-client";
import TopBar from "./TopBar";
import ActivityBar, { type SidePanel } from "./ActivityBar";
import SourceControlPanel from "./SourceControlPanel";
import SecretsPanel from "./SecretsPanel";
import Explorer from "./Explorer";
import EditorTabs from "./EditorTabs";
import BottomPanel, { type OutputLine, type PanelTab } from "./BottomPanel";
import SettingsPanel from "./SettingsPanel";
import CommandPalette, { type PaletteItem } from "./CommandPalette";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type EditorSettings,
} from "@/lib/settings";
import { formatCode, isFormattable } from "@/lib/format";
import { lintFile } from "@/lib/lint";
import type { Problem } from "@/lib/problems";
import type * as Monaco from "monaco-editor";
import { runnableLanguage, runJavaScript, runRemote } from "@/lib/runner";
import { previewTarget } from "@/lib/preview";
import PreviewPanel from "./PreviewPanel";
import ShareDialog from "./ShareDialog";
import { downloadProjectZip } from "@/lib/zip";
import StatusBar from "./StatusBar";
import TemplatePicker from "./TemplatePicker";
import AuthDialog from "./AuthDialog";

// Monaco needs the browser (window), so never render it on the server.
const CodeEditor = dynamic(() => import("./CodeEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-slate-500">
      Loading editor…
    </div>
  ),
});

const STORAGE_KEY = "web-ide-workspace-v1";

interface SavedWorkspace {
  tree: TreeNode[];
  openTabs: string[];
  activePath: string | null;
}

interface IdeShellProps {
  mode: "guest" | "cloud";
  projectId?: string;
}

export default function IdeShell({ mode, projectId }: IdeShellProps) {
  const router = useRouter();
  const [settings, setSettings] = useState<EditorSettings>(DEFAULT_SETTINGS);
  const theme = settings.theme;
  const settingsLoadedRef = useRef(false);
  const [sideWidth, setSideWidth] = useState(240);
  const [panelHeight, setPanelHeight] = useState(208);
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem("web-ide-layout-v1");
      if (raw) {
        const saved = JSON.parse(raw) as { sideWidth?: number; panelHeight?: number };
        if (saved.sideWidth) setSideWidth(Math.min(520, Math.max(160, saved.sideWidth)));
        if (saved.panelHeight) setPanelHeight(Math.min(600, Math.max(100, saved.panelHeight)));
      }
    } catch { /* ignore */ }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  const saveLayout = (next: { sideWidth: number; panelHeight: number }) => {
    try { localStorage.setItem("web-ide-layout-v1", JSON.stringify(next)); } catch { /* ignore */ }
  };
  const startDrag = (kind: "side" | "panel") => (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY;
    const startW = sideWidth, startH = panelHeight;
    let w = startW, h = startH;
    document.body.style.cursor = kind === "side" ? "col-resize" : "row-resize";
    document.body.style.userSelect = "none";
    const move = (ev: PointerEvent) => {
      if (kind === "side") { w = Math.min(520, Math.max(160, startW + ev.clientX - startX)); setSideWidth(w); }
      else { h = Math.min(600, Math.max(100, startH + startY - ev.clientY)); setPanelHeight(h); }
    };
    const up = () => {
      document.body.style.cursor = ""; document.body.style.userSelect = "";
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      saveLayout({ sideWidth: w, panelHeight: h });
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setSettings(loadSettings());
    /* eslint-enable react-hooks/set-state-in-effect */
    settingsLoadedRef.current = true;
  }, []);
  useEffect(() => {
    if (settingsLoadedRef.current) saveSettings(settings);
  }, [settings]);
  const [tree, setTree] = useState<TreeNode[]>(INITIAL_TREE);
  const [openTabs, setOpenTabs] = useState<string[]>(["script.js", "index.html"]);
  const [activePath, setActivePath] = useState<string | null>("script.js");
  const [dirtyPaths, setDirtyPaths] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(true);
  const [sidePanel, setSidePanel] = useState<SidePanel | null>("explorer");
  const [panelOpen, setPanelOpen] = useState(true);
  const [outputLines, setOutputLines] = useState<OutputLine[]>([]);
  const [stdin, setStdin] = useState("");
  const [running, setRunning] = useState(false);
  const runAbortRef = useRef<AbortController | null>(null);
  const runStopRef = useRef<(() => void) | null>(null);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>("output");
  const [palette, setPalette] = useState<"files" | "commands" | null>(null);
  const [lintProblems, setLintProblems] = useState<Problem[]>([]);
  const [tsProblems, setTsProblems] = useState<Problem[]>([]);
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const [dbConfigured, setDbConfigured] = useState(false);

  // Cloud project state
  const [projectName, setProjectName] = useState(
    mode === "guest" ? "Guest project" : PROJECT_NAME,
  );
  const [visibility, setVisibility] = useState<"private" | "public" | null>(null);
  const [repoUrl, setRepoUrl] = useState<string | null>(null);
  const [envSecrets, setEnvSecrets] = useState<Record<string, string>>({});
  const [readOnly, setReadOnly] = useState(mode === "cloud");
  const [loadState, setLoadState] = useState<"loading" | "ready" | "not-found" | "error">(
    mode === "cloud" ? "loading" : "ready",
  );
  const loadedRef = useRef(false);

  const { data: session } = useSession();
  const user = session?.user ?? null;

  useEffect(() => {
    // Phones start with the drawer closed so the editor is visible.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.innerWidth < 768) setSidePanel(null);
  }, []);

  useEffect(() => {
    fetch("/api/config")
      .then((res) => res.json())
      .then((data) => setDbConfigured(Boolean(data.dbConfigured)))
      .catch(() => setDbConfigured(false));
  }, []);

  // Guest mode: restore the workspace saved in this browser.
  // Must run after mount (localStorage does not exist during SSR).
  useEffect(() => {
    if (mode !== "guest") return;
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw) as SavedWorkspace;
        if (Array.isArray(data.tree)) {
          setTree(data.tree);
          const tabs = (data.openTabs ?? []).filter(
            (p) => findNode(data.tree, p)?.type === "file",
          );
          setOpenTabs(tabs);
          setActivePath(
            data.activePath && tabs.includes(data.activePath)
              ? data.activePath
              : (tabs[tabs.length - 1] ?? null),
          );
        }
      }
    } catch {
      // Corrupted storage: fall back to the sample project.
    }
    loadedRef.current = true;
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [mode]);

  // Cloud mode: load the project from MongoDB.
  useEffect(() => {
    if (mode !== "cloud" || !projectId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}`);
        if (res.status === 404) {
          if (!cancelled) setLoadState("not-found");
          return;
        }
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        if (cancelled) return;
        const project = data.project;
        setProjectName(project.name);
        setVisibility(project.visibility);
        setRepoUrl(project.repoUrl ?? null);
        setReadOnly(!project.isOwner);
        setTree(project.tree);
        const tabs = (project.openTabs ?? []).filter(
          (path: string) => findNode(project.tree, path)?.type === "file",
        );
        setOpenTabs(tabs);
        setActivePath(
          project.activePath && tabs.includes(project.activePath)
            ? project.activePath
            : (tabs[tabs.length - 1] ?? null),
        );
        setDirtyPaths(new Set());
        loadedRef.current = true;
        setLoadState("ready");
        if (!project.isOwner) {
          setOutputLines((lines) => [
            ...lines,
            { text: "👁 এটা public project — read-only, edit করা যাবে না।", kind: "info" },
          ]);
        }
      } catch {
        if (!cancelled) setLoadState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, projectId, user?.id]);

  // Owner's env secrets, for JS run + preview injection (never for viewers).
  useEffect(() => {
    if (mode !== "cloud" || !projectId || readOnly || loadState !== "ready") return;
    let cancelled = false;
    fetch(`/api/projects/${projectId}/secrets`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.secrets) {
          setEnvSecrets(
            Object.fromEntries(
              (data.secrets as { key: string; value: string }[]).map((s) => [
                s.key,
                s.value,
              ]),
            ),
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mode, projectId, readOnly, loadState]);

  const saveWorkspace = useCallback(
    async (data: SavedWorkspace): Promise<boolean> => {
      try {
        if (mode === "cloud") {
          if (readOnly || !projectId) return true;
          const res = await fetch(`/api/projects/${projectId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });
          return res.ok;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
      } catch {
        return false;
      }
    },
    [mode, projectId, readOnly],
  );

  // Auto-save shortly after any change.
  useEffect(() => {
    if (!loadedRef.current || loadState !== "ready" || readOnly) return;
    setSaved(false);
    const timer = setTimeout(async () => {
      const ok = await saveWorkspace({ tree, openTabs, activePath });
      if (ok) {
        setDirtyPaths(new Set());
        setSaved(true);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [tree, openTabs, activePath, loadState, readOnly, saveWorkspace]);


  const activeNode = useMemo(
    () => (activePath ? findNode(tree, activePath) : null),
    [tree, activePath],
  );

  const openFile = useCallback((path: string) => {
    setOpenTabs((tabs) => (tabs.includes(path) ? tabs : [...tabs, path]));
    setActivePath(path);
    if (window.innerWidth < 768) setSidePanel(null);
  }, []);

  const closeTab = useCallback(
    (path: string) => {
      setOpenTabs((tabs) => {
        const next = tabs.filter((t) => t !== path);
        if (activePath === path) setActivePath(next[next.length - 1] ?? null);
        return next;
      });
    },
    [activePath],
  );

  const updateContent = useCallback((path: string, content: string) => {
    setTree((prev) => updateFileContent(prev, path, content));
    setDirtyPaths((prev) => new Set(prev).add(path));
  }, []);

  const problems = useMemo(
    () =>
      [...tsProblems, ...lintProblems].sort(
        (a, b) =>
          a.line - b.line ||
          a.column - b.column ||
          (a.severity === "error" ? 0 : 1) - (b.severity === "error" ? 0 : 1),
      ),
    [tsProblems, lintProblems],
  );
  const problemCounts = useMemo(
    () => ({
      errors: problems.filter((p) => p.severity === "error").length,
      warnings: problems.filter((p) => p.severity === "warning").length,
    }),
    [problems],
  );

  const projectFiles = useMemo(
    () =>
      flattenFiles(tree).filter((f) => /\.(js|mjs|cjs|jsx|ts|tsx|json)$/i.test(f.path)),
    [tree],
  );

  const jumpTo = useCallback((path: string, line: number, column: number) => {
    setOpenTabs((tabs) => (tabs.includes(path) ? tabs : [...tabs, path]));
    setActivePath(path);
    // Model switches on re-render; reveal shortly after.
    setTimeout(() => {
      const editor = editorRef.current;
      if (!editor) return;
      editor.setPosition({ lineNumber: line, column });
      editor.revealLineInCenter(line);
      editor.focus();
    }, 90);
  }, []);

  // Go-to-definition into another file opens it in our tabs.
  useEffect(() => {
    void import("./CodeEditor").then((mod) => mod.registerDefinitionOpener(jumpTo));
  }, [jumpTo]);

  const formatActiveFile = useCallback(async (): Promise<TreeNode[] | null> => {
    if (readOnly || !activePath || activeNode?.type !== "file") return null;
    if (!isFormattable(activePath)) {
      setPanelOpen(true);
      setPanelTab("output");
      setOutputLines((lines) => [
        ...lines,
        { text: `${activePath} — এই file type Prettier দিয়ে format করা যায় না।`, kind: "info" },
      ]);
      return null;
    }
    try {
      const formatted = await formatCode(activePath, activeNode.content ?? "", settings);
      if (formatted === (activeNode.content ?? "")) {
        setOutputLines((lines) => [
          ...lines,
          { text: `✨ ${activePath} আগেই formatted আছে।`, kind: "success" },
        ]);
        return tree;
      }
      const position = editorRef.current?.getPosition();
      const nextTree = updateFileContent(tree, activePath, formatted);
      setTree(nextTree);
      setDirtyPaths((prev) => new Set(prev).add(activePath));
      setOutputLines((lines) => [
        ...lines,
        { text: `✨ ${activePath} format হয়েছে (Prettier)।`, kind: "success" },
      ]);
      if (position) {
        setTimeout(() => {
          editorRef.current?.setPosition(position);
          editorRef.current?.focus();
        }, 30);
      }
      return nextTree;
    } catch {
      setPanelOpen(true);
      setPanelTab("output");
      setOutputLines((lines) => [
        ...lines,
        {
          text: `⚠ ${activePath} format করা যায়নি — code-এ syntax ভুল আছে কিনা দেখো।`,
          kind: "error",
        },
      ]);
      return null;
    }
  }, [readOnly, activePath, activeNode, settings, tree]);

  const handleSave = useCallback(async () => {
    let treeToSave = tree;
    // Format-on-save applies only to explicit Ctrl+S, never to the
    // background auto-save (that would move the cursor while typing).
    if (settings.formatOnSave && !readOnly && activePath && isFormattable(activePath)) {
      const formattedTree = await formatActiveFile();
      if (formattedTree) treeToSave = formattedTree;
    }
    const ok = await saveWorkspace({ tree: treeToSave, openTabs, activePath });
    if (ok) {
      setDirtyPaths(new Set());
      setSaved(true);
    }
  }, [tree, openTabs, activePath, saveWorkspace, settings.formatOnSave, readOnly, formatActiveFile]);

  // ESLint the active file, debounced.
  const activeContent = activeNode?.type === "file" ? (activeNode.content ?? "") : null;
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setLintProblems([]);
    setTsProblems([]);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [activePath]);

  useEffect(() => {
    if (!settings.lintEnabled) {
      /* eslint-disable-next-line react-hooks/set-state-in-effect */
      setLintProblems([]);
      return;
    }
    if (!activePath || activeContent === null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void lintFile(activePath, activeContent).then((found) => {
        if (!cancelled) setLintProblems(found);
      });
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activePath, activeContent, settings.lintEnabled]);

  const handleCreate = useCallback(
    (parentPath: string, name: string, type: NodeType): string | null => {
      const result = createNode(tree, parentPath, name, type);
      if ("error" in result) return result.error;
      setTree(result.tree);
      if (type === "file") openFile(result.path);
      return null;
    },
    [tree, openFile],
  );

  const handleRename = useCallback(
    (path: string, newName: string): string | null => {
      const result = renameNode(tree, path, newName);
      if ("error" in result) return result.error;
      setTree(result.tree);
      setOpenTabs((tabs) => remapPaths(tabs, path, result.path));
      setActivePath((current) =>
        current ? (remapPaths([current], path, result.path)[0] ?? current) : current,
      );
      setDirtyPaths((prev) => new Set(remapPaths([...prev], path, result.path)));
      return null;
    },
    [tree],
  );

  const handleDelete = useCallback(
    (path: string) => {
      const node = findNode(tree, path);
      const removedFiles = node ? collectFilePaths(node, path) : [path];
      setTree((prev) => deleteNode(prev, path));
      setOpenTabs((tabs) => {
        const next = tabs.filter((t) => !removedFiles.includes(t));
        if (activePath && removedFiles.includes(activePath)) {
          setActivePath(next[next.length - 1] ?? null);
        }
        return next;
      });
      setDirtyPaths((prev) => {
        const next = new Set(prev);
        for (const p of removedFiles) next.delete(p);
        return next;
      });
    },
    [tree, activePath],
  );

  const handlePickTemplate = useCallback((template: ProjectTemplate) => {
    setTree(JSON.parse(JSON.stringify(template.tree)) as TreeNode[]);
    setOpenTabs([template.openFile]);
    setActivePath(template.openFile);
    setDirtyPaths(new Set());
    setTemplatePickerOpen(false);
    setOutputLines((lines) => [...lines, { text: `Template applied: ${template.name}`, kind: "info" }]);
  }, []);

  const handleStop = useCallback(() => {
    runAbortRef.current?.abort();
    runStopRef.current?.();
  }, []);

  const handleRun = useCallback(async () => {
    setPanelOpen(true);
    if (running) return;
    if (!activePath || activeNode?.type !== "file") {
      setOutputLines((lines) => [
        ...lines,
        { text: "আগে একটা file খোলো, তারপর Run দাও।", kind: "info" },
      ]);
      return;
    }
    const language = runnableLanguage(activePath);
    if (!language) {
      if (/\.(html?|jsx|tsx)$/i.test(activePath)) {
        setPreviewOpen(true);
        setOutputLines((lines) => [
          ...lines,
          { text: `▶ ${activePath} — preview খুলেছে পাশে।`, kind: "info" },
        ]);
        return;
      }
      const hint = "এই file run করা যায় না — JS, Python, C, C++, Java file খোলো।";
      setOutputLines((lines) => [
        ...lines,
        { text: `▶ ${activePath}`, kind: "info" },
        { text: hint, kind: "info" },
      ]);
      return;
    }

    const code = activeNode.content ?? "";
    setRunning(true);
    setOutputLines((lines) => [...lines, { text: `▶ ${activePath}`, kind: "info" }]);
    try {
      let result;
      if (language === "javascript") {
        const run = runJavaScript(code, envSecrets);
        runStopRef.current = run.stop;
        result = await run.promise;
      } else {
        const controller = new AbortController();
        runAbortRef.current = controller;
        result = await runRemote(language, code, stdin, controller.signal);
      }
      setOutputLines((lines) => {
        const next = [...lines];
        if (result.compileError.trim())
          next.push({ text: result.compileError.replace(/\n$/, ""), kind: "error" });
        if (result.stdout) next.push({ text: result.stdout.replace(/\n$/, ""), kind: "stdout" });
        if (result.stderr.trim())
          next.push({ text: result.stderr.replace(/\n$/, ""), kind: "stderr" });
        if (!result.stdout && !result.stderr.trim() && !result.compileError.trim())
          next.push({ text: "(কোনো output নেই)", kind: "info" });
        next.push({
          text: `✓ শেষ — ${(result.timeMs / 1000).toFixed(1)}s · ${result.runner}${
            result.exitCode !== null && result.exitCode !== 0
              ? ` · exit code ${result.exitCode}`
              : ""
          }`,
          kind: result.exitCode === 0 || result.exitCode === null ? "success" : "error",
        });
        return next;
      });
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";
      const message =
        err instanceof Error && err.message === "RUN_TIMEOUT"
          ? "⏱ Runner 60 second-এ উত্তর দেয়নি — আবার Run দাও।"
          : aborted
            ? "■ Run বন্ধ করা হয়েছে।"
            : "⚠ Runner-এর সাথে যোগাযোগ হয়নি — internet check করে আবার Run দাও।";
      setOutputLines((lines) => [...lines, { text: message, kind: "error" }]);
    } finally {
      setRunning(false);
      runAbortRef.current = null;
      runStopRef.current = null;
    }
  }, [activePath, activeNode, running, stdin, envSecrets]);

  // Keyboard shortcuts (Phase 10) — list shown in Settings.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "s") {
        e.preventDefault();
        void handleSave();
      } else if (mod && e.key === "Enter") {
        e.preventDefault();
        void handleRun();
      } else if (mod && key === "p") {
        e.preventDefault();
        setPalette((current) =>
          e.shiftKey ? "commands" : current === "files" ? null : "files",
        );
      } else if (mod && key === "b") {
        e.preventDefault();
        setSidePanel((current) => (current === null ? "explorer" : null));
      } else if (mod && e.key === "`") {
        e.preventDefault();
        setPanelOpen((open) => !open);
      } else if (e.shiftKey && e.altKey && key === "f") {
        e.preventDefault();
        void formatActiveFile();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRun, handleSave, formatActiveFile]);

  const paletteItems: PaletteItem[] = useMemo(() => {
    if (palette === "files") {
      return flattenFiles(tree).map((file) => ({
        id: file.path,
        label: file.path,
        filePath: file.path,
        run: () => openFile(file.path),
      }));
    }
    const items: PaletteItem[] = [
      { id: "run", label: "Run active file", hint: "Ctrl+Enter", run: () => void handleRun() },
      {
        id: "format",
        label: "Format active file (Prettier)",
        hint: "Shift+Alt+F",
        run: () => void formatActiveFile(),
      },
      {
        id: "preview",
        label: previewOpen ? "Preview বন্ধ করো" : "Preview খোলো",
        run: () => setPreviewOpen((open) => !open),
      },
      {
        id: "terminal",
        label: "Terminal খোলো",
        run: () => {
          setPanelOpen(true);
          setPanelTab("terminal");
        },
      },
      {
        id: "problems",
        label: "Problems দেখো",
        run: () => {
          setPanelOpen(true);
          setPanelTab("problems");
        },
      },
      { id: "settings", label: "Settings খোলো", run: () => setSidePanel("settings") },
      {
        id: "theme",
        label: settings.theme === "dark" ? "Light theme" : "Dark theme",
        run: () =>
          setSettings((prev) => ({
            ...prev,
            theme: prev.theme === "dark" ? "light" : "dark",
          })),
      },
      {
        id: "sidebar",
        label: "Sidebar দেখানো/লুকানো",
        hint: "Ctrl+B",
        run: () => setSidePanel((current) => (current === null ? "explorer" : null)),
      },
      {
        id: "panel",
        label: "নিচের panel দেখানো/লুকানো",
        hint: "Ctrl+`",
        run: () => setPanelOpen((open) => !open),
      },
      {
        id: "quick-open",
        label: "Quick open file",
        hint: "Ctrl+P",
        run: () => setPalette("files"),
      },
      {
        id: "download-zip",
        label: "Project ZIP download",
        run: () => downloadProjectZip(projectName, tree),
      },
      ...(readOnly
        ? []
        : [
            {
              id: "new-file",
              label: "নতুন file (Explorer থেকে)",
              run: () => setSidePanel("explorer" as const),
            },
            {
              id: "template",
              label: "Template থেকে নতুন করে শুরু",
              run: () => setTemplatePickerOpen(true),
            },
          ]),
    ];
    return items;
  }, [palette, tree, openFile, handleRun, formatActiveFile, previewOpen, settings.theme, projectName, readOnly]);

  if (loadState === "loading") {
    return (
      <div className="flex h-dvh flex-col bg-[#1e1e1e]" aria-label="Project load হচ্ছে">
        <div className="flex h-12 items-center gap-3 border-b border-white/10 px-3">
          <div className="size-7 animate-pulse rounded-md bg-white/10" />
          <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
          <div className="ml-auto flex items-center gap-2 text-sm text-slate-400">
            <Loader2 size={16} className="animate-spin" /> Project load হচ্ছে…
          </div>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="hidden w-60 animate-pulse border-r border-white/10 bg-white/5 md:block" />
          <div className="flex-1 space-y-3 p-6">
            {[72, 56, 84, 48, 64].map((w) => (
              <div key={w} className="h-3.5 animate-pulse rounded bg-white/10" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadState === "not-found" || loadState === "error") {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-[#1e1e1e] px-4 text-center">
        <p className="text-lg font-semibold text-slate-100">
          {loadState === "not-found" ? "Project খুঁজে পাওয়া যায়নি" : "Project load হয়নি"}
        </p>
        <p className="max-w-sm text-sm text-slate-400">
          {loadState === "not-found"
            ? "Project-টা private হতে পারে, অথবা delete হয়ে গেছে। নিজের project হলে login করে আবার চেষ্টা করো।"
            : "Database-এর সাথে যোগাযোগ হয়নি। একটু পরে আবার চেষ্টা করো।"}
        </p>
        <div className="mt-2 flex gap-2">
          <Link
            href="/"
            className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-600"
          >
            Dashboard-এ যাও
          </Link>
          {!user && (
            <button
              type="button"
              onClick={() => setAuthDialogOpen(true)}
              className="rounded-md border border-white/20 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
            >
              Login
            </button>
          )}
        </div>
        {authDialogOpen && (
          <div className="dark">
            <AuthDialog
              dbConfigured={dbConfigured}
              onClose={() => setAuthDialogOpen(false)}
              onSuccess={() => setAuthDialogOpen(false)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={theme === "dark" ? "dark" : ""}>
      <div className="flex h-dvh flex-col overflow-hidden bg-white text-slate-800 dark:bg-[#1e1e1e] dark:text-slate-100">
        <TopBar
          theme={theme}
          projectName={projectName}
          activeFileName={activePath}
          readOnly={readOnly}
          visibility={visibility}
          user={user ? { name: user.name, email: user.email } : null}
          onToggleTheme={() =>
            setSettings((prev) => ({
              ...prev,
              theme: prev.theme === "dark" ? "light" : "dark",
            }))
          }
          onFormat={
            !readOnly && activePath && isFormattable(activePath)
              ? () => void formatActiveFile()
              : undefined
          }
          onShare={
            mode === "cloud" && !readOnly ? () => setShareOpen(true) : undefined
          }
          onDownloadZip={() => downloadProjectZip(projectName, tree)}
          onFork={
            mode === "cloud" && readOnly
              ? async () => {
                  if (!user) {
                    setAuthDialogOpen(true);
                    return;
                  }
                  const res = await fetch(`/api/projects/${projectId}/fork`, {
                    method: "POST",
                  });
                  if (res.ok) {
                    const data = await res.json();
                    router.push(`/editor/${data.project.id}`);
                  }
                }
              : undefined
          }
          previewOpen={previewOpen}
          onTogglePreview={() => {
            if (!previewOpen && !previewTarget(tree, activePath)) {
              setPanelOpen(true);
              setOutputLines((lines) => [
                ...lines,
                { text: "Preview-এর জন্য একটা HTML বা React (JSX/TSX) file লাগবে।", kind: "info" },
              ]);
              return;
            }
            setPreviewOpen((open) => !open);
          }}
          running={running}
          onRun={() => void handleRun()}
          onStop={handleStop}
          onLoginClick={() => setAuthDialogOpen(true)}
          onLogout={async () => {
            await signOut();
            if (mode === "cloud") router.push("/");
            else
              setOutputLines((lines) => [...lines, { text: "Logout হয়েছে — guest mode।", kind: "info" }]);
          }}
        />

        <div className="flex min-h-0 flex-1">
          <ActivityBar
            activePanel={sidePanel}
            onSelectPanel={(panel) =>
              setSidePanel((current) => (current === panel ? null : panel))
            }
            onQuickOpen={() => setPalette("files")}
          />
          {sidePanel && (
            <button
              type="button"
              aria-label="Panel বন্ধ করো"
              onClick={() => setSidePanel(null)}
              className="fixed inset-x-0 bottom-6 top-12 z-20 bg-black/40 md:hidden"
            />
          )}
          {sidePanel && (
            <div className="ide-side relative hidden shrink-0 md:flex" style={{ width: sideWidth }}>
          {sidePanel === "settings" && (
            <SettingsPanel settings={settings} onChange={setSettings} />
          )}
          {sidePanel === "git" && (
            <SourceControlPanel
              mode={mode}
              projectId={projectId}
              tree={tree}
              readOnly={readOnly}
              repoUrl={repoUrl}
              onRepoUrlChange={setRepoUrl}
              onRestore={(restored) => {
                setTree(restored);
                setOpenTabs((tabs) =>
                  tabs.filter((path) => findNode(restored, path)?.type === "file"),
                );
                setActivePath((current) =>
                  current && findNode(restored, current)?.type === "file"
                    ? current
                    : null,
                );
              }}
              onNotice={(text) =>
                setOutputLines((lines) => [...lines, { text, kind: "success" }])
              }
            />
          )}
          {sidePanel === "secrets" && (
            <SecretsPanel
              mode={mode}
              projectId={projectId}
              readOnly={readOnly}
              loggedIn={Boolean(user)}
              onLoginClick={() => setAuthDialogOpen(true)}
              onSecretsChange={setEnvSecrets}
            />
          )}
          {sidePanel === "explorer" && (
            <Explorer
              projectName={projectName}
              readOnly={readOnly}
              tree={tree}
              activePath={activePath}
              dirtyPaths={dirtyPaths}
              onOpenFile={openFile}
              onCreate={handleCreate}
              onRename={handleRename}
              onDelete={handleDelete}
              onNewFromTemplate={() => setTemplatePickerOpen(true)}
            />
          )}
            <div
              role="separator" aria-orientation="vertical" title="Drag করে বড়-ছোট করো (double-click: reset)"
              onPointerDown={startDrag("side")}
              onDoubleClick={() => { setSideWidth(240); saveLayout({ sideWidth: 240, panelHeight }); }}
              className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none hover:bg-emerald-500/40 active:bg-emerald-500/60"
            />
            </div>
          )}
          {/* Mobile drawer panels render outside the resizable wrapper */}
          <div className="md:hidden">
          {sidePanel === "settings" && (
            <SettingsPanel settings={settings} onChange={setSettings} />
          )}
          {sidePanel === "git" && (
            <SourceControlPanel mode={mode} projectId={projectId} tree={tree} readOnly={readOnly} repoUrl={repoUrl} onRepoUrlChange={setRepoUrl}
              onRestore={(restored) => { setTree(restored); setOpenTabs((tabs) => tabs.filter((path) => findNode(restored, path)?.type === "file")); setActivePath((current) => current && findNode(restored, current)?.type === "file" ? current : null); }}
              onNotice={(text) => setOutputLines((lines) => [...lines, { text, kind: "success" }])} />
          )}
          {sidePanel === "secrets" && (
            <SecretsPanel mode={mode} projectId={projectId} readOnly={readOnly} loggedIn={Boolean(user)} onLoginClick={() => setAuthDialogOpen(true)} onSecretsChange={setEnvSecrets} />
          )}
          {sidePanel === "explorer" && (
            <Explorer projectName={projectName} readOnly={readOnly} tree={tree} activePath={activePath} dirtyPaths={dirtyPaths} onOpenFile={openFile} onCreate={handleCreate} onRename={handleRename} onDelete={handleDelete} onNewFromTemplate={() => setTemplatePickerOpen(true)} />
          )}
          </div>

          <main className="flex min-w-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
            <EditorTabs
              openTabs={openTabs}
              activePath={activePath}
              dirtyPaths={dirtyPaths}
              onSelect={setActivePath}
              onClose={closeTab}
            />
            <div className="min-h-0 flex-1">
              {activePath && activeNode?.type === "file" ? (
                <CodeEditor
                  readOnly={readOnly}
                  path={activePath}
                  content={activeNode.content ?? ""}
                  settings={settings}
                  projectFiles={projectFiles}
                  lintProblems={settings.lintEnabled ? lintProblems : []}
                  onChange={updateContent}
                  onCursorChange={(line, column) => setCursor({ line, column })}
                  onDiagnostics={(path, found) => {
                    if (path === activePath) setTsProblems(found);
                  }}
                  onEditorMount={(editor) => {
                    editorRef.current = editor;
                  }}
                  onOpenFileAt={jumpTo}
                  onShortcut={(action) => {
                    if (action === "save") void handleSave();
                    else if (action === "run") void handleRun();
                    else if (action === "quick-open") setPalette("files");
                    else if (action === "command-palette") setPalette("commands");
                    else if (action === "toggle-sidebar")
                      setSidePanel((current) => (current === null ? "explorer" : null));
                    else if (action === "toggle-panel") setPanelOpen((open) => !open);
                    else if (action === "format") void formatActiveFile();
                  }}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400 dark:text-slate-500">
                  <FileCode2 size={48} strokeWidth={1.2} />
                  <p className="text-sm">বাম পাশ থেকে একটা file খোলো</p>
                </div>
              )}
            </div>
            {panelOpen && (
              <>
              <div
                role="separator" aria-orientation="horizontal" title="Drag করে বড়-ছোট করো (double-click: reset)"
                onPointerDown={startDrag("panel")}
                onDoubleClick={() => { setPanelHeight(208); saveLayout({ sideWidth, panelHeight: 208 }); }}
                className="relative z-20 h-1.5 shrink-0 cursor-row-resize touch-none hover:bg-emerald-500/40 active:bg-emerald-500/60"
              />
              <BottomPanel
                height={panelHeight}
                tree={tree}
                user={user ? { name: user.name } : null}
                onLoginClick={() => setAuthDialogOpen(true)}
                outputLines={outputLines}
                stdin={stdin}
                running={running}
                onStdinChange={setStdin}
                onClearOutput={() => setOutputLines([])}
                onClose={() => setPanelOpen(false)}
                problems={problems}
                onProblemClick={(problem) =>
                  jumpTo(problem.path, problem.line, problem.column)
                }
                tab={panelTab}
                onTabChange={setPanelTab}
              />
              </>
            )}
            </div>
            {previewOpen && previewTarget(tree, activePath) && (
              <PreviewPanel
                tree={tree}
                target={previewTarget(tree, activePath) as NonNullable<
                  ReturnType<typeof previewTarget>
                >}
                env={readOnly ? {} : envSecrets}
                onClose={() => setPreviewOpen(false)}
                onConsole={(level, text) =>
                  setOutputLines((lines) => [
                    ...lines.slice(-199),
                    {
                      text: `[preview] ${text}`,
                      kind: level === "error" || level === "warn" ? "stderr" : "stdout",
                    },
                  ])
                }
              />
            )}
          </main>
        </div>

        <StatusBar
          language={activePath ? languageFromName(activePath) : null}
          line={cursor.line}
          column={cursor.column}
          panelOpen={panelOpen}
          saved={saved}
          onTogglePanel={() => setPanelOpen((open) => !open)}
          problemCounts={problemCounts}
          tabSize={settings.tabSize}
          onProblemsClick={() => {
            setPanelOpen(true);
            setPanelTab("problems");
          }}
        />
      </div>

      {authDialogOpen && (
        <AuthDialog
          dbConfigured={dbConfigured}
          onClose={() => setAuthDialogOpen(false)}
          onSuccess={() => setAuthDialogOpen(false)}
        />
      )}
      {shareOpen && mode === "cloud" && projectId && visibility && (
        <ShareDialog
          projectId={projectId}
          projectName={projectName}
          visibility={visibility}
          onVisibilityChange={setVisibility}
          onClose={() => setShareOpen(false)}
        />
      )}
      {palette && (
        <CommandPalette
          mode={palette}
          items={paletteItems}
          onClose={() => setPalette(null)}
        />
      )}
      {templatePickerOpen && !readOnly && (
        <TemplatePicker
          onPick={handlePickTemplate}
          onClose={() => setTemplatePickerOpen(false)}
        />
      )}
    </div>
  );
}

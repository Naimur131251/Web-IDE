"use client";

import { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { FileCode2 } from "lucide-react";
import { INITIAL_FILES, type IdeFile } from "@/lib/files";
import TopBar from "./TopBar";
import ActivityBar from "./ActivityBar";
import Explorer from "./Explorer";
import EditorTabs from "./EditorTabs";
import BottomPanel from "./BottomPanel";
import StatusBar from "./StatusBar";

// Monaco needs the browser (window), so never render it on the server.
const CodeEditor = dynamic(() => import("./CodeEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-slate-500">
      Loading editor…
    </div>
  ),
});

export default function IdeShell() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [files, setFiles] = useState<IdeFile[]>(INITIAL_FILES);
  const [openTabs, setOpenTabs] = useState<string[]>([
    "script.js",
    "index.html",
  ]);
  const [activeFileName, setActiveFileName] = useState<string | null>(
    "script.js",
  );
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);
  const [outputLines, setOutputLines] = useState<string[]>([]);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });

  const activeFile = useMemo(
    () => files.find((f) => f.name === activeFileName) ?? null,
    [files, activeFileName],
  );

  const openFile = useCallback((name: string) => {
    setOpenTabs((tabs) => (tabs.includes(name) ? tabs : [...tabs, name]));
    setActiveFileName(name);
  }, []);

  const closeTab = useCallback(
    (name: string) => {
      setOpenTabs((tabs) => {
        const next = tabs.filter((t) => t !== name);
        if (activeFileName === name) {
          setActiveFileName(next[next.length - 1] ?? null);
        }
        return next;
      });
    },
    [activeFileName],
  );

  const updateContent = useCallback((name: string, content: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.name === name ? { ...f, content } : f)),
    );
  }, []);

  const handleRun = useCallback(() => {
    setPanelOpen(true);
    const target = activeFileName ?? "কোনো file খোলা নেই";
    setOutputLines((lines) => [
      ...lines,
      `▶ ${target}`,
      "আসল code run আসবে Phase 5-এ — এখন শুধু editor UI তৈরি।",
      "",
    ]);
  }, [activeFileName]);

  return (
    <div className={theme === "dark" ? "dark" : ""}>
      <div className="flex h-dvh flex-col bg-white text-slate-800 dark:bg-[#1e1e1e] dark:text-slate-100">
        <TopBar
          theme={theme}
          activeFileName={activeFileName}
          onToggleTheme={() =>
            setTheme((t) => (t === "dark" ? "light" : "dark"))
          }
          onRun={handleRun}
        />

        <div className="flex min-h-0 flex-1">
          <ActivityBar
            explorerOpen={explorerOpen}
            onToggleExplorer={() => setExplorerOpen((open) => !open)}
          />
          {explorerOpen && (
            <Explorer
              files={files}
              activeFileName={activeFileName}
              onOpenFile={openFile}
            />
          )}

          <main className="flex min-w-0 flex-1 flex-col">
            <EditorTabs
              openTabs={openTabs}
              activeFileName={activeFileName}
              onSelect={setActiveFileName}
              onClose={closeTab}
            />
            <div className="min-h-0 flex-1">
              {activeFile ? (
                <CodeEditor
                  file={activeFile}
                  theme={theme}
                  onChange={updateContent}
                  onCursorChange={(line, column) => setCursor({ line, column })}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400 dark:text-slate-500">
                  <FileCode2 size={48} strokeWidth={1.2} />
                  <p className="text-sm">বাম পাশ থেকে একটা file খোলো</p>
                </div>
              )}
            </div>
            {panelOpen && (
              <BottomPanel
                outputLines={outputLines}
                onClearOutput={() => setOutputLines([])}
                onClose={() => setPanelOpen(false)}
              />
            )}
          </main>
        </div>

        <StatusBar
          language={activeFile?.language ?? null}
          line={cursor.line}
          column={cursor.column}
          panelOpen={panelOpen}
          onTogglePanel={() => setPanelOpen((open) => !open)}
        />
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Keyboard, Loader2, Trash2, X } from "lucide-react";
import dynamic from "next/dynamic";
import type { TreeNode } from "@/lib/workspace";

const TerminalView = dynamic(() => import("./TerminalView"), { ssr: false });

type PanelTab = "output" | "input" | "problems" | "terminal";

export interface OutputLine {
  text: string;
  kind: "info" | "stdout" | "stderr" | "error" | "success";
}

interface BottomPanelProps {
  tree: TreeNode[];
  user: { name: string } | null;
  onLoginClick: () => void;
  outputLines: OutputLine[];
  stdin: string;
  running: boolean;
  onStdinChange: (value: string) => void;
  onClearOutput: () => void;
  onClose: () => void;
}

const LINE_CLASS: Record<OutputLine["kind"], string> = {
  info: "text-slate-400 dark:text-slate-500",
  stdout: "text-slate-700 dark:text-slate-200",
  stderr: "text-red-500 dark:text-red-400",
  error: "text-red-500 dark:text-red-400",
  success: "text-emerald-600 dark:text-emerald-400",
};

export default function BottomPanel({
  tree,
  user,
  onLoginClick,
  outputLines,
  stdin,
  running,
  onStdinChange,
  onClearOutput,
  onClose,
}: BottomPanelProps) {
  const [tab, setTab] = useState<PanelTab>("output");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep the newest output in view.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [outputLines, tab]);

  const tabClass = (active: boolean) =>
    `flex items-center gap-1.5 border-b-2 px-1 py-2 text-[11px] font-medium uppercase tracking-wider transition ${
      active
        ? "border-emerald-500 text-slate-800 dark:text-white"
        : "border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
    }`;

  return (
    <section
      className={`flex shrink-0 flex-col border-t border-slate-200 bg-white dark:border-white/10 dark:bg-[#181818] ${
        tab === "terminal" ? "h-72" : "h-52"
      }`}
    >
      <div className="flex items-center gap-4 px-4">
        <button
          type="button"
          onClick={() => setTab("output")}
          className={tabClass(tab === "output")}
        >
          Output
          {running && (
            <Loader2 size={12} className="animate-spin text-emerald-500" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("input")}
          className={tabClass(tab === "input")}
        >
          <Keyboard size={12} /> Input
          {stdin.trim() && (
            <span className="size-1.5 rounded-full bg-emerald-500" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("problems")}
          className={tabClass(tab === "problems")}
        >
          Problems
        </button>
        <button
          type="button"
          onClick={() => setTab("terminal")}
          className={tabClass(tab === "terminal")}
        >
          Terminal
        </button>
        <div className="ml-auto flex items-center gap-1">
          {tab === "output" && outputLines.length > 0 && (
            <button
              type="button"
              onClick={onClearOutput}
              aria-label="Clear output"
              className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {tab === "terminal" ? (
        <div className="min-h-0 flex-1 bg-[#181818]">
          <TerminalView tree={tree} user={user} onLoginClick={onLoginClick} />
        </div>
      ) : tab === "input" ? (
        <div className="flex flex-1 flex-col px-4 pb-3">
          <p className="pb-1.5 text-[12px] text-slate-400 dark:text-slate-500">
            Program input (stdin) — Python-এর <code>input()</code>, C++-এর{" "}
            <code>cin</code>-এর জন্য এখানে লিখে Run দাও। JavaScript-এ input চলবে
            না।
          </p>
          <textarea
            value={stdin}
            onChange={(e) => onStdinChange(e.target.value)}
            placeholder={"40 2"}
            spellCheck={false}
            className="min-h-0 flex-1 resize-none rounded-md border border-slate-200 bg-slate-50 p-2 font-mono text-[13px] outline-none transition focus:border-emerald-500 dark:border-white/10 dark:bg-[#1e1e1e]"
          />
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-2 font-mono text-[13px] leading-relaxed"
        >
          {tab === "output" &&
            (outputLines.length === 0 ? (
              <p className="text-slate-400 dark:text-slate-500">
                Run চাপলে output এখানে দেখাবে। JS, Python, C, C++, Java চলবে।
              </p>
            ) : (
              outputLines.map((line, i) => (
                <p
                  key={i}
                  className={`whitespace-pre-wrap ${LINE_CLASS[line.kind]}`}
                >
                  {line.text}
                </p>
              ))
            ))}
          {tab === "problems" && (
            <p className="text-slate-400 dark:text-slate-500">
              No problems detected.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

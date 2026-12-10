"use client";

import { useState } from "react";
import { Trash2, X } from "lucide-react";

type PanelTab = "output" | "problems" | "terminal";

interface BottomPanelProps {
  outputLines: string[];
  onClearOutput: () => void;
  onClose: () => void;
}

export default function BottomPanel({
  outputLines,
  onClearOutput,
  onClose,
}: BottomPanelProps) {
  const [tab, setTab] = useState<PanelTab>("output");

  const tabClass = (active: boolean) =>
    `border-b-2 px-1 py-2 text-[11px] font-medium uppercase tracking-wider transition ${
      active
        ? "border-emerald-500 text-slate-800 dark:text-white"
        : "border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
    }`;

  return (
    <section className="flex h-44 shrink-0 flex-col border-t border-slate-200 bg-white dark:border-white/10 dark:bg-[#181818]">
      <div className="flex items-center gap-4 px-4">
        <button
          type="button"
          onClick={() => setTab("output")}
          className={tabClass(tab === "output")}
        >
          Output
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

      <div className="flex-1 overflow-y-auto px-4 py-2 font-mono text-[13px] leading-relaxed">
        {tab === "output" &&
          (outputLines.length === 0 ? (
            <p className="text-slate-400 dark:text-slate-500">
              Run চাপলে output এখানে দেখাবে। (আসল code run আসবে Phase 5-এ)
            </p>
          ) : (
            outputLines.map((line, i) => (
              <p
                key={i}
                className="whitespace-pre-wrap text-slate-700 dark:text-slate-200"
              >
                {line}
              </p>
            ))
          ))}
        {tab === "problems" && (
          <p className="text-slate-400 dark:text-slate-500">
            No problems detected.
          </p>
        )}
        {tab === "terminal" && (
          <p className="text-slate-400 dark:text-slate-500">
            আসল terminal আসবে Phase 8-এ (xterm.js + Docker)।
          </p>
        )}
      </div>
    </section>
  );
}

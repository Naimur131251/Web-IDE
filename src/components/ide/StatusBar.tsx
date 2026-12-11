"use client";

import { AlertTriangle, Check, CircleAlert, CircleCheck, GitBranch, PanelBottom } from "lucide-react";
import { languageLabel } from "@/lib/workspace";

interface StatusBarProps {
  language: string | null;
  line: number;
  column: number;
  panelOpen: boolean;
  saved: boolean;
  onTogglePanel: () => void;
  problemCounts: { errors: number; warnings: number };
  tabSize: number;
  onProblemsClick: () => void;
}

export default function StatusBar({ language, line, column, panelOpen, saved, onTogglePanel, problemCounts, tabSize, onProblemsClick }: StatusBarProps) {
  return (
    <footer className="flex h-6 shrink-0 items-center gap-2.5 bg-emerald-600 sm:gap-4 px-3 text-[12px] text-white">
      <span className="hidden items-center gap-1 sm:flex">
        <GitBranch size={13} />
        main
      </span>
      <button
        type="button"
        onClick={onProblemsClick}
        title="Problems দেখো"
        className="flex items-center gap-1 rounded px-1 transition hover:bg-white/20"
      >
        {problemCounts.errors + problemCounts.warnings === 0 ? (
          <>
            <CircleCheck size={13} /> 0 problems
          </>
        ) : (
          <>
            <CircleAlert size={13} /> {problemCounts.errors}
            <AlertTriangle size={13} /> {problemCounts.warnings}
          </>
        )}
      </button>
      <span className="flex items-center gap-1">
        {saved ? (
          <>
            <Check size={13} /> Saved
          </>
        ) : (
          "Unsaved changes…"
        )}
      </span>
      <div className="ml-auto flex items-center gap-4">
        <span>
          Ln {line}, Col {column}
        </span>
        <span className="hidden sm:inline">Spaces: {tabSize}</span>
        <span className="hidden sm:inline">UTF-8</span>
        {language && <span>{languageLabel(language)}</span>}
        <button
          type="button"
          onClick={onTogglePanel}
          aria-label="Toggle panel"
          title="Toggle panel"
          className={`grid size-5 place-items-center rounded transition hover:bg-white/20 ${
            panelOpen ? "bg-white/20" : ""
          }`}
        >
          <PanelBottom size={14} />
        </button>
      </div>
    </footer>
  );
}

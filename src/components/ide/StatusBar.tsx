"use client";

import { Check, CircleCheck, GitBranch, PanelBottom } from "lucide-react";
import { languageLabel } from "@/lib/workspace";

interface StatusBarProps {
  language: string | null;
  line: number;
  column: number;
  panelOpen: boolean;
  saved: boolean;
  onTogglePanel: () => void;
}

export default function StatusBar({
  language,
  line,
  column,
  panelOpen,
  saved,
  onTogglePanel,
}: StatusBarProps) {
  return (
    <footer className="flex h-6 shrink-0 items-center gap-4 bg-emerald-600 px-3 text-[12px] text-white">
      <span className="flex items-center gap-1">
        <GitBranch size={13} />
        main
      </span>
      <span className="hidden items-center gap-1 sm:flex">
        <CircleCheck size={13} />0 problems
      </span>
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
        <span className="hidden sm:inline">Spaces: 2</span>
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

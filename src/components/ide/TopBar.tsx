"use client";

import { Code2, Moon, Play, Sun } from "lucide-react";
import { PROJECT_NAME } from "@/lib/workspace";

interface TopBarProps {
  theme: "dark" | "light";
  activeFileName: string | null;
  onToggleTheme: () => void;
  onRun: () => void;
}

export default function TopBar({
  theme,
  activeFileName,
  onToggleTheme,
  onRun,
}: TopBarProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-slate-200 bg-slate-100 px-3 dark:border-white/10 dark:bg-[#181818]">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-md bg-emerald-500 text-white">
          <Code2 size={16} />
        </span>
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Web IDE
        </span>
      </div>

      <span className="hidden text-slate-300 dark:text-slate-600 sm:inline">
        /
      </span>
      <span className="hidden truncate text-sm text-slate-500 dark:text-slate-400 sm:block">
        {PROJECT_NAME}
        {activeFileName ? ` / ${activeFileName}` : ""}
      </span>

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onRun}
          className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600"
        >
          <Play size={14} fill="currentColor" />
          Run
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="grid size-8 place-items-center rounded-md text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
    </header>
  );
}

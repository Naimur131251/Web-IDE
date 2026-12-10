"use client";

import { FileCode2, X } from "lucide-react";
import { fileColor } from "@/lib/files";

interface EditorTabsProps {
  openTabs: string[];
  activeFileName: string | null;
  onSelect: (name: string) => void;
  onClose: (name: string) => void;
}

export default function EditorTabs({
  openTabs,
  activeFileName,
  onSelect,
  onClose,
}: EditorTabsProps) {
  return (
    <div className="flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-[#181818]">
      {openTabs.map((name) => {
        const active = name === activeFileName;
        return (
          <div
            key={name}
            className={`group relative flex shrink-0 items-center gap-2 border-r border-slate-200 pl-3 pr-1.5 text-[13px] dark:border-white/10 ${
              active
                ? "bg-white text-slate-900 dark:bg-[#1e1e1e] dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            {active && (
              <span className="absolute inset-x-0 top-0 h-0.5 bg-emerald-500" />
            )}
            <button
              type="button"
              onClick={() => onSelect(name)}
              className="flex items-center gap-2 py-2"
            >
              <FileCode2 size={14} style={{ color: fileColor(name) }} />
              {name}
            </button>
            <button
              type="button"
              aria-label={`Close ${name}`}
              onClick={() => onClose(name)}
              className="grid size-5 place-items-center rounded text-slate-400 opacity-0 transition hover:bg-slate-200 hover:text-slate-800 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

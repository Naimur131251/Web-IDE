"use client";

import { ChevronDown, FileCode2 } from "lucide-react";
import { fileColor, PROJECT_NAME, type IdeFile } from "@/lib/files";

interface ExplorerProps {
  files: IdeFile[];
  activeFileName: string | null;
  onOpenFile: (name: string) => void;
}

export default function Explorer({
  files,
  activeFileName,
  onOpenFile,
}: ExplorerProps) {
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#1f1f1f]">
      <p className="px-4 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
        Explorer
      </p>
      <div className="flex items-center gap-1 px-2 py-1 text-[13px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
        <ChevronDown size={14} />
        <span className="truncate">{PROJECT_NAME}</span>
      </div>
      <ul className="mt-0.5 flex-1 overflow-y-auto pb-3">
        {files.map((file) => {
          const active = file.name === activeFileName;
          return (
            <li key={file.name}>
              <button
                type="button"
                onClick={() => onOpenFile(file.name)}
                className={`flex w-full items-center gap-2 py-1 pl-7 pr-3 text-left text-[13px] transition ${
                  active
                    ? "bg-emerald-500/10 text-slate-900 dark:bg-white/10 dark:text-white"
                    : "text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/5"
                }`}
              >
                <FileCode2
                  size={15}
                  style={{ color: fileColor(file.name) }}
                  className="shrink-0"
                />
                <span className="truncate">{file.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-slate-200 px-4 py-2 text-[11px] leading-relaxed text-slate-400 dark:border-white/10 dark:text-slate-500">
        File create / rename / delete আসবে Phase 2-তে।
      </p>
    </aside>
  );
}

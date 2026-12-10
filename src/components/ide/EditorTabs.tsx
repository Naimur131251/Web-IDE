"use client";

import { FileCode2, X } from "lucide-react";
import { fileColor } from "@/lib/workspace";

interface EditorTabsProps {
  openTabs: string[];
  activePath: string | null;
  dirtyPaths: Set<string>;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
}

export default function EditorTabs({
  openTabs,
  activePath,
  dirtyPaths,
  onSelect,
  onClose,
}: EditorTabsProps) {
  // Show the parent folder when two open files share the same name.
  const nameCounts = new Map<string, number>();
  for (const path of openTabs) {
    const name = path.split("/").pop() ?? path;
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }

  return (
    <div className="flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-[#181818]">
      {openTabs.map((path) => {
        const active = path === activePath;
        const name = path.split("/").pop() ?? path;
        const parent = path.includes("/")
          ? path.slice(0, path.lastIndexOf("/"))
          : "";
        const dirty = dirtyPaths.has(path);
        return (
          <div
            key={path}
            title={path}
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
              onClick={() => onSelect(path)}
              className="flex items-center gap-2 py-2"
            >
              <FileCode2 size={14} style={{ color: fileColor(name) }} />
              {name}
              {parent && (nameCounts.get(name) ?? 0) > 1 && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  {parent}
                </span>
              )}
            </button>
            {dirty ? (
              <span
                title="Unsaved changes"
                className="grid size-5 place-items-center"
                aria-label={`${name} has unsaved changes`}
              >
                <span className="size-2 rounded-full bg-amber-400 group-hover:hidden" />
                <button
                  type="button"
                  aria-label={`Close ${name}`}
                  onClick={() => onClose(path)}
                  className="hidden size-5 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 group-hover:grid dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X size={13} />
                </button>
              </span>
            ) : (
              <button
                type="button"
                aria-label={`Close ${name}`}
                onClick={() => onClose(path)}
                className="grid size-5 place-items-center rounded text-slate-400 opacity-0 transition hover:bg-slate-200 hover:text-slate-800 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X size={13} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

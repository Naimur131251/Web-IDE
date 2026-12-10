"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fileColor } from "@/lib/workspace";

export interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  /** file path, for the colored dot in quick-open */
  filePath?: string;
  run: () => void;
}

interface CommandPaletteProps {
  mode: "files" | "commands";
  items: PaletteItem[];
  onClose: () => void;
}

/** Fuzzy match: every query char appears in order; score by tightness. */
function fuzzyScore(query: string, text: string): number | null {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  let score = 0;
  let ti = 0;
  let lastMatch = -1;
  for (const ch of q) {
    const found = t.indexOf(ch, ti);
    if (found === -1) return null;
    score += lastMatch !== -1 && found === lastMatch + 1 ? 0 : found - ti;
    lastMatch = found;
    ti = found + 1;
  }
  return score;
}

export default function CommandPalette({ mode, items, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    if (!query.trim()) return items.slice(0, 50);
    return items
      .map((item) => ({ item, score: fuzzyScore(query.trim(), item.label) }))
      .filter((entry): entry is { item: PaletteItem; score: number } => entry.score !== null)
      .sort((a, b) => a.score - b.score)
      .slice(0, 50)
      .map((entry) => entry.item);
  }, [items, query]);

  const choose = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#252526]"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelected((s) => Math.min(s + 1, filtered.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelected((s) => Math.max(s - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(filtered[selected]);
            } else if (e.key === "Escape") {
              e.preventDefault();
              onClose();
            }
          }}
          placeholder={
            mode === "files"
              ? "File-এর নাম লেখো… (Ctrl+P)"
              : "Command লেখো… (Ctrl+Shift+P)"
          }
          className="w-full border-b border-slate-200 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-slate-400 dark:border-white/10 dark:placeholder:text-slate-500"
        />
        <ul className="max-h-80 overflow-y-auto py-1">
          {filtered.length === 0 && (
            <li className="px-4 py-3 text-sm text-slate-400 dark:text-slate-500">
              কিছু পাওয়া যায়নি।
            </li>
          )}
          {filtered.map((item, i) => (
            <li key={item.id}>
              <button
                type="button"
                onMouseEnter={() => setSelected(i)}
                onClick={() => choose(item)}
                className={`flex w-full items-center gap-2 px-4 py-2 text-left text-sm ${
                  i === selected
                    ? "bg-emerald-500/15 text-slate-900 dark:text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {item.filePath && (
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: fileColor(item.filePath) }}
                  />
                )}
                <span className="truncate">{item.label}</span>
                {item.hint && (
                  <span className="ml-auto shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
                    {item.hint}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

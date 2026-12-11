"use client";

import { RotateCcw, Settings as SettingsIcon } from "lucide-react";
import {
  DEFAULT_SETTINGS,
  KEYBINDINGS,
  type EditorSettings,
} from "@/lib/settings";

interface SettingsPanelProps {
  settings: EditorSettings;
  onChange: (settings: EditorSettings) => void;
}

export default function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const set = <K extends keyof EditorSettings>(key: K, value: EditorSettings[K]) =>
    onChange({ ...settings, [key]: value });

  const toggle = (
    label: string,
    key: keyof EditorSettings,
    hint?: string,
  ) => (
    <label className="flex cursor-pointer items-start justify-between gap-3 py-1.5">
      <span>
        <span className="block text-[13px] text-slate-700 dark:text-slate-200">{label}</span>
        {hint && <span className="block text-[11px] text-slate-400 dark:text-slate-500">{hint}</span>}
      </span>
      <input
        type="checkbox"
        checked={Boolean(settings[key])}
        onChange={(e) => set(key, e.target.checked as never)}
        className="mt-0.5 size-4 shrink-0 accent-emerald-500"
      />
    </label>
  );

  const numberRow = (
    label: string,
    key: "fontSize" | "tabSize" | "printWidth",
    min: number,
    max: number,
    step = 1,
  ) => (
    <label className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-[13px] text-slate-700 dark:text-slate-200">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={settings[key]}
        onChange={(e) => {
          const value = Number(e.target.value);
          if (Number.isFinite(value)) set(key, Math.min(max, Math.max(min, value)));
        }}
        className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-right text-[13px] outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#1e1e1e]"
      />
    </label>
  );

  const sectionTitle = (text: string) => (
    <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400 first:mt-0 dark:text-slate-500">
      {text}
    </h3>
  );

  return (
    <aside className="flex w-64 shrink-0 max-md:fixed max-md:bottom-6 max-md:left-11 max-md:top-12 max-md:z-30 max-md:w-[min(19rem,calc(100vw-2.75rem))] max-md:shadow-2xl flex-col overflow-y-auto border-r border-slate-200 bg-slate-50 px-3 py-3 dark:border-white/10 dark:bg-[#181818]">
      <div className="mb-2 flex items-center gap-2">
        <SettingsIcon size={15} className="text-emerald-500" />
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Settings</h2>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_SETTINGS })}
          title="সব setting আগের মতো করে দাও"
          className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <RotateCcw size={12} /> Reset
        </button>
      </div>
      <p className="mb-1 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
        Setting এই browser-এই save থাকে, সাথে সাথে editor-এ প্রয়োগ হয়।
      </p>

      {sectionTitle("Editor")}
      <label className="flex items-center justify-between gap-3 py-1.5">
        <span className="text-[13px] text-slate-700 dark:text-slate-200">Theme</span>
        <select
          value={settings.theme}
          onChange={(e) => set("theme", e.target.value as EditorSettings["theme"])}
          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[13px] outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#1e1e1e]"
        >
          <option value="dark">Dark</option>
          <option value="light">Light</option>
        </select>
      </label>
      {numberRow("Font size", "fontSize", 10, 28)}
      {numberRow("Tab size", "tabSize", 1, 8)}
      {toggle("Word wrap", "wordWrap", "লম্বা line ভেঙে দেখানো")}
      {toggle("Minimap", "minimap", "ডান পাশে code-এর ছোট মানচিত্র")}
      {toggle("Line numbers", "lineNumbers")}

      {sectionTitle("Format ও Lint")}
      {toggle("Format on save", "formatOnSave", "Ctrl+S চাপলে Prettier দিয়ে format হবে (auto-save-এ নয়)")}
      {toggle("Lint (ESLint)", "lintEnabled", "ভুল ধরিয়ে Problems-এ দেখাবে")}
      {toggle("Single quote", "singleQuote", "Prettier: ' এর বদলে \" ব্যবহার")}
      {toggle("Semicolon", "semi", "Prettier: line-এর শেষে ; রাখা")}
      {numberRow("Print width", "printWidth", 40, 160, 10)}

      {sectionTitle("Keyboard shortcuts")}
      <ul className="space-y-1.5 py-1">
        {KEYBINDINGS.map((binding) => (
          <li key={binding.keys} className="text-[12px] leading-snug">
            <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-200">
              {binding.keys}
            </kbd>{" "}
            <span className="text-slate-500 dark:text-slate-400">{binding.action}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

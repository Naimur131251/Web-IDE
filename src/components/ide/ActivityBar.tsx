"use client";

import {
  Blocks,
  Files,
  GitBranch,
  KeyRound,
  Search,
  Settings,
} from "lucide-react";

export type SidePanel = "explorer" | "git" | "secrets";

interface ActivityBarProps {
  activePanel: SidePanel | null;
  onSelectPanel: (panel: SidePanel) => void;
}

export default function ActivityBar({
  activePanel,
  onSelectPanel,
}: ActivityBarProps) {
  const itemClass = (active: boolean) =>
    `relative grid size-11 place-items-center transition ${
      active
        ? "text-slate-800 dark:text-white"
        : "text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
    }`;

  const item = (panel: SidePanel, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => onSelectPanel(panel)}
      aria-label={label}
      title={label}
      className={itemClass(activePanel === panel)}
    >
      {activePanel === panel && (
        <span className="absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 bg-emerald-500" />
      )}
      {icon}
    </button>
  );

  return (
    <nav className="flex w-12 shrink-0 flex-col items-center border-r border-slate-200 bg-slate-100 py-1 dark:border-white/10 dark:bg-[#181818]">
      {item("explorer", "Explorer", <Files size={22} strokeWidth={1.6} />)}
      <button
        type="button"
        aria-label="Search (coming soon)"
        title="Search — coming in a later phase"
        className={itemClass(false)}
      >
        <Search size={22} strokeWidth={1.6} />
      </button>
      {item("git", "Source Control", <GitBranch size={22} strokeWidth={1.6} />)}
      {item("secrets", "Env Secrets", <KeyRound size={22} strokeWidth={1.6} />)}
      <button
        type="button"
        aria-label="Extensions (coming soon)"
        title="Extensions — later phase"
        className={itemClass(false)}
      >
        <Blocks size={22} strokeWidth={1.6} />
      </button>
      <button
        type="button"
        aria-label="Settings (coming soon)"
        title="Settings — Phase 10"
        className={`${itemClass(false)} mt-auto`}
      >
        <Settings size={22} strokeWidth={1.6} />
      </button>
    </nav>
  );
}

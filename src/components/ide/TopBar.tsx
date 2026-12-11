"use client";

import Link from "next/link";
import { ArrowLeft, Code2, Download, Eye, GitFork, Globe, Loader2, Lock, LogIn, LogOut, Moon, Play, Share2, Square, Sun, WandSparkles, MonitorPlay } from "lucide-react";

interface TopBarProps {
  theme: "dark" | "light";
  projectName: string;
  activeFileName: string | null;
  readOnly?: boolean;
  visibility?: "private" | "public" | null;
  user: { name: string; email: string } | null;
  onToggleTheme: () => void;
  onShare?: () => void;
  onDownloadZip: () => void;
  onFork?: () => void;
  previewOpen: boolean;
  onTogglePreview: () => void;
  running: boolean;
  onFormat?: () => void;
  onRun: () => void;
  onStop: () => void;
  onLoginClick: () => void;
  onLogout: () => void;
}

export default function TopBar({
  theme,
  projectName,
  activeFileName,
  readOnly,
  visibility,
  user,
  onToggleTheme,
  onShare,
  onDownloadZip,
  onFork,
  previewOpen,
  onTogglePreview,
  running,
  onFormat,
  onRun,
  onStop,
  onLoginClick,
  onLogout,
}: TopBarProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b sm:gap-3 border-slate-200 bg-slate-100 px-3 dark:border-white/10 dark:bg-[#181818]">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-md bg-emerald-500 text-white">
          <Code2 size={16} />
        </span>
        <span className="hidden text-sm font-semibold text-slate-800 dark:text-slate-100 min-[420px]:block">Web IDE</span>
      </div>

      <Link
        href="/"
        title="Dashboard"
        aria-label="Back to dashboard"
        className="grid size-8 shrink-0 place-items-center rounded-md text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
      >
        <ArrowLeft size={16} />
      </Link>
      <span className="hidden truncate text-sm text-slate-500 dark:text-slate-400 sm:block">
        <span className="font-medium text-slate-700 dark:text-slate-200">{projectName}</span>
        {activeFileName ? ` / ${activeFileName}` : ""}
      </span>
      {visibility && (
        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300 md:flex">
          {visibility === "public" ? <Globe size={11} /> : <Lock size={11} />}
          {visibility}
        </span>
      )}
      {readOnly && (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
          <Eye size={11} /> read-only
        </span>
      )}

      <div className="ml-auto flex items-center gap-2">
        {onFork && (
          <button
            type="button"
            onClick={onFork}
            title="Fork this project"
            className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600"
          >
            <GitFork size={14} /> <span className="hidden sm:inline">Fork</span>
          </button>
        )}
        {onShare && (
          <button
            type="button"
            onClick={onShare}
            title="Share link"
            className="hidden size-8 min-[420px]:grid place-items-center rounded-md text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <Share2 size={16} />
          </button>
        )}
        <button
          type="button"
          onClick={onDownloadZip}
          title="Download as ZIP"
          aria-label="Download as ZIP"
          className="hidden size-8 sm:grid place-items-center rounded-md text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
        >
          <Download size={16} />
        </button>
        {onFormat && (
          <button
            type="button"
            onClick={onFormat}
            title="Format file — Prettier (Shift+Alt+F)"
            aria-label="Format file"
            className="hidden size-8 sm:grid place-items-center rounded-md text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <WandSparkles size={16} />
          </button>
        )}
        <button
          type="button"
          onClick={onTogglePreview}
          title="Web preview"
          className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition ${
            previewOpen
              ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "border-slate-300 text-slate-600 hover:bg-slate-200 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10"
          }`}
        >
          <MonitorPlay size={14} /> <span className="hidden sm:inline">Preview</span>
        </button>
        {running ? (
          <button
            type="button"
            onClick={onStop}
            className="flex items-center gap-1.5 rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-red-600"
          >
            <Loader2 size={14} className="animate-spin" />
            Stop
            <Square size={11} fill="currentColor" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onRun}
            title="Run (Ctrl+Enter)"
            className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600"
          >
            <Play size={14} fill="currentColor" />
            Run
          </button>
        )}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="hidden size-8 min-[420px]:grid place-items-center rounded-md text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        {user ? (
          <div className="flex items-center gap-2">
            <span
              title={user.email}
              className="grid size-8 place-items-center rounded-full bg-emerald-500/15 text-sm font-semibold text-emerald-600 dark:text-emerald-400"
            >
              {(user.name || user.email).charAt(0).toUpperCase()}
            </span>
            <span className="hidden max-w-32 truncate text-sm text-slate-700 dark:text-slate-200 md:block">
              {user.name}
            </span>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Logout"
              title="Logout"
              className="grid size-8 place-items-center rounded-md text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
            >
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onLoginClick}
            className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-200 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <LogIn size={14} />
            <span className="hidden sm:inline">Login</span>
          </button>
        )}
      </div>
    </header>
  );
}

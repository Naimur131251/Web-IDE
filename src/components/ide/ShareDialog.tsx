"use client";

import { useState } from "react";
import { Check, Copy, Globe, Loader2, Lock, X } from "lucide-react";

interface ShareDialogProps {
  projectId: string;
  projectName: string;
  visibility: "private" | "public";
  onVisibilityChange: (visibility: "private" | "public") => void;
  onClose: () => void;
}

export default function ShareDialog({
  projectId,
  projectName,
  visibility,
  onVisibilityChange,
  onClose,
}: ShareDialogProps) {
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const link =
    typeof window !== "undefined"
      ? `${window.location.origin}/editor/${projectId}`
      : `/editor/${projectId}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Clipboard blocked: select the input so the user can copy manually.
      document.querySelector<HTMLInputElement>("#share-link-input")?.select();
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const setVisibility = async (next: "private" | "public") => {
    setLoading(true);
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: next }),
    });
    setLoading(false);
    if (res.ok) onVisibilityChange(next);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl dark:bg-[#252526]">
        <div className="flex items-center">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100">
            Share &ldquo;{projectName}&rdquo;
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ml-auto grid size-7 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-lg bg-slate-100 p-3 dark:bg-white/5">
          {visibility === "public" ? (
            <Globe size={18} className="mt-0.5 shrink-0 text-emerald-500" />
          ) : (
            <Lock size={18} className="mt-0.5 shrink-0 text-slate-400" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {visibility === "public" ? "Public project" : "Private project"}
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
              {visibility === "public"
                ? "Link যার কাছে থাকবে সে project-টা দেখতে আর fork করতে পারবে, কিন্তু edit করতে পারবে না।"
                : "শুধু তুমি দেখতে পাবে। Share করতে হলে public করো।"}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              void setVisibility(visibility === "public" ? "private" : "public")
            }
            className="flex shrink-0 items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-200 disabled:opacity-60 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
          >
            {loading && <Loader2 size={13} className="animate-spin" />}
            {visibility === "public" ? "Make private" : "Make public"}
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <input
            id="share-link-input"
            value={link}
            readOnly
            onFocus={(e) => e.target.select()}
            className="min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[13px] text-slate-600 outline-none dark:border-white/10 dark:bg-[#1e1e1e] dark:text-slate-300"
          />
          <button
            type="button"
            onClick={() => void copyLink()}
            className="flex shrink-0 items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-600"
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
        {visibility === "private" && (
          <p className="mt-2 text-[13px] text-amber-600 dark:text-amber-400">
            এখন link পাঠালে অন্য কেউ খুলতে পারবে না — আগে public করো।
          </p>
        )}
      </div>
    </div>
  );
}

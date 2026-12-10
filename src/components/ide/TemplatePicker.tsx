"use client";

import { useState } from "react";
import { FileCode2, X } from "lucide-react";
import { TEMPLATES, type ProjectTemplate } from "@/lib/templates";

interface TemplatePickerProps {
  onPick: (template: ProjectTemplate) => void;
  onClose: () => void;
}

export default function TemplatePicker({
  onPick,
  onClose,
}: TemplatePickerProps) {
  const [confirming, setConfirming] = useState<ProjectTemplate | null>(null);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl dark:bg-[#252526]">
        <div className="flex items-center">
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
            New project from template
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ml-auto grid size-7 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {confirming ? (
          <div className="mt-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong>{confirming.name}</strong> template নিলে বর্তমান
              project-এর সব file বদলে যাবে। নিশ্চিত?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-md px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                onClick={() => setConfirming(null)}
              >
                Back
              </button>
              <button
                type="button"
                className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-600"
                onClick={() => onPick(confirming)}
              >
                Yes, replace
              </button>
            </div>
          </div>
        ) : (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {TEMPLATES.map((template) => (
              <li key={template.id}>
                <button
                  type="button"
                  onClick={() => setConfirming(template)}
                  className="flex w-full items-start gap-3 rounded-lg border border-slate-200 p-3 text-left transition hover:border-emerald-500 hover:bg-emerald-500/5 dark:border-white/10"
                >
                  <FileCode2
                    size={20}
                    className="mt-0.5 shrink-0 text-emerald-500"
                  />
                  <span>
                    <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                      {template.name}
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-slate-500 dark:text-slate-400">
                      {template.description}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ExternalLink,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import { buildPreviewHtml, type PreviewTarget } from "@/lib/preview";
import { buildReactPreviewHtml } from "@/lib/react-preview";
import type { TreeNode } from "@/lib/workspace";

type Device = "desktop" | "tablet" | "mobile";

const DEVICE_WIDTH: Record<Device, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "390px",
};

interface PreviewPanelProps {
  tree: TreeNode[];
  target: PreviewTarget;
  env?: Record<string, string>;
  onClose: () => void;
  onConsole: (level: string, text: string) => void;
}

export default function PreviewPanel({
  tree,
  target,
  env = {},
  onClose,
  onConsole,
}: PreviewPanelProps) {
  const [device, setDevice] = useState<Device>("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const [srcDoc, setSrcDoc] = useState("");
  const onConsoleRef = useRef(onConsole);
  useEffect(() => {
    onConsoleRef.current = onConsole;
  }, [onConsole]);

  const envKey = JSON.stringify(env);
  const htmlPreview = useMemo(
    () =>
      target.kind === "html"
        ? buildPreviewHtml(
            tree,
            target.path,
            JSON.parse(envKey) as Record<string, string>,
          )
        : "",
    [tree, target, envKey],
  );
  const [reactHtml, setReactHtml] = useState("");
  useEffect(() => {
    if (target.kind !== "react") return;
    let cancelled = false;
    void buildReactPreviewHtml(
      tree,
      target.path,
      JSON.parse(envKey) as Record<string, string>,
    ).then((html) => {
      if (!cancelled) setReactHtml(html);
    });
    return () => {
      cancelled = true;
    };
  }, [tree, target, envKey]);
  const builtHtml = target.kind === "html" ? htmlPreview : reactHtml;

  // Live reload: refresh the preview shortly after edits stop.
  useEffect(() => {
    const timer = setTimeout(() => setSrcDoc(builtHtml), 600);
    return () => clearTimeout(timer);
  }, [builtHtml, reloadKey]);

  // Console messages from inside the preview iframe.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { source?: string; level?: string; text?: string };
      if (data?.source === "web-ide-preview" && typeof data.text === "string") {
        onConsoleRef.current(data.level ?? "log", data.text);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const openInNewTab = () => {
    const url = URL.createObjectURL(
      new Blob([builtHtml], { type: "text/html" }),
    );
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const deviceButton = (
    value: Device,
    label: string,
    icon: React.ReactNode,
  ) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={() => setDevice(value)}
      className={`grid size-7 place-items-center rounded transition ${
        device === value
          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : "text-slate-400 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
      }`}
    >
      {icon}
    </button>
  );

  return (
    <section className="flex w-[45%] min-w-72 shrink-0 flex-col border-l border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-[#181818]">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-slate-200 px-3 dark:border-white/10">
        <span className="truncate text-[13px] font-medium text-slate-600 dark:text-slate-300">
          Preview · {target.kind === "react" ? "React · " : ""}
          {target.path}
        </span>
        <div className="ml-auto flex items-center gap-0.5">
          {deviceButton("desktop", "Desktop width", <Monitor size={15} />)}
          {deviceButton("tablet", "Tablet width (768px)", <Tablet size={15} />)}
          {deviceButton(
            "mobile",
            "Mobile width (390px)",
            <Smartphone size={15} />,
          )}
          <button
            type="button"
            title="Reload preview"
            aria-label="Reload preview"
            onClick={() => setReloadKey((k) => k + 1)}
            className="grid size-7 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <RefreshCw size={14} />
          </button>
          <button
            type="button"
            title="Open in new tab"
            aria-label="Open preview in new tab"
            onClick={openInNewTab}
            className="grid size-7 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <ExternalLink size={14} />
          </button>
          <button
            type="button"
            title="Close preview"
            aria-label="Close preview"
            onClick={onClose}
            className="grid size-7 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-auto bg-slate-200/60 p-0 dark:bg-[#111]">
        <iframe
          key={reloadKey}
          title="Web preview"
          srcDoc={srcDoc}
          sandbox="allow-scripts allow-modals allow-forms"
          className="h-full shrink-0 bg-white shadow-lg transition-[width] duration-300"
          style={{ width: DEVICE_WIDTH[device], maxWidth: "100%" }}
        />
      </div>
    </section>
  );
}

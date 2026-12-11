"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { Loader2, PlugZap, RotateCcw } from "lucide-react";
import { flattenTree } from "@/lib/zip";
import type { TreeNode } from "@/lib/workspace";
import "@xterm/xterm/css/xterm.css";

type Status = "idle" | "connecting" | "connected" | "error" | "closed";

interface TerminalViewProps {
  tree: TreeNode[];
  user: { name: string } | null;
  onLoginClick: () => void;
}

export default function TerminalView({ tree, user, onLoginClick }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const treeRef = useRef(tree);
  useEffect(() => {
    treeRef.current = tree;
  }, [tree]);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);

  const connect = useCallback(async () => {
    if (!containerRef.current) return;
    setStatus("connecting");
    setMessage(null);

    const fetchTicket = async () => {
      const res = await fetch("/api/terminal-ticket");
      const data = await res.json();
      return { res, data };
    };

    let ticket: string;
    let terminalUrl: string;
    try {
      let { res, data } = await fetchTicket();
      if (res.status === 503) {
        setStatus("error");
        setMessage(
          "Terminal server এখনো setup করা হয়নি। Server চালিয়ে NEXT_PUBLIC_TERMINAL_URL + TERMINAL_SECRET বসাতে হবে (server/README দেখো)।",
        );
        return;
      }
      if (res.status === 403) {
        setStatus("error");
        setMessage(
          "Terminal এখন শুধু owner-এর account-এর জন্য চালু আছে। বাকি সব feature (editor, run, preview) সবার জন্য খোলা।",
        );
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "ticket failed");
      ticket = data.ticket;
      terminalUrl = data.terminalUrl;

      // Free hosts (Render) sleep after ~15 idle minutes and take
      // about a minute to wake. Ping /health first so the wake-up
      // happens before connecting, then take a FRESH ticket (the
      // first one may expire during the wait).
      setMessage("Terminal server জাগানো হচ্ছে… free host ঘুমিয়ে থাকলে এক minute পর্যন্ত লাগতে পারে।");
      const wakeDeadline = Date.now() + 90_000;
      let awake = false;
      while (Date.now() < wakeDeadline) {
        try {
          await fetch(`${terminalUrl}/health`, { mode: "no-cors" });
          awake = true;
          break;
        } catch {
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
      if (awake) {
        ({ res, data } = await fetchTicket());
        if (res.ok) ticket = data.ticket;
      }
      setMessage(null);
    } catch {
      setStatus("error");
      setMessage("Terminal ticket পাওয়া যায়নি। Login করা আছে কিনা দেখো।");
      return;
    }

    // xterm needs the browser; load it only when connecting.
    const [{ Terminal }, { FitAddon }] = await Promise.all([
      import("@xterm/xterm"),
      import("@xterm/addon-fit"),
    ]);
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      theme: { background: "#181818", foreground: "#e5e7eb" },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    containerRef.current.innerHTML = "";
    term.open(containerRef.current);
    fit.fit();

    const socket = io(terminalUrl, {
      auth: { ticket },
      transports: ["websocket", "polling"],
      reconnection: false,
      timeout: 60_000,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("terminal:start", {
        files: flattenTree(treeRef.current),
        cols: term.cols,
        rows: term.rows,
      });
    });
    socket.on("terminal:ready", () => {
      setStatus("connected");
      term.focus();
    });
    socket.on("terminal:output", (data: string) => term.write(data));
    socket.on("terminal:exit", () => setStatus("closed"));
    socket.on("connect_error", (err) => {
      setStatus("error");
      setMessage(
        err.message === "UNAUTHORIZED"
          ? "Ticket যাচাই হয়নি — client আর server-এর TERMINAL_SECRET এক কিনা দেখো।"
          : `Terminal server-এর সাথে যোগাযোগ হয়নি (${err.message})। Server চলছে কিনা দেখো।`,
      );
    });
    socket.on("disconnect", () => {
      setStatus((prev) => (prev === "connected" ? "closed" : prev));
    });

    term.onData((data) => socket.emit("terminal:input", data));

    // Copy/paste like VS Code terminal: Ctrl+Shift+C / Ctrl+Shift+V,
    // Ctrl+C copies when text is selected (otherwise it interrupts),
    // right-click copies the selection or pastes when nothing is selected.
    const copySelection = () => {
      const text = term.getSelection();
      if (text) void navigator.clipboard?.writeText(text).catch(() => {});
      return Boolean(text);
    };
    const pasteClipboard = () => {
      void navigator.clipboard?.readText()
        .then((text) => { if (text) socket.emit("terminal:input", text); })
        .catch(() => {});
    };
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== "keydown") return true;
      const key = e.key.toLowerCase();
      if (e.ctrlKey && e.shiftKey && key === "c") { copySelection(); return false; }
      if (e.ctrlKey && e.shiftKey && key === "v") { pasteClipboard(); return false; }
      if (e.ctrlKey && !e.shiftKey && key === "c" && term.hasSelection()) {
        copySelection(); term.clearSelection(); return false;
      }
      return true;
    });
    containerRef.current.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (term.hasSelection()) { copySelection(); term.clearSelection(); }
      else pasteClipboard();
    });

    const resizeObserver = new ResizeObserver(() => {
      fit.fit();
      socket.emit("terminal:resize", { cols: term.cols, rows: term.rows });
    });
    resizeObserver.observe(containerRef.current);

    socket.on("disconnect", () => resizeObserver.disconnect());
  }, []);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  if (!user) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-400">
          Terminal ব্যবহার করতে login লাগবে — প্রতিটা user নিজের আলাদা
          sandbox container পায়।
        </p>
        <button
          type="button"
          onClick={onLoginClick}
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-600"
        >
          Login
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-full">
      <div ref={containerRef} className="h-full w-full overflow-hidden px-2 py-1" />
      {status !== "connected" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#181818]/95 px-4 text-center">
          {status === "connecting" ? (
            <p className="flex items-center gap-2 text-sm text-slate-300">
              <Loader2 size={16} className="animate-spin" />{" "}
              {message ?? "Terminal শুরু হচ্ছে…"}
            </p>
          ) : (
            <>
              <p className="max-w-md text-sm leading-relaxed text-slate-300">
                {message ??
                  "আসল Linux terminal — project-এর file গুলো container-এ থাকবে। node, python3, g++ সব চলবে। Session ১০ minute।"}
              </p>
              <button
                type="button"
                onClick={() => void connect()}
                className="flex items-center gap-2 rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-600"
              >
                {status === "idle" ? <PlugZap size={15} /> : <RotateCcw size={15} />}
                {status === "idle" ? "Terminal চালু করো" : "আবার চেষ্টা করো"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

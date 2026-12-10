"use client";

import { useState } from "react";
import { Code2, Loader2, X } from "lucide-react";
import { signIn, signUp } from "@/lib/auth-client";

interface AuthDialogProps {
  dbConfigured: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AuthDialog({
  dbConfigured,
  onClose,
  onSuccess,
}: AuthDialogProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result =
        mode === "register"
          ? await signUp.email({
              name: name.trim(),
              email: email.trim(),
              password,
            })
          : await signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(friendlyError(result.error.message, mode));
        return;
      }
      onSuccess();
    } catch {
      setError("কিছু একটা ভুল হয়েছে। আবার চেষ্টা করো।");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-emerald-500 dark:border-white/15 dark:bg-[#2a2a2a] dark:text-slate-100";

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl dark:bg-[#252526]">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-md bg-emerald-500 text-white">
            <Code2 size={18} />
          </span>
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
            {mode === "login" ? "Login করো" : "Account বানাও"}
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

        {!dbConfigured ? (
          <p className="mt-4 rounded-md bg-amber-500/10 px-3 py-2 text-[13px] leading-relaxed text-amber-700 dark:text-amber-400">
            Database এখনো setup করা হয়নি, তাই login চালু নেই।{" "}
            <code className="font-mono">client/.env.local</code>-এ{" "}
            <code className="font-mono">MONGODB_URI</code> বসিয়ে server restart
            করলেই login চালু হবে। ততক্ষণ guest mode-এ কাজ চলবে, code browser-এ
            save থাকবে।
          </p>
        ) : (
          <>
            <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">
              Login করলে project database-এ save হবে — অন্য device থেকেও পাবে।
            </p>
            <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
              {mode === "register" && (
                <input
                  className={inputClass}
                  placeholder="তোমার নাম"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                />
              )}
              <input
                className={inputClass}
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
              <input
                className={inputClass}
                type="password"
                placeholder="Password (কমপক্ষে ৬ অক্ষর)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
              />
              {error && (
                <p className="rounded-md bg-red-500/10 px-3 py-2 text-[13px] text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="flex items-center justify-center gap-2 rounded-md bg-emerald-500 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-60"
              >
                {loading && <Loader2 size={15} className="animate-spin" />}
                {mode === "login" ? "Login" : "Account বানাও"}
              </button>
            </form>
            <p className="mt-4 text-center text-[13px] text-slate-500 dark:text-slate-400">
              {mode === "login" ? (
                <>
                  Account নেই?{" "}
                  <button
                    type="button"
                    className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                    onClick={() => {
                      setMode("register");
                      setError(null);
                    }}
                  >
                    Register করো
                  </button>
                </>
              ) : (
                <>
                  Account আছে?{" "}
                  <button
                    type="button"
                    className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                    }}
                  >
                    Login করো
                  </button>
                </>
              )}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function friendlyError(
  message: string | undefined,
  mode: "login" | "register",
): string {
  const text = (message ?? "").toLowerCase();
  if (
    text.includes("invalid") &&
    (text.includes("password") || text.includes("credential"))
  ) {
    return "Email বা password ভুল হয়েছে।";
  }
  if (text.includes("already") || text.includes("exist")) {
    return "এই email দিয়ে আগে থেকেই account আছে। Login করো।";
  }
  if (text.includes("password") && text.includes("short")) {
    return "Password কমপক্ষে ৬ অক্ষরের হতে হবে।";
  }
  return mode === "login"
    ? "Login হয়নি। Email/password ঠিক আছে কিনা দেখো।"
    : "Account তৈরি হয়নি। আবার চেষ্টা করো।";
}

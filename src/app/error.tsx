"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#141414] px-4 text-center text-slate-100">
      <p className="text-lg font-semibold">কিছু একটা ভুল হয়েছে</p>
      <p className="max-w-sm text-sm text-slate-400">
        Page-টা load হতে গিয়ে আটকে গেছে। আবার চেষ্টা করো — তোমার save করা
        project ঠিক থাকার কথা।
      </p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-600"
        >
          আবার চেষ্টা করো
        </button>
        <Link
          href="/"
          className="rounded-md border border-white/20 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
        >
          Dashboard
        </Link>
      </div>
    </div>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#141414] px-4 text-center text-slate-100">
      <p className="text-4xl font-bold text-emerald-400">404</p>
      <p className="text-lg font-semibold">এই page-টা পাওয়া যায়নি</p>
      <p className="max-w-sm text-sm text-slate-400">
        Link-টা ভুল হতে পারে, অথবা project-টা private/delete হয়ে গেছে।
      </p>
      <Link
        href="/"
        className="mt-2 rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-600"
      >
        Dashboard-এ যাও
      </Link>
    </div>
  );
}

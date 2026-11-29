import Link from "next/link";

export function RoundStatusBanner() {
  return (
    <div className="border-b border-amber-300/20 bg-[#111827]/90">
      <div className="mx-auto max-w-7xl px-3 py-2 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-amber-400/10 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-xs font-black uppercase tracking-wider text-amber-200">
              🏆 2026 season complete
            </span>
            <span className="text-xs font-semibold text-white sm:text-sm">
              Final results are in · Congratulations Turtles Racing!
            </span>
          </div>
          <Link href="/leaderboard" className="shrink-0 rounded-full bg-track-orange px-3 py-1.5 text-xs font-black text-black">
            Final standings
          </Link>
        </div>
      </div>
    </div>
  );
}

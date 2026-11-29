"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { upcomingEventSlugs } from "@/lib/mock-data";

type ProfileRow = {
  id: string;
  garage_name: string | null;
  display_name: string | null;
};

type EventRow = {
  id: string;
  slug: string;
};

type ScoreRow = {
  user_id: string;
  event_id: string;
  published_score: number | null;
};

type MemberStanding = {
  userId: string;
  garage: string;
  points: number;
  hasTeam: boolean;
  position: number;
  adelaidePoints: number | null;
};

type FinalStandings = {
  members: number;
  champion: MemberStanding | null;
  podium: MemberStanding[];
  personal: MemberStanding | null;
};

function points(value: number) {
  return value.toLocaleString("en-AU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function Season2026Finale() {
  const supabase = createClient();
  const [loggedIn, setLoggedIn] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [standings, setStandings] = useState<FinalStandings | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [userResult, eventResult, profileResult, teamsResult] = await Promise.all([
          supabase.auth.getUser(),
          supabase.from("events").select("id,slug").in("slug", [...upcomingEventSlugs]),
          supabase.from("profiles").select("id,garage_name,display_name"),
          supabase.from("fantasy_teams").select("user_id")
        ]);

        if (eventResult.error) throw eventResult.error;
        if (profileResult.error) throw profileResult.error;
        if (teamsResult.error) throw teamsResult.error;

        const events = (eventResult.data ?? []) as EventRow[];
        const profiles = (profileResult.data ?? []) as ProfileRow[];
        const eventIds = new Set(events.map((event) => event.id));
        const adelaideId = events.find((event) => event.slug === "adelaide")?.id ?? "";
        const usersWithTeams = new Set(
          (teamsResult.data ?? []).map((team: { user_id: string }) => team.user_id)
        );

        // Fetch every page: the seven-round 2026 season exceeds Supabase's
        // standard 1,000-row response limit.
        const scores: ScoreRow[] = [];
        const pageSize = 1000;
        for (let offset = 0; ; offset += pageSize) {
          const { data, error } = await supabase
            .from("fantasy_scores")
            .select("user_id,event_id,published_score")
            .order("id", { ascending: true })
            .range(offset, offset + pageSize - 1);
          if (error) throw error;
          scores.push(...((data ?? []) as ScoreRow[]));
          if ((data?.length ?? 0) < pageSize) break;
        }

        const totals = new Map<string, number>();
        const adelaideScores = new Map<string, number>();
        for (const score of scores) {
          if (!eventIds.has(score.event_id) || score.published_score === null) continue;
          totals.set(score.user_id, (totals.get(score.user_id) ?? 0) + Number(score.published_score));
          if (score.event_id === adelaideId) {
            adelaideScores.set(score.user_id, Number(score.published_score));
          }
        }

        // Match the overall leaderboard's ordering and tie-breakers.
        const ranked = profiles
          .filter((profile) => totals.has(profile.id))
          .map((profile) => ({
            userId: profile.id,
            garage: profile.garage_name || profile.display_name || "Manager",
            points: Math.round((totals.get(profile.id) ?? 0) * 10) / 10,
            hasTeam: usersWithTeams.has(profile.id),
            position: 0,
            adelaidePoints: adelaideScores.get(profile.id) ?? null
          }))
          .sort((a, b) =>
            b.points - a.points ||
            Number(b.hasTeam) - Number(a.hasTeam) ||
            a.garage.localeCompare(b.garage)
          )
          .map((member, index) => ({ ...member, position: index + 1 }));

        const userId = userResult.data.user?.id ?? "";
        if (!active) return;
        setLoggedIn(Boolean(userId));
        setStandings({
          members: ranked.length,
          champion: ranked[0] ?? null,
          podium: ranked.slice(0, 3),
          personal: ranked.find((member) => member.userId === userId) ?? null
        });
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoaded(true);
      }
    }

    load();
    return () => { active = false; };
  }, [supabase]);

  const champion = standings?.champion;
  const personal = standings?.personal;

  return (
    <div className="space-y-5 sm:space-y-7">
      <section className="finals-panel relative overflow-hidden rounded-3xl p-5 sm:p-8 lg:p-12">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="relative z-10 max-w-3xl">
          <div className="pill finals-pill mb-4">2026 · INAUGURAL SEASON COMPLETE</div>
          <h1 className="text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            What a first season.<span className="block finals-accent">Thank you for racing with us.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-track-muted sm:text-lg">
            From our very first round to the Adelaide Grand Final, the support for V8 Race Fantasy
            has been overwhelming. To everyone who signed up, picked a team, joined a league or
            shared the game with a mate — thank you for helping bring our first season to life.
          </p>
          <p className="mt-3 text-sm font-bold text-orange-100 sm:text-base">
            206 inaugural members. Seven rounds. One incredible community.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/leaderboard" className="btn btn-primary">See the 2026 final leaderboard</Link>
            <Link href="/team-history" className="btn">Relive your 2026 season</Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-amber-300/35 bg-gradient-to-br from-amber-400/15 via-[#182032] to-[#0e1523] p-5 sm:p-7">
          <div className="text-xs font-black uppercase tracking-[.20em] text-amber-200">2026 inaugural fantasy champion</div>
          <div className="mt-4 flex items-center gap-4">
            <span aria-hidden="true" className="text-5xl sm:text-6xl">🏆</span>
            <div className="min-w-0">
              <h2 className="break-words text-3xl font-black tracking-tight sm:text-4xl">
                {champion?.garage ?? "Turtles Racing"}
              </h2>
              <p className="mt-1 text-xl font-black text-amber-200">
                {points(champion?.points ?? 2502.6)} points
              </p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-track-muted">
            Congratulations to our first-ever V8 Race Fantasy winner, and to everyone who fought
            for positions right to the chequered flag in Adelaide.
          </p>
          {standings && standings.podium.length > 1 ? (
            <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
              {standings.podium.slice(1).map((member) => (
                <div key={member.userId} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-bold text-white">
                    #{member.position} {member.garage}
                  </span>
                  <span className="shrink-0 font-black text-amber-100">{points(member.points)} pts</span>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="card flex flex-col justify-between gap-5">
          <div>
            <div className="pill">YOUR 2026 SEASON</div>
            {personal ? (
              <>
                <p className="mt-4 text-sm font-bold text-track-muted">{personal.garage}</p>
                <div className="mt-2 flex items-end gap-3">
                  <div className="text-6xl font-black tracking-tight text-white sm:text-7xl">
                    #{personal.position}
                  </div>
                  <div className="pb-2 text-sm font-bold text-track-muted">
                    out of {standings?.members ?? 206} ranked managers
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <p className="text-xs text-track-muted">Final 2026 total</p>
                    <p className="mt-1 text-xl font-black">{points(personal.points)} pts</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <p className="text-xs text-track-muted">Adelaide Grand Final</p>
                    <p className="mt-1 text-xl font-black">
                      {personal.adelaidePoints === null ? "—" : points(personal.adelaidePoints) + " pts"}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-4 text-2xl font-black sm:text-3xl">Where did your garage finish?</h2>
                <p className="mt-3 text-sm leading-relaxed text-track-muted">
                  {!loaded
                    ? "Loading your final season standing..."
                    : !loggedIn
                      ? "Log in to reveal your final rank, overall points and Adelaide Grand Final score."
                      : "Your account does not yet have a 2026 ranking. View the final leaderboard to see the season results."}
                </p>
                {loadError ? (
                  <p className="mt-3 text-xs text-amber-200">Live rankings are temporarily unavailable. You can still view the leaderboard.</p>
                ) : null}
              </>
            )}
          </div>
          <Link href={personal ? "/leaderboard" : "/login?mode=login"} className="btn btn-primary w-full text-center">
            {personal ? "View your final rank on the ladder" : "Log in to see your final rank"}
          </Link>
        </section>
      </div>

      <section className="rounded-3xl border border-white/10 bg-[#111827]/90 p-5 sm:p-8">
        <div className="grid gap-6 md:grid-cols-[1.4fr_.6fr] md:items-center">
          <div>
            <div className="pill mb-3">THE NEXT CHAPTER</div>
            <h2 className="text-3xl font-black sm:text-4xl">2027. Bigger and better.</h2>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-track-muted">
              Our first year was just the beginning. We're already looking ahead to 2027,
              with new features, more ways to get involved and an even better fantasy racing
              experience. We'll share more as the next season approaches.
            </p>
            <p className="mt-4 font-black text-orange-100">
              From the V8 Race Fantasy team and Make Supercars V8 Again: thank you for being part of year one. 🧡
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <Link href="/leaderboard?event=adelaide" className="btn">Adelaide round results</Link>
            <Link href="/leagues" className="btn">View your league</Link>
            <Link href="/community" className="btn">The community</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

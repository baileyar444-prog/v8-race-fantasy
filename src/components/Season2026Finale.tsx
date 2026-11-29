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
  name: string;
  sort_order: number;
  event_multiplier: number;
};

type ScoreRow = {
  user_id: string;
  event_id: string;
  published_score: number | null;
  status: string;
};

type PickScoreRow = {
  event_id: string;
  driver_id: string;
  driver_name: string;
  base_driver_score: number;
  final_driver_score: number;
  captain_multiplier: number;
  is_captain: boolean;
  is_vice_captain: boolean;
};

type Standing = {
  userId: string;
  garage: string;
  sortName: string;
  total: number;
  score: number;
  hasTeam: boolean;
  position: number;
};

type RoundHighlight = {
  event: string;
  eventSlug: string;
  rank: number;
  score: number;
};

type PickHighlight = {
  driver: string;
  event: string;
  eventSlug: string;
  score: number;
  bonus: number;
};

type PersonalStats = {
  bestRank: RoundHighlight | null;
  bestRound: RoundHighlight | null;
  bestCaptain: PickHighlight | null;
  worstPick: PickHighlight | null;
  bestDriver: PickHighlight | null;
  captainBonus: number;
  roundsWithTeam: number;
};

type FinaleData = {
  members: number;
  overallTop10: Standing[];
  adelaideTop10: Standing[];
  overallMine: Standing | null;
  adelaideMine: Standing | null;
  champion: Standing | null;
  personalStats: PersonalStats | null;
  personalStatsUnavailable: boolean;
};

function fmt(value: number) {
  return value.toLocaleString("en-AU", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

function ordinal(position: number) {
  const mod100 = position % 100;
  if (mod100 >= 11 && mod100 <= 13) return position + "th";
  const last = position % 10;
  return position + (last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th");
}

function LeaderboardTop10({
  title,
  eyebrow,
  rows,
  currentUser,
  href,
  description
}: {
  title: string;
  eyebrow: string;
  rows: Standing[];
  currentUser: string;
  href: string;
  description: string;
}) {
  return (
    <section className="card min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-black uppercase tracking-[.16em] text-amber-200">{eyebrow}</div>
          <h2 className="mt-1 text-xl font-black sm:text-2xl">{title}</h2>
          <p className="mt-1 text-xs text-track-muted">{description}</p>
        </div>
        <span aria-hidden="true" className="text-2xl">🏆</span>
      </div>
      <div className="mt-5 space-y-1.5" aria-label={title}>
        <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-2 px-2 text-[10px] font-black uppercase tracking-wider text-track-muted sm:grid-cols-[2.6rem_minmax(0,1fr)_auto]">
          <span>Pos</span><span>Garage</span><span className="text-right">Points</span>
        </div>
        {rows.length ? rows.map((row) => (
          <div
            key={row.userId}
            className={"grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border px-2 py-2.5 text-xs sm:grid-cols-[2.6rem_minmax(0,1fr)_auto] sm:px-3 sm:text-sm " +
              (row.userId === currentUser
                ? "border-track-orange/60 bg-track-orange/15"
                : row.position === 1
                  ? "border-amber-300/30 bg-amber-300/10"
                  : "border-white/5 bg-black/20")}
          >
            <span className={"font-black " + (row.position <= 3 ? "text-amber-200" : "text-white")}>
              #{row.position}
            </span>
            <span className="min-w-0 break-words font-bold">
              {row.garage}
              {row.userId === currentUser ? <span className="ml-1 text-[10px] font-bold text-orange-200">(You)</span> : null}
            </span>
            <span className="whitespace-nowrap text-right font-black tabular-nums">{fmt(row.score)}</span>
          </div>
        )) : (
          <p className="rounded-xl border border-white/10 p-3 text-sm text-track-muted">Loading final standings...</p>
        )}
      </div>
      <Link href={href} className="btn mt-5 w-full text-center text-sm">
        View complete leaderboard
      </Link>
    </section>
  );
}

function StatTile({
  label,
  primary,
  secondary,
  accent
}: {
  label: string;
  primary: string;
  secondary: string;
  accent?: boolean;
}) {
  return (
    <div className={"min-w-0 rounded-2xl border p-4 " +
      (accent ? "border-amber-300/30 bg-amber-400/10" : "border-white/10 bg-black/20")}
    >
      <p className="text-xs font-black uppercase tracking-wider text-track-muted">{label}</p>
      <p className="mt-2 break-words text-xl font-black leading-tight sm:text-2xl">{primary}</p>
      <p className="mt-1.5 text-xs leading-relaxed text-track-muted">{secondary}</p>
    </div>
  );
}

export function Season2026Finale() {
  const supabase = createClient();
  const [userId, setUserId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [data, setData] = useState<FinaleData | null>(null);

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const [authResponse, eventsResponse, profilesResponse, teamsResponse] = await Promise.all([
          supabase.auth.getUser(),
          supabase.from("events").select("id,slug,name,sort_order,event_multiplier").in("slug", [...upcomingEventSlugs]),
          supabase.from("profiles").select("id,garage_name,display_name"),
          supabase.from("fantasy_teams").select("user_id,event_id")
        ]);

        if (eventsResponse.error) throw eventsResponse.error;
        if (profilesResponse.error) throw profilesResponse.error;
        if (teamsResponse.error) throw teamsResponse.error;

        const signedInUser = authResponse.data.user?.id ?? "";
        const events = ((eventsResponse.data ?? []) as EventRow[]).sort((a, b) => a.sort_order - b.sort_order);
        const profiles = (profilesResponse.data ?? []) as ProfileRow[];
        const eventIds = new Set(events.map((event) => event.id));
        const eventById = new Map(events.map((event) => [event.id, event]));
        const adelaideId = events.find((event) => event.slug === "adelaide")?.id ?? "";

        // Track whether each member had a team in the whole season and in each round.
        const seasonTeamOwners = new Set<string>();
        const teamOwnersByEvent = new Map<string, Set<string>>();
        for (const team of (teamsResponse.data ?? []) as Array<{ user_id: string; event_id: string }>) {
          seasonTeamOwners.add(team.user_id);
          if (!teamOwnersByEvent.has(team.event_id)) teamOwnersByEvent.set(team.event_id, new Set());
          teamOwnersByEvent.get(team.event_id)?.add(team.user_id);
        }

        // More than 1,000 records: fetch all pages so that Adelaide and the final
        // overall ranking are never dropped by Supabase's response limit.
        const scores: ScoreRow[] = [];
        const pageSize = 1000;
        for (let offset = 0; ; offset += pageSize) {
          const { data: page, error } = await supabase
            .from("fantasy_scores")
            .select("user_id,event_id,published_score,status")
            .order("id", { ascending: true })
            .range(offset, offset + pageSize - 1);
          if (error) throw error;
          scores.push(...((page ?? []) as ScoreRow[]));
          if ((page?.length ?? 0) < pageSize) break;
        }

        const seasonTotals = new Map<string, number>();
        const roundScoreByKey = new Map<string, number>();
        const personalScoreByRound = new Map<string, ScoreRow>();
        for (const score of scores) {
          if (!eventIds.has(score.event_id) || score.published_score === null) continue;
          const value = Number(score.published_score);
          seasonTotals.set(score.user_id, (seasonTotals.get(score.user_id) ?? 0) + value);
          roundScoreByKey.set(score.user_id + ":" + score.event_id, value);
          if (score.user_id === signedInUser) personalScoreByRound.set(score.event_id, score);
        }

        // Exactly match LeaderboardClient: event score, overall score, having a
        // team in that round, then garage name; overall uses the last two checks.
        function calculateRanks(eventId?: string) {
          const standings = profiles.map((profile) => {
            const total = seasonTotals.get(profile.id) ?? 0;
            const hasTeam = eventId
              ? Boolean(teamOwnersByEvent.get(eventId)?.has(profile.id))
              : seasonTeamOwners.has(profile.id);
            return {
              userId: profile.id,
              garage: profile.garage_name || profile.display_name || "Unnamed Garage",
              sortName: profile.garage_name ?? "",
              total,
              score: eventId ? roundScoreByKey.get(profile.id + ":" + eventId) ?? 0 : total,
              hasTeam,
              position: 0
            };
          });

          standings.sort((a, b) =>
            b.score - a.score ||
            (eventId ? b.total - a.total : 0) ||
            Number(b.hasTeam) - Number(a.hasTeam) ||
            a.sortName.localeCompare(b.sortName)
          );
          return standings.map((member, index) => ({ ...member, position: index + 1 }));
        }

        const overall = calculateRanks();
        const adelaide = adelaideId ? calculateRanks(adelaideId) : [];
        const mine = overall.find((member) => member.userId === signedInUser) ?? null;
        const myAdelaide = adelaide.find((member) => member.userId === signedInUser) ?? null;

        let personalStats: PersonalStats | null = null;
        let personalStatsUnavailable = false;

        if (signedInUser) {
          const rounds: RoundHighlight[] = [];
          for (const event of events) {
            const mineThisRound = personalScoreByRound.get(event.id);
            // A baseline is an automatic missed-round score, not a pick or a played round.
            if (!mineThisRound || mineThisRound.status === "baseline") continue;
            const myRow = calculateRanks(event.id).find((member) => member.userId === signedInUser);
            if (!myRow) continue;
            rounds.push({
              event: event.name,
              eventSlug: event.slug,
              rank: myRow.position,
              score: Number(mineThisRound.published_score ?? 0)
            });
          }

          const bestRank = [...rounds].sort((a, b) => a.rank - b.rank || b.score - a.score)[0] ?? null;
          const bestRound = [...rounds].sort((a, b) => b.score - a.score || a.rank - b.rank)[0] ?? null;

          // Pick scores have a private SELECT policy: load only the signed-in member's picks.
          // A round's base score is comparable between regular and double-points events.
          let bestCaptain: PickHighlight | null = null;
          let worstPick: PickHighlight | null = null;
          let bestDriver: PickHighlight | null = null;
          let captainBonus = 0;

          const pickResponse = await supabase
            .from("fantasy_pick_scores")
            .select("event_id,driver_id,driver_name,base_driver_score,final_driver_score,captain_multiplier,is_captain,is_vice_captain")
            .eq("user_id", signedInUser);

          if (pickResponse.error) {
            personalStatsUnavailable = true;
          } else {
            const picks = (pickResponse.data ?? []) as PickScoreRow[];
            for (const pick of picks) {
              const event = eventById.get(pick.event_id);
              if (!event) continue;
              const base = Number(pick.base_driver_score);
              const eventMultiplier = Number(event.event_multiplier ?? 1);
              const captainBoost = pick.is_captain
                ? Number(pick.final_driver_score) - base * eventMultiplier
                : 0;
              const highlight = {
                driver: pick.driver_name,
                event: event.name,
                eventSlug: event.slug,
                score: base,
                bonus: Math.round(captainBoost * 10) / 10
              };

              if (!worstPick || highlight.score < worstPick.score) worstPick = highlight;
              if (!bestDriver || highlight.score > bestDriver.score) bestDriver = highlight;
              if (pick.is_captain) {
                captainBonus += captainBoost;
                if (!bestCaptain || highlight.bonus > bestCaptain.bonus) bestCaptain = highlight;
              }
            }
          }

          personalStats = {
            bestRank,
            bestRound,
            bestCaptain,
            worstPick,
            bestDriver,
            captainBonus: Math.round(captainBonus * 10) / 10,
            roundsWithTeam: rounds.length
          };
        }

        if (!alive) return;
        setUserId(signedInUser);
        setData({
          members: profiles.length,
          overallTop10: overall.slice(0, 10),
          adelaideTop10: adelaide.slice(0, 10),
          overallMine: mine,
          adelaideMine: myAdelaide,
          champion: overall[0] ?? null,
          personalStats,
          personalStatsUnavailable
        });
      } catch {
        if (alive) setLoadError(true);
      } finally {
        if (alive) setLoaded(true);
      }
    }

    load();
    return () => { alive = false; };
  }, [supabase]);

  const personal = data?.overallMine;
  const personalAdelaide = data?.adelaideMine;
  const stats = data?.personalStats;

  return (
    <div className="space-y-5 sm:space-y-7">
      <section className="finals-panel relative overflow-hidden rounded-3xl p-4 sm:p-7 lg:p-9">
        <div className="absolute -right-20 -top-28 h-64 w-64 rounded-full bg-amber-300/10 blur-3xl" />
        <div className="relative z-10">
          <div className="pill finals-pill mb-3">🏁 2026 SEASON · YOUR FINAL RESULTS</div>
          {personal ? (
            <>
              <p className="text-sm font-bold text-amber-100">{personal.garage}</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-[1.2fr_1fr]">
                <div className="rounded-2xl border border-amber-300/25 bg-black/25 p-4 sm:p-5">
                  <p className="text-xs font-black uppercase tracking-[.15em] text-track-muted">Your final overall rank</p>
                  <div className="mt-1 flex flex-wrap items-end gap-2">
                    <span className="text-6xl font-black tracking-tighter text-white sm:text-7xl lg:text-8xl">#{personal.position}</span>
                    <span className="pb-2 text-sm font-bold text-track-muted">of {data?.members ?? 206} members</span>
                  </div>
                  <p className="mt-2 text-xl font-black text-amber-200">{fmt(personal.total)} season points</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4 sm:p-5">
                  <p className="text-xs font-black uppercase tracking-[.15em] text-track-muted">Your Adelaide Grand Final rank</p>
                  <div className="mt-1 flex flex-wrap items-end gap-2">
                    <span className="text-5xl font-black tracking-tight text-white sm:text-6xl">
                      {personalAdelaide ? "#" + personalAdelaide.position : "—"}
                    </span>
                    <span className="pb-1 text-xs font-bold text-track-muted">of {data?.members ?? 206}</span>
                  </div>
                  <p className="mt-3 text-lg font-black text-amber-200">
                    {personalAdelaide ? fmt(personalAdelaide.score) + " Adelaide points" : "Awaiting Adelaide result"}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm text-amber-100">
                Thanks for making year one something special. Every point counted, right through to Adelaide.
              </p>
            </>
          ) : (
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <h1 className="text-3xl font-black sm:text-5xl">Where did you finish in 2026?</h1>
                <p className="mt-3 text-sm text-track-muted sm:text-base">
                  {!loaded
                    ? "Loading the final standings..."
                    : loadError
                      ? "Season results couldn't load right now. Please try the leaderboard."
                      : userId
                        ? "Your final results could not be found."
                        : "Log in to reveal your final overall placing and Adelaide Grand Final rank."}
                </p>
              </div>
              <Link href={userId ? "/leaderboard" : "/login?mode=login"} className="btn btn-primary">
                {userId ? "View final leaderboard" : "Log in for your final rank"}
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#111827]/90 p-5 sm:p-8">
        <div className="pill finals-pill mb-3">2026 · OUR FIRST SEASON</div>
        <h2 className="text-3xl font-black leading-tight sm:text-4xl">
          What a first year. <span className="finals-accent">Thank you for racing with us.</span>
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-track-muted sm:text-base">
          The support for the inaugural V8 Race Fantasy season has been overwhelming.
          To everyone who signed up, joined a league, shared the game or picked a team —
          thank you for being part of this from the very beginning. Our first season has
          been possible because of you.
        </p>
        <p className="mt-3 text-sm font-black text-orange-100">
          {data?.members ?? 206} members · 7 rounds · One brilliant first season.
        </p>
      </section>

      <section className="rounded-3xl border border-amber-300/35 bg-gradient-to-br from-amber-400/15 via-[#182032] to-[#0e1523] p-5 sm:p-7">
        <div className="text-xs font-black uppercase tracking-[.20em] text-amber-200">🏆 2026 INAUGURAL FANTASY CHAMPION</div>
        <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
          <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
            {data?.champion?.garage ?? "Turtles Racing"}
          </h2>
          <span className="text-xl font-black text-amber-200">
            {fmt(data?.champion?.total ?? 2502.6)} points
          </span>
        </div>
        <p className="mt-3 text-sm text-track-muted">
          Congratulations to our first-ever champion, and to every garage that battled for points throughout 2026.
        </p>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <LeaderboardTop10
          eyebrow="2026 championship"
          title="Overall top 10"
          description="Final combined points across all seven rounds."
          rows={data?.overallTop10 ?? []}
          currentUser={userId}
          href="/leaderboard"
        />
        <LeaderboardTop10
          eyebrow="Adelaide Grand Final"
          title="Adelaide top 10"
          description="Grand Final points with the 2× event multiplier."
          rows={data?.adelaideTop10 ?? []}
          currentUser={userId}
          href="/leaderboard?event=adelaide"
        />
      </div>

      <section className="card">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="pill finals-pill mb-3">YOUR 2026 SEASON RECAP</div>
            <h2 className="text-2xl font-black sm:text-3xl">Your season in numbers</h2>
            <p className="mt-2 text-sm text-track-muted">
              Personal highlights calculated from your published round results and saved driver picks.
            </p>
          </div>
          <Link href="/team-history" className="btn text-sm">View team history</Link>
        </div>
        {personal && stats ? (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <StatTile
                accent
                label="Best round rank"
                primary={stats.bestRank ? ordinal(stats.bestRank.rank) + " place" : "—"}
                secondary={stats.bestRank ? stats.bestRank.event + " · " + fmt(stats.bestRank.score) + " pts" : "No complete team scores recorded"}
              />
              <StatTile
                label="Highest-scoring round"
                primary={stats.bestRound ? fmt(stats.bestRound.score) + " pts" : "—"}
                secondary={stats.bestRound ? stats.bestRound.event + " · round rank #" + stats.bestRound.rank : "No team-based round recorded"}
              />
              <StatTile
                accent
                label="Best captaincy"
                primary={stats.bestCaptain ? stats.bestCaptain.driver : "—"}
                secondary={stats.bestCaptain ? stats.bestCaptain.event + " · +" + fmt(stats.bestCaptain.bonus) + " bonus pts" : "No captain picks recorded"}
              />
              <StatTile
                label="Worst pick"
                primary={stats.worstPick ? stats.worstPick.driver : "—"}
                secondary={stats.worstPick ? stats.worstPick.event + " · " + fmt(stats.worstPick.score) + " base fantasy pts" : "No driver picks recorded"}
              />
              <StatTile
                label="Best individual driver pick"
                primary={stats.bestDriver ? stats.bestDriver.driver : "—"}
                secondary={stats.bestDriver ? stats.bestDriver.event + " · " + fmt(stats.bestDriver.score) + " base fantasy pts" : "No driver picks recorded"}
              />
              <StatTile
                label="Your season participation"
                primary={stats.roundsWithTeam + " / 7 rounds"}
                secondary={fmt(stats.captainBonus) + " total captain bonus pts · includes valid carried-forward teams"}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-track-muted">
              Best round rank excludes automatic missed-round baselines. Worst and best picks use
              normalised driver scores before the event multiplier, so regular rounds and Adelaide
              can be compared fairly. Best captaincy measures the extra points your captain earned
              above their normal score, including any round multiplier.
            </p>
            {data?.personalStatsUnavailable ? (
              <p className="mt-3 text-sm text-amber-200">Individual pick history is temporarily unavailable. Round ranks and totals are still shown.</p>
            ) : null}
          </>
        ) : (
          <p className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4 text-sm text-track-muted">
            {!loaded ? "Loading your season recap..." : !userId ? "Log in to see your best round, captaincy picks and season statistics." : "Season statistics are not available for this account yet."}
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#111827]/90 p-5 sm:p-8">
        <div className="pill mb-3">THE NEXT CHAPTER</div>
        <h2 className="text-3xl font-black sm:text-4xl">2027. Bigger and better.</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-track-muted sm:text-base">
          Year one was just the beginning. We're looking ahead to 2027 with new features,
          more ways to get involved and an even better fantasy racing experience.
          Thanks for the overwhelming support — we can't wait to go racing with you again.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/leaderboard" className="btn btn-primary">Explore all 2026 results</Link>
          <Link href="/leagues" className="btn">Your leagues</Link>
        </div>
      </section>
    </div>
  );
}

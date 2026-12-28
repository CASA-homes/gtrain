// Server-side season: this league's draw, results, ladder and finals. The maths is in lib/season.ts.
import { cache } from 'react';
import { createClient, currentLeagueId } from '@/lib/supabase/server';
import { getLeague } from '@/lib/data';
import { getLeagueRules } from '@/lib/league-rules-server';
import { isLegacyLeague } from '@/lib/league-scope';
import { COMP_SEASON } from '@/lib/comps';
import { currentRound, firstBounce, gamesIn } from '@/lib/afl-fixture';
import { GTRAIN_FORMAT, buildLadder, defaultFormat, finals, homeAndAwayRounds, makeDraw, scoreLineup, type FinalMatch, type LadderRow, type Match, type Result, type SeasonFormat, type Stage } from '@/lib/season';
import { autoFill, rulesFor, type LineupShape, type MdLineup } from '@/lib/matchday';
import { toMd } from '@/lib/matchday-data';
import RESULTS from '@/lib/results-2026.json';

export interface Season { format: SeasonFormat; seed: number; draw: Match[]; results: Result[]; ladder: LadderRow[]; finals: FinalMatch[] }

export const getSeason = cache(async (): Promise<Season> => {
  const [league, rules, legacy, id, supabase] = await Promise.all([getLeague(), getLeagueRules(), isLegacyLeague(), currentLeagueId(), createClient()]);
  const clubs = league.teams.filter((t) => !(t as { is_guest?: boolean }).is_guest).map((t) => t.id);
  const { seed: s, ...set } = rules.season;
  const format: SeasonFormat = { ...(legacy ? GTRAIN_FORMAT : defaultFormat(clubs.length)), ...set };
  if (format.finals > clubs.length) format.finals = defaultFormat(clubs.length).finals;
  const seed = s ?? id * 1009 + COMP_SEASON;
  const { data } = await supabase.from('match_results').select('round, home_team, away_team, home_score, away_score, stage').eq('season', COMP_SEASON);
  const results: Result[] = (data ?? []).map((r) => ({ round: r.round, home: r.home_team, away: r.away_team, hs: r.home_score, as: r.away_score, stage: r.stage as Stage }));
  const draw = makeDraw(clubs, homeAndAwayRounds(format), seed);
  const ladder = buildLadder(clubs, results, format.tiebreak);
  return { format, seed, draw, results, ladder, finals: finals(ladder, format, results) };
});

/** Every head-to-head in a round: the draw, or that week's finals once both clubs are known. */
export function matchesIn(s: Season, round: number): Match[] {
  const h = s.draw.filter((m) => m.round === round && m.away != null);
  if (h.length || round <= homeAndAwayRounds(s.format)) return h;
  return s.finals.filter((m) => m.round === round && m.home != null && m.away != null).map((m) => ({ round, home: m.home!, away: m.away, stage: m.stage }));
}
export async function currentPairs(): Promise<{ round: number; pairs: [number, number][] }> {
  const round = currentRound(), s = await getSeason();
  return { round, pairs: matchesIn(s, round).map((m) => [m.home, m.away!]) };
}

const feedId = (dfs: string | null | undefined) => { const m = dfs?.match(/(\d+)$/); return m ? m[1] : null; };

/**
 * Commish locks a round: score both clubs in every match and save the results. A club that didn't set a team keeps its last
 * one, or gets its best side if it never set one. Emergencies come on for anyone without a score; the feed has no game time,
 * so the under-25% rule is a score fix by the commish.
 */
export async function saveRoundResults(round: number, snapshot: Record<string, number>): Promise<{ error: string | null; count: number }> {
  const [league, season, rules, supabase] = await Promise.all([getLeague(), getSeason(), getLeagueRules(), createClient()]);
  const matches = matchesIn(season, round);
  if (!matches.length) return { error: null, count: 0 };
  const [lq, kq] = await Promise.all([
    supabase.from('game_lineups').select('round, team_id, lineup').eq('season', COMP_SEASON).eq('comp', 'gtrain').lte('round', round).order('round', { ascending: false }),
    supabase.from('kc_settings').select('lineup').maybeSingle(),
  ]);
  if (lq.error) return { error: lq.error.message, count: 0 };
  const md = rulesFor('gtrain', (kq.data as { lineup?: LineupShape } | null)?.lineup ?? null, { team: rules.team, scoring: rules.scoring });
  const dfs = new Map([...league.players, ...league.freeAgents].map((p) => [p.id, feedId(p.dfs_id)]));
  const of = (id: number) => { const f = dfs.get(id); return f && snapshot[f] != null ? { score: snapshot[f] } : null; };
  const total = (team: number) => {
    const own = (lq.data ?? []).find((r) => r.team_id === team)?.lineup as MdLineup | undefined;
    const l = own ?? autoFill(md, league.players.filter((p) => p.team_id === team && !p.list_status).map((p) => toMd(p)));
    return scoreLineup(l, md.slots, rules.scoring, of).total;
  };
  const rows = matches.map((m) => ({ season: COMP_SEASON, round, home_team: m.home, away_team: m.away!, home_score: total(m.home), away_score: total(m.away!), stage: m.stage, updated_at: new Date().toISOString() }));
  const del = await supabase.from('match_results').delete().eq('season', COMP_SEASON).eq('round', round);
  if (del.error) return { error: del.error.message, count: 0 };
  const { error } = await supabase.from('match_results').insert(rows);
  return { error: error?.message ?? null, count: error ? 0 : rows.length };
}
/** Unlocking a round takes its results off the ladder until it's locked again. */
export async function clearRoundResults(round: number) {
  await (await createClient()).from('match_results').delete().eq('season', COMP_SEASON).eq('round', round);
}

/* ---------------- what the League homepage draws ---------------- */

export interface ViewMatch { home: number | null; away: number | null; hs: number | null; as: number | null; label?: [string, string] }
export interface ViewRound { n: number; title: string; when: string | null; matches: ViewMatch[]; bye: number[]; aflByes?: number }
export interface ViewSeason {
  year: number; note: string; cut: number; played: boolean; open: number;
  ladder: { team: number; w: number; l: number; d: number; pf: number; pa: number; pts: number; form: ('W' | 'L' | 'D')[] }[];
  rounds: ViewRound[]; finals: { title: string; matches: ViewMatch[] }[];
}
const NUM = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const TITLE: Record<Stage, string> = { home_away: '', elimination: 'Elimination finals', quarter: 'Quarter-finals', semi: 'Semi-finals', grand_final: 'Grand final' };
const day = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString('en-AU', { ...o, timeZone: 'Australia/Melbourne' });
function when(round: number) {
  const g = gamesIn(round).map((x) => x.start).sort((a, b) => Date.parse(a) - Date.parse(b));
  if (!gamesIn(round)[0]?.timeSet) return `Week of ${day(g[0], { day: 'numeric', month: 'short' })}`;
  const a = g[0], b = g[g.length - 1], same = day(a, { month: 'short' }) === day(b, { month: 'short' });
  return `${day(a, same ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} to ${day(b, { day: 'numeric', month: 'short' })}`;
}
function view(year: number, clubs: number[], format: SeasonFormat, draw: Match[], results: Result[], open: number, dates: boolean): ViewSeason {
  const ladder = buildLadder(clubs, results, format.tiebreak), HA = homeAndAwayRounds(format);
  const res = (r: number, a: number | null, b: number | null) => results.find((x) => x.round === r && ((x.home === a && x.away === b) || (x.home === b && x.away === a)));
  const vm = (r: number, home: number | null, away: number | null, label?: [string, string]): ViewMatch => { const g = res(r, home, away); return { home, away, hs: g ? (g.home === home ? g.hs : g.as) : null, as: g ? (g.home === home ? g.as : g.hs) : null, label }; };
  const fin = finals(ladder, format, results), played = results.length > 0;
  const rounds: ViewRound[] = Array.from({ length: HA }, (_, i) => i + 1).map((n) => ({
    n, title: `Round ${n}`, when: dates ? when(n) : null,
    matches: draw.filter((m) => m.round === n && m.away != null).map((m) => vm(n, m.home, m.away)), bye: draw.filter((m) => m.round === n && m.away == null).map((m) => m.home),
  }));
  const weeks = [...new Set(fin.map((f) => f.round))].map((r) => { const ms = fin.filter((f) => f.round === r); return { r, title: TITLE[ms[0].stage], ms }; });
  // Before the last home-and-away round is done, finals show their slots (1st v 4th), not the clubs sitting there today.
  const set = results.filter((r) => (r.stage ?? 'home_away') === 'home_away').some((r) => r.round === HA);
  const blank = <T extends ViewMatch>(m: T): ViewMatch => (set ? m : { ...m, home: null, away: null });
  for (const w of weeks) rounds.push({ n: w.r, title: w.title, when: dates ? when(w.r) : null, matches: w.ms.map((m) => blank(vm(w.r, m.home, m.away, m.label))), bye: [] });
  return {
    year, cut: format.finals, played, open: Math.min(Math.max(1, open), rounds.length), note: format.finals ? `Top ${NUM[format.finals]} play finals` : 'First past the post',
    ladder: ladder.map((x) => ({ ...x, form: results.filter((g) => (g.stage ?? 'home_away') === 'home_away' && (g.home === x.team || g.away === x.team)).sort((a, b) => a.round - b.round).slice(-5)
      .map((g) => { const d = g.home === x.team ? g.hs - g.as : g.as - g.hs; return d > 0 ? 'W' : d < 0 ? 'L' : 'D'; }) })),
    rounds, finals: set ? weeks.map((w) => ({ title: w.title, matches: w.ms.map((m) => vm(w.r, m.home, m.away, m.label)) })) : [],
  };
}

const norm = (s: string) => s.toLowerCase().replace(/[’'`]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
/** This season first, then G-Train's 2026 (every result) or any earlier ladder the league has on record. */
export async function seasonViews(): Promise<ViewSeason[]> {
  const [league, s, legacy] = await Promise.all([getLeague(), getSeason(), isLegacyLeague()]);
  const real = league.teams.filter((t) => !(t as { is_guest?: boolean }).is_guest), clubs = real.map((t) => t.id);
  const out = [view(COMP_SEASON, clubs, s.format, s.draw, s.results, currentRound(), true)];
  if (legacy) {
    const T = (RESULTS as unknown as { teams: Record<string, [string, string, string, number, number][]> }).teams;
    const id = (n: string) => real.find((t) => norm(t.name) === norm(n))?.id, stage: Record<string, Stage> = { F1: 'elimination', F2: 'semi', F3: 'grand_final' };
    const seen = new Set<string>(), res: Result[] = [];
    for (const [t, rows] of Object.entries(T)) for (const [r, o, , f, a] of rows) {
      const h = id(t), w = id(o), k = [r, ...[t, o].map(norm).sort()].join('|');
      if (h == null || w == null || seen.has(k)) continue; seen.add(k);
      res.push({ round: r[0] === 'F' ? 21 + Number(r[1]) : Number(r), home: h, away: w, hs: f, as: a, stage: stage[r] ?? 'home_away' });
    }
    if (res.length) out.push(view(2026, clubs, GTRAIN_FORMAT, res.filter((r) => r.stage === 'home_away').map((r) => ({ round: r.round, home: r.home, away: r.away, stage: 'home_away' as const })), res, 21, false));
  } else for (const year of [...new Set(league.ladder.map((l) => l.season))].filter((y) => y < COMP_SEASON).sort((a, b) => b - a)) {
    const rows = league.ladder.filter((l) => l.season === year).sort((a, b) => b.points - a.points || b.pts_for - a.pts_for), gf = league.seasons.find((x) => x.year === year);
    out.push({ year, cut: 0, played: true, open: 1, note: 'Home and away', rounds: [], ladder: rows.map((l) => ({ team: l.team_id, w: l.wins, l: l.losses, d: l.draws, pf: l.pts_for, pa: l.pts_against, pts: l.points, form: [] })),
      finals: gf?.premier_id && gf.runner_up_id && gf.gf_winner_score ? [{ title: 'Grand final', matches: [{ home: gf.premier_id, away: gf.runner_up_id, hs: gf.gf_winner_score, as: gf.gf_loser_score ?? null }] }] : [] });
  }
  return out;
}
export const seasonStarted = (now = Date.now()) => now >= Date.parse(firstBounce(1) ?? '9999-01-01');

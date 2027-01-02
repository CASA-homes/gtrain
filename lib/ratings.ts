import { bounceBack } from '@/lib/injury';
import JUNIOR_FP from '@/lib/junior-fp.json';
import { DRAFT_2026, type Draftee, type DraftRole } from '@/lib/draft-2026';
// League maths: colour bands, Best 22, 1–20 ratings, value scores and team status.
// Every number on the site comes from these functions so the rules live in one place.

export type Line = 'DEF' | 'MID' | 'RUC' | 'FWD';
export const LINES: Line[] = ['DEF', 'MID', 'RUC', 'FWD'];

export interface PlayerRow {
  id: number;
  name: string;
  positions: Line[];
  afl_club: string | null;
  team_id: number;
  is_keeper: boolean;
  is_rookie_keeper: boolean;
  games: number | null;
  average: number | null;
  last5: (number | null)[];
  status: string | null;
  birth_date: string | null;
  draft_pick: number | null;
  /** Starting market value ($k) from a league draft or rookie contract (his pick's full price), when he has one. */
  start_k?: number | null;
  draft_year: number | null;
  full_name: string | null;
  dfs_id: string | null;
  height_cm: number | null;
  debut_year: number | null;
  career_games: number | null;
  box: Box | null;
  hist: Hist[] | null;
  games_log?: GameLog[] | null;   // every 2026 game from DFS: [round, fantasy points, TOG %, kick-ins]
  photo_path: string | null;
  /** AFL shirt number (players.jumper), when known */
  jumper?: number | null;
  list_status: string | null;   // Retired / Delisted / long-term injury: out of 2027 projections
  lineup: Slot | null;
  lineup_pos?: number | null;   // spot within the line (0 = top), when the coach has ordered it
}

/** One 2026 game from DFS: [round, AFL Fantasy points, time on ground %, kick-ins]. */
export type GameLog = [number | null, number | null, number | null, number | null];

/** [season, games, AFL Fantasy average] for every AFL season, from DFS. */
export type Hist = [number, number, number];

export type Slot = Line | 'BENCH';

/** 2026 per-game averages from DFS Australia. */
export interface Box {
  gm?: number; k?: number; h?: number; m?: number; t?: number; ho?: number; ff?: number; fa?: number;
  g?: number; b?: number; tog?: number; cba?: number; de?: number; ki?: number; rc?: number; mx?: number; ppm?: number;
  cp?: number; up?: number; cl?: number; mg?: number; i5?: number; r5?: number; it?: number; cm?: number; mi5?: number; rp?: number;
  /** Kicks that hit the target, % (from player-extra.json) */ ke?: number;
}

// ---------------------------------------------------------------- colours
export const C = {
  ink: '#151a16', muted: '#6b726c', line: '#e4e7e1',
  green5: '#1f6b3a', green4: '#4f9a5f', green3: '#9ccb84', green2: '#d6e49a', yellow: '#f1e8a8',
  redBg: '#f3c2b9', redFg: '#7a1d12', empty: '#eceee9',
  DEF: '#3f7fb5', MID: '#c48a1f', RUC: '#7a5fc0', FWD: '#d0583f',
};

/** Average chip: dark green 100+, lighter green, light yellow under 70. */
export function avgColour(a: number | null): [string, string] {
  if (a == null) return [C.empty, C.muted];
  if (a >= 100) return [C.green5, '#fff'];
  if (a >= 90) return [C.green4, '#fff'];
  if (a >= 80) return [C.green3, C.ink];
  if (a >= 70) return [C.green2, C.ink];
  return [C.yellow, C.ink];
}

/** Single score: dark green 120+, green 100+, light green 70+, yellow 50s–60s, red under 50. */
export function scoreColour(s: number | null): [string, string] {
  if (s == null) return [C.empty, C.muted];
  if (s >= 120) return [C.green5, '#fff'];
  if (s >= 100) return [C.green4, '#fff'];
  if (s >= 70) return [C.green3, C.ink];
  if (s >= 50) return [C.yellow, C.ink];
  return [C.redBg, C.redFg];
}

/** 1–20 attribute bar: dark green strong → light yellow weak. */
export function scale20(v: number): string {
  if (v >= 17) return C.green5;
  if (v >= 13) return C.green4;
  if (v >= 9) return C.green3;
  if (v >= 5) return C.green2;
  return C.yellow;
}

// ---------------------------------------------------------------- per-player
export const played = (xs: (number | null)[]) => xs.filter((x): x is number => x != null);

export function age(birth: string | null, at = new Date()): number | null {
  if (!birth) return null;
  const b = new Date(birth);
  let a = at.getFullYear() - b.getFullYear();
  if (at < new Date(at.getFullYear(), b.getMonth(), b.getDate())) a--;
  return a;
}

/**
 * The 2026 season from every game DFS has. Partial games (under 50% time on ground: injured, subbed, the
 * medical sub) don't count towards floor, ceiling or consistency, but they do count against durability.
 * Falls back to the last five Keeper scores when there's no game log.
 */
export interface SeasonStats { games: number; full: number[]; mean: number; floor: number; ceiling: number; cv: number | null; tons: number; partial: number; recent: number[] }
export function seasonStats(p: Pick<PlayerRow, 'last5' | 'games_log' | 'games'>): SeasonStats {
  const log = (p.games_log ?? []).filter((g) => g[1] != null);
  const all = log.length ? log.map((g) => g[1]!) : played(p.last5);
  const full = log.length ? log.filter((g) => g[2] == null || g[2] >= 50).map((g) => g[1]!) : all;
  const mean = full.length ? full.reduce((a, b) => a + b, 0) / full.length : 0;
  const sorted = [...full].sort((a, b) => a - b);
  const q = Math.max(1, Math.round(sorted.length / 4));
  const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const sd = full.length >= 2 ? Math.sqrt(full.reduce((a, b) => a + (b - mean) ** 2, 0) / (full.length - 1)) : 0;
  return {
    games: log.length || (p.games ?? 0),
    full, mean,
    floor: avgOf(sorted.slice(0, q)),          // his typical bad week: average of his worst quarter of games
    ceiling: avgOf(sorted.slice(-q)),          // his typical big week: average of his best quarter
    cv: full.length >= 5 && mean ? sd / mean : null,   // how far scores swing from his average (lower = steadier)
    tons: full.filter((x) => x >= 120).length,
    partial: log.filter((g) => g[2] != null && g[2] < 50).length,
    recent: (log.length ? full : all).slice(-6),
  };
}

export type Form = 'up' | 'flat' | 'down' | null;
/** Form: his last six full games against his season average, ±6% either way. */
export function form(p: Pick<PlayerRow, 'last5' | 'average' | 'games_log' | 'games'>): Form {
  const st = seasonStats(p);
  const base = st.mean || p.average || 0;
  if (st.recent.length < 2 || !base) return null;
  const m = st.recent.reduce((a, b) => a + b, 0) / st.recent.length;
  const d = (m - base) / base;
  return d > 0.06 ? 'up' : d < -0.06 ? 'down' : 'flat';
}

export function primaryLine(p: Pick<PlayerRow, 'positions'>): Line {
  for (const l of ['RUC', 'DEF', 'FWD', 'MID'] as Line[]) if (p.positions.includes(l) && p.positions.length === 1) return l;
  return p.positions.includes('MID') ? 'MID' : (p.positions[0] ?? 'MID');
}

/** Rank-percentile of x within a sorted ascending array, 0–100. */
function pct(sorted: number[], x: number) {
  if (!sorted.length) return 50;
  let below = 0;
  for (const v of sorted) if (v < x) below++;
  return (below / sorted.length) * 100;
}
/**
 * Durability bar (1–20): availability over the last three seasons, not just this one, weighted 60/30/10 to
 * 2026/2025/2024, skipping his debut season. 2026 counts partial games (subbed or hurt) as half. Seasons before his debut are skipped.
 * The scale is steep on purpose: playing every game is 20, missing a fifth of the footy is about 13, missing
 * a third is about 8, so one big injury year shows clearly.
 */
export function durabilityScore(p: Pick<PlayerRow, 'hist' | 'debut_year'>, dur26: number): number {
  const w: [number, number][] = [[2026, 0.6], [2025, 0.3], [2024, 0.1]];
  let num = 0, den = 0;
  for (const [y, wt] of w) {
    if (y < 2026 && p.debut_year && y <= p.debut_year) continue;   // debut year is about selection, not injury
    const g = y === 2026 ? dur26 * 23 : (p.hist ?? []).find((h) => h[0] === y)?.[1] ?? 0;
    num += wt * Math.min(1, g / 23); den += wt;
  }
  const avail = den ? num / den : dur26;
  return Math.max(1, Math.min(20, Math.round(20 * Math.pow(Math.max(0, (avail - 0.35) / 0.65), 1.4))));
}

const to20 = (p: number) => Math.max(1, Math.min(20, Math.round(p / 5)));

export interface Ratings {
  average: number; ceiling: number; floor: number; consistency: number; durability: number; form: number;
  value: number;          // 0–100
  valueStars: number;     // 0–5 in halves
  potential: number | null;  // 0–5 stars, null until age/draft data arrives
  line: Line;             // the position he's valued at: whichever eligible line he ranks highest in
  lineRank: number;       // his rank by average among everyone eligible for that line
  lineEdge: number;       // points above a typical starter on that line
  statusRisk: boolean;    // dual-position player whose role suggests he'll lose the scarcer position
  lineBonus: number;      // points added to put him on the midfield scale (scarce lines score lower)
}

/** Starters league-wide per line (10 teams). The average of these is the "typical starter" benchmark. */
const STARTERS: Record<Line, number> = { DEF: 50, MID: 70, RUC: 10, FWD: 50 };
/** When a player ranks equally on two lines, value him at the scarcer one. */
const SCARCITY_ORDER: Line[] = ['FWD', 'RUC', 'DEF', 'MID'];

/**
 * Ratings are graded against everyone eligible for the same line. A dual-position player is valued at whichever
 * of his lines he ranks highest in, because that's where a coach will play him: a 92-average MID/FWD is ordinary
 * as a midfielder but elite as a forward, and his value reflects the forward ranking.
 */
/**
 * Ratings for every rostered player, measured against the rostered pool. `extra` players (free agents) are rated
 * against that same pool without joining it, so adding them never moves a rostered player's numbers.
 */
export function buildRatings(rows: PlayerRow[], extra: PlayerRow[] = []): Map<number, Ratings> {
  // Injured players are valued on their blended average (recent peak + interrupted 2026), not the injury-hit number.
  const blend = (p: PlayerRow) => { const bb = bounceBack(p); return bb && bb.blended > (p.average ?? 0) ? { ...p, average: bb.blended } : p; };
  const base = rows.map(blend);
  const all = [...base, ...extra.map(blend)];
  const origs = new Map([...rows, ...extra].map((r) => [r.id, r]));
  const pool = new Map<Line, PlayerRow[]>(LINES.map((l) => [l, base.filter((p) => p.positions.includes(l))]));
  const sortedAvg = new Map(LINES.map((l) => [l, pool.get(l)!.map((p) => p.average ?? 0).sort((a, b) => a - b)]));
  const stats = new Map(all.map((p) => [p.id, seasonStats(p)]));
  const st = (p: PlayerRow) => stats.get(p.id)!;
  const sortedCeil = new Map(LINES.map((l) => [l, pool.get(l)!.map((p) => st(p).ceiling).sort((a, b) => a - b)]));
  const sortedFloor = new Map(LINES.map((l) => [l, pool.get(l)!.map((p) => st(p).floor).sort((a, b) => a - b)]));
  // Steadiness: lower swing ranks higher, so rank on the negative. No sample (under 5 full games) ranks last.
  const sortedSteady = new Map(LINES.map((l) => [l, pool.get(l)!.map((p) => (st(p).cv == null ? -9 : -st(p).cv!)).sort((a, b) => a - b)]));
  const benchmark = new Map(LINES.map((l) => {
    const top = [...sortedAvg.get(l)!].reverse().slice(0, STARTERS[l]);
    return [l, top.length ? top.reduce((s2, x) => s2 + x, 0) / top.length : 0];
  }));

  // Potential ladder per line: the average at the top 10%, 30%, 50% and 75% of that line's starters, then the last starter.
  const cuts = new Map(LINES.map((l) => {
    const top = [...sortedAvg.get(l)!].reverse().slice(0, STARTERS[l]);
    return [l, top.length ? [0.1, 0.3, 0.5, 0.75, 1].map((q) => top[Math.max(0, Math.ceil(q * top.length) - 1)]) : []];
  }));

  // Best line: highest percentile, scarcer line on ties.
  const lineOf = new Map(all.map((p) => {
    const avg = p.average ?? 0;
    const eligible = (p.positions.length ? p.positions : [primaryLine(p)]).filter((l) => pool.has(l));
    return [p.id, [...eligible].sort((x, y) => (pct(sortedAvg.get(y)!, avg) - pct(sortedAvg.get(x)!, avg)) || (SCARCITY_ORDER.indexOf(x) - SCARCITY_ORDER.indexOf(y)))[0]];
  }));
  // Rank: players valued on the same line count in full; dual-position players valued on another line count half,
  // because a MID/FWD playing forward only sometimes takes a midfield spot.
  const lineRankOf = (p: PlayerRow, line: Line) => {
    const avg = p.average ?? 0;
    let r = 1;
    for (const q of pool.get(line)!) if ((q.average ?? 0) > avg) r += lineOf.get(q.id) === line ? 1 : 0.5;
    return Math.round(r);
  };

  const out = new Map<number, Ratings>();
  for (const p of all) {
    const ss = st(p);
    const avg = p.average ?? 0;
    const line = lineOf.get(p.id)!;
    const avgs = sortedAvg.get(line)!;
    // Value penalty uses 2026 availability: games out of 23, with partial games (subbed or hurt) counting half.
    const dur = Math.min(1, (ss.games - ss.partial * 0.5) / 23);
    const f = form(p);
    const avgP = pct(avgs, avg);
    const lineRank = lineRankOf(p, line);
    const orig = origs.get(p.id);
    const value = avg ? valueFromRank(line, lineRank, { avg, dur, downside: downsideShare(ss.full, ss.mean || avg), injuredBlend: p !== orig, missedSeason: !orig?.games }) : 0;
    // A forward or defender who also holds MID and is living in the centre square may lose the scarcer status.
    const statusRisk = line !== 'MID' && p.positions.includes('MID') && (p.box?.cba ?? 0) >= 50;
    // A forward's 92 is worth a midfielder's 102: lift scarce-line scoring onto the midfield scale for potential.
    const lineBonus = Math.max(0, Math.round(benchmark.get('MID')! - benchmark.get(line)!));
    out.set(p.id, {
      average: to20(avgP),
      ceiling: to20(pct(sortedCeil.get(line)!, ss.ceiling)),
      floor: to20(pct(sortedFloor.get(line)!, ss.floor)),
      consistency: ss.cv == null ? 1 : to20(pct(sortedSteady.get(line)!, -ss.cv)),
      durability: durabilityScore(p, dur),
      form: f === 'up' ? 16 : f === 'down' ? 6 : f === 'flat' ? 11 : 1,
      value,
      valueStars: starsFromValue(value),
      potential: potential(p, line, cuts.get(line)!),
      line, lineRank, lineBonus,
      lineEdge: Math.round((avg - benchmark.get(line)!) * 10) / 10,
      statusRisk,
    });
  }
  return out;
}

/**
 * Value is about scarcity: where a player ranks on his line against how many starters that line needs across
 * the league (10 teams × 5 DEF / 7 MID / 1 RUC / 5 FWD). Being 10th of 50 forwards is worth the same as
 * 14th of 70 midfielders, so a 90 forward can match a 100+ midfielder.
 *   top 10% of starters → 5 stars, top 25% → 4.5, top 45% → 4, top 70% → 3.5, a starter → 3, then depth.
 * Anyone averaging 105+ is 5 stars, and so are the top two rucks. Injured players are ranked on their blended
 * average but top out at 4.5 (4 if they missed the whole season).
 * Durability and consistency can only take off up to half a star, never for the top 10%, and big scores never
 * count against a player (only scores well below his average do).
 */
const VALUE_CURVE: [number, number][] = [[0, 100], [0.1, 95], [0.25, 85], [0.45, 75], [0.7, 65], [1, 55], [1.4, 45], [2, 35], [3, 25], [5, 10], [99, 0]];
export function valueFromRank(line: Line, rank: number, o: { avg: number; dur: number; downside: number; injuredBlend: boolean; missedSeason?: boolean }): number {
  const rel = (rank - 0.5) / STARTERS[line];
  let v = 0;
  for (let i = 1; i < VALUE_CURVE.length; i++) {
    const [r0, v0] = VALUE_CURVE[i - 1], [r1, v1] = VALUE_CURVE[i];
    if (rel <= r1) { v = v0 + ((rel - r0) / (r1 - r0)) * (v1 - v0); break; }
  }
  if (rel > 0.1) {
    let pen = 0;
    if (!o.injuredBlend && o.dur < 0.5) pen += 5;        // missed half the season (blended players already priced in)
    if (o.downside >= 0.35) pen += 5;                     // over a third of his games well below his average
    v -= Math.min(5, pen);
  }
  if (o.avg >= 104.5 && !o.injuredBlend) v = Math.max(v, 95); // 105+ is elite on any line
  if (line === 'RUC' && rank <= 2 && !o.injuredBlend) v = Math.max(v, 95);   // only one ruck slot: the top two are elite
  if (o.injuredBlend) v = Math.min(v, o.missedSeason ? 84 : 94);
  if (o.injuredBlend && o.missedSeason && o.avg >= 85) v = Math.max(v, 75);   // a proven 95+ player who missed the year is still 4 stars   // injury-hit players top out at 4.5, or 4 if they missed the whole season
  return Math.max(0, Math.round(v));
}
/** Share of his full games more than 20% below his average. High scores never count against him. */
function downsideShare(xs: number[], avg: number) {
  return xs.length && avg ? xs.filter((x) => x < avg * 0.8).length / xs.length : 0;
}
export function starsFromValue(v: number): number {
  for (const [t, st] of [[95, 5], [85, 4.5], [75, 4], [65, 3.5], [55, 3], [45, 2.5], [35, 2], [25, 1.5], [10, 1]] as const) if (v >= t) return st;
  return v > 0 ? 0.5 : 0;
}

/** The typical-starter average for each line, for copy like "worth 14 points over a typical forward". */
export function lineBenchmarks(all: PlayerRow[]): Record<Line, number> {
  return Object.fromEntries(LINES.map((l) => {
    const top = all.filter((p) => p.positions.includes(l)).map((p) => p.average ?? 0).sort((a, b) => b - a).slice(0, STARTERS[l]);
    return [l, Math.round(top.reduce((s2, x) => s2 + x, 0) / Math.max(1, top.length))];
  })) as Record<Line, number>;
}

/** Current ability in stars from a recent average (100 ≈ 4.5 stars). */
export function abilityStars(avg: number): number {
  for (const [t, st] of [[108, 5], [99, 4.5], [92, 4], [85, 3.5], [78, 3], [70, 2.5], [62, 2], [54, 1.5], [46, 1]] as const) if (avg >= t) return st;
  return 0.5;
}

/** Year-on-year scoring multiplier by age (a 22-year-old typically adds 5%). */
export const AGE_CURVE: Record<number, number> = {
  18: 1.18, 19: 1.15, 20: 1.11, 21: 1.08, 22: 1.05, 23: 1.03, 24: 1.02, 25: 1, 26: 1, 27: 0.99,
  28: 0.97, 29: 0.95, 30: 0.92, 31: 0.89, 32: 0.85, 33: 0.8,
};
export const curve = (a: number) => AGE_CURVE[a] ?? (a < 18 ? 1.2 : 0.75);

const SEASON_NOW = 2026;
/** What a typical player averages in his nth AFL season. */
const EXPECTED = [55, 55, 65, 75, 82, 88];
const halfStar = (x: number) => Math.max(0.5, Math.min(5, Math.round(x * 2) / 2));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/**
 * Projected peak for a young player: his 2026 level (blended with his last 10 full games, so a strong back half
 * counts), plus some momentum if he's improved season on season, grown along the age curve to 26 (capped at +15%).
 * Needs 10+ games in 2026; returns null otherwise.
 */
export function projectedPeak(p: Pick<PlayerRow, 'birth_date' | 'hist' | 'average' | 'games_log'>): number | null {
  const a = age(p.birth_date);
  const full = (p.hist ?? []).filter((h) => h[1] >= 5);
  const cur = full.find((h) => h[0] === SEASON_NOW);
  if (a == null || !cur || cur[1] < 10) return null;
  const log = (p.games_log ?? []).filter((g) => g[1] != null && (g[2] ?? 100) >= 50).map((g) => g[1] as number);
  const last10 = log.slice(-10);
  const base = last10.length >= 6 ? 0.6 * cur[2] + 0.4 * (last10.reduce((x, y) => x + y, 0) / last10.length) : cur[2];
  const prev = full.filter((h) => h[0] < SEASON_NOW).pop();
  const momentum = prev ? clamp((cur[2] - prev[2]) * 0.3, 0, 4) : 0;
  let growth = 1;
  for (let x = a; x <= 26; x++) growth *= Math.max(1, curve(x));
  return (base + momentum) * Math.min(1.15, growth);
}

/** Fantasy scoring lean of each draftee role, in points of projected peak average. */
const ROLE_ADJ: Record<DraftRole, number> = {
  mid: 4, 'mid-fwd': 1, 'def-mid': 1, 'fwd-mid': -1, wing: 0, 'rebound-def': 0, ruck: -1,
  'intercept-def': -6, 'med-fwd': -6, 'tall-util': -7, 'tall-fwd': -9, 'tall-def': -10,
};
const DRAFTEES = new Map(DRAFT_2026.map((d) => [d.name.toLowerCase(), d]));

/** Fantasy potential for a 2026 draftee who hasn't played an AFL game: a projected peak average built from where he
 *  was picked, what he scored as a junior and the job he does, then starred on the usual scale. A top-10 pick who's
 *  a tall or intercept defender (Mitchell Harris, 57 ranking points at the U18 Champs) lands low; a ball-winning
 *  midfielder who piled up junior numbers (Ethan Matthews, 126) lands high. */
function draftPotential(d: Draftee, a: number): number {
  const p = d.pick;
  const base = d.kind === 'rookie' ? 77 : p <= 3 ? 92 : p <= 10 ? 89 : p <= 20 ? 86 : p <= 40 ? 83 : 80;
  const junior = d.jr != null ? clamp((d.jr - 95) * 0.35, -14, 10) : -2;   // no published numbers: a little below par
  const older = a >= 24 ? -6 : a >= 21 ? -3 : 0;                             // mature-age picks have less growth left
  return halfStar(Math.min(4.5, abilityStars(base + junior + ROLE_ADJ[d.role] + older)));
}

/**
 * Potential (0.5–5 stars): where a player is heading, graded on his own line. Stars come from where his projected
 * peak would rank among that line's starters league-wide (top 10% → 5, top 30% → 4.5,
 * top half → 4, top 75% → 3.5, a starter → 3, then 2.5/2/1.5 every 6 points below). A defender is graded against
 * defenders and a forward against forwards, so no line bonus is stacked on top.
 *
 * Projected peak (23 and under, or 25 and under with three seasons or fewer; rucks 27 and under):
 *   - Base: his 2026 average, plus a share of his best quarter of games. The share shrinks with experience
 *     (35% for a kid, 10% by 100 games, and less again when he's played under 20 games this year): a role-limited kid's best games say a lot, a 110-gamer's say little.
 *   - A disrupted year (8+ points down) is met halfway by his best full season of the last two; a small drop is a
 *     plateau and earns no credit for his best games.
 *   - Growth along the age curve to 26 (28 for rucks, who peak later), scaled by trend: gaining 5+ points a season
 *     over the last two seasons (10+ games each) earns full growth, flat earns half, going backwards a quarter;
 *     one season in, or after a disrupted year, three-quarters.
 *   - Pedigree (where he was picked, his junior scoring) can lift a kid until about 100 games, up to 4★ and never
 *     past it, and never drags down one who's already scoring.
 * Prime (24–27): his last two full seasons (70/30), plus half a star for a player still clearly climbing (24–25).
 * 28+: the same level less an age drop (29 −0.5, 30–32 −1, 33+ −1.5); rucks start dropping two years later.
 * Injuries: games under 50% time on ground are left out of his 2026 average. If a recent season was wrecked (under
 * 10 games) or 2026 had injury-hit games, his best full season of the last four years is met halfway.
 * Gates, so potential is earned, not imagined:
 *   - 5★ needs a full season (10+ games) already halfway between the 4.5★ and 5★ marks on his line (about 95 for a
 *     defender, 101 for a midfielder).
 *   - 4.5★ needs a full season at 3.5★ level, or a top-5 pick 21 and under who hasn't had a full go.
 * Pedigree floor (22 and under, under 40 games or under 12 this year): 4★ top-5 picks or top-12 with 100+ juniors;
 * 3.5★ top-20 picks, 95+ juniors or a 100+ AFL game.
 */
export type Cuts = number[];   // averages at 5, 4.5, 4, 3.5, 3 stars for a line, high to low
const STEPS = [5, 4.5, 4, 3.5, 3];
/** Stars for an average on a line's ladder. */
export function lineStars(avg: number, cuts: Cuts): number {
  for (let i = 0; i < cuts.length; i++) if (avg >= cuts[i]) return STEPS[i];
  const below = cuts[cuts.length - 1] - avg;
  return halfStar(3 - 0.5 * Math.ceil(below / 6));
}

export function potential(p: Pick<PlayerRow, 'full_name' | 'birth_date' | 'draft_pick' | 'draft_year' | 'career_games' | 'hist' | 'average' | 'games_log'>, line: Line, cuts: Cuts): number | null {
  const dr = p.full_name ? DRAFTEES.get(p.full_name.toLowerCase()) : undefined;
  if (dr && !(p.hist ?? []).some((h) => h[1] > 0)) return draftPotential(dr, age(p.birth_date) ?? 18);
  const a = age(p.birth_date);
  if (a == null || !cuts.length) return null;
  const ruck = line === 'RUC';
  // Injury-hit games (under 50% time on ground) don't count: 2026 is re-averaged from his full games only.
  const clean = (p.games_log ?? []).filter((g) => g[1] != null && (g[2] ?? 100) >= 50).map((g) => g[1] as number);
  const hist = (p.hist ?? []).filter((h) => h[1] > 0).map((h): [number, number, number] =>
    h[0] === SEASON_NOW && clean.length >= 5 ? [h[0], clean.length, clean.reduce((x, y) => x + y, 0) / clean.length] : [h[0], h[1], h[2]]);
  // Injury-wrecked recent seasons (under 10 games): look further back, to his last full seasons, for what he can do.
  const wrecked = hist.filter((h) => h[0] >= SEASON_NOW - 2 && h[0] < SEASON_NOW && h[1] < 10).length > 0
    || (p.games_log ?? []).filter((g) => (g[2] ?? 100) < 50).length >= 2;
  const full = hist.filter((h) => h[1] >= 10);
  const cg = p.career_games ?? 0;
  const stars = (x: number) => lineStars(x, cuts);

  // Current level: 2026 weighted 60%, 2025 30%, 2024 10% (seasons of 3+ games).
  const w: Record<number, number> = { [SEASON_NOW]: 0.6, [SEASON_NOW - 1]: 0.3, [SEASON_NOW - 2]: 0.1 };
  let num = 0, den = 0;
  for (const [y, g, f] of hist) if (w[y] && g >= 3) { num += w[y] * f; den += w[y]; }
  const level = den ? num / den : p.average ?? 0;
  const C = stars(level);

  // What he's already shown: best full season, for the gates and the proven ceiling.
  const bestFull = full.length ? Math.max(...full.map((h) => h[2])) : 0;
  const gate = (s: number) => {
    if (s >= 5 && !(bestFull >= (cuts[0] + cuts[1]) / 2)) s = 4.5;
    if (s >= 4.5 && !(bestFull >= cuts[3] || (a <= 21 && (p.draft_pick ?? 99) <= 5 && cg < 40))) s = 4;
    return s;
  };

  if (a <= 23 || (hist.length <= 3 && a <= (ruck ? 27 : 25))) {
    const log26 = (p.games_log ?? []).filter((g) => g[1] != null && (g[2] ?? 100) >= 50).map((g) => g[1] as number);
    const lastSeason = hist.filter((h) => h[1] >= 5).pop();
    const avgNow = lastSeason?.[2] ?? 0;
    const bestQ = [...log26].sort((x, y) => y - x).slice(0, Math.max(1, Math.round(log26.length / 4)));
    const upside = log26.length >= 6 ? bestQ.reduce((x, y) => x + y, 0) / bestQ.length : avgNow;
    // A short season's best games are a small sample: scale the share down under 20 games.
    const wUp = clamp(0.35 - cg / 400, 0.1, 0.35) * Math.min(1, log26.length / 20);
    // One down year doesn't wipe out what he showed the year before: meet his best recent full season halfway.
    const bestRecent = Math.max(0, ...full.filter((h) => h[0] >= SEASON_NOW - (wrecked ? 4 : 1)).map((h) => h[2]));
    // Trend: points gained a season over the last two (or one) seasons. +5 a season earns full growth, flat half.
    const seasons = hist.filter((h) => h[1] >= 10 && h[0] >= SEASON_NOW - 2);
    const d = seasons.length >= 2 ? (seasons[seasons.length - 1][2] - seasons[0][2]) / (seasons[seasons.length - 1][0] - seasons[0][0]) : 0;
    // A big drop (8+) reads as a disrupted year, met halfway. A small drop is a real plateau: no credit for his best games.
    const disrupted = bestRecent - avgNow >= 8;
    // One season in: trend unknown, so most of the growth. A disrupted year doesn't count against the trend.
    const trend = disrupted || seasons.length < 2 ? 0.75 : clamp(0.5 + d / 10, 0.25, 1);
    const form = disrupted ? (avgNow + bestRecent) / 2 : avgNow;
    const up = d < 0 && !disrupted ? 0 : wUp;
    const base = (1 - up) * form + up * Math.max(form, upside);
    let growth = 1;
    for (let x = a; x <= (ruck ? 28 : 26); x++) growth *= Math.max(1, ruck ? Math.max(1, curve(x - 2)) : curve(x));
    const peak = base * (1 + (Math.min(1.3, growth) - 1) * trend);
    const pick0 = p.draft_pick ?? 99;
    const [jfp0, jmax] = (JUNIOR_FP as Record<string, number[]>)[p.full_name ?? ''] ?? [0, 0];
    const pedigree = (pick0 <= 5 ? 102 : pick0 <= 10 ? 97 : pick0 <= 20 ? 92 : pick0 <= 40 ? 86 : 80) + (jfp0 ? clamp((jfp0 - 95) * 0.25, -6, 8) : 0);
    // Pedigree is on the midfield scale, so scale it onto this line: same rank among MIDs as among this line.
    const ped = pedigree * (cuts[2] / 95);
    const wProd = avgNow ? clamp(cg / 100, 0.35, 1) : 0;
    // Pedigree can lift a kid who hasn't shown it yet, but never drags down one who already has.
    const proj = Math.max(peak, wProd * peak + (1 - wProd) * ped);
    const thisYr = hist.find((h) => h[0] === SEASON_NOW)?.[1] ?? 0;
    const spike = (p.games_log ?? []).some((g) => (g[1] ?? 0) >= 100);
    const underused = cg < 40 || thisYr < 12;
    const floor = a > 22 || !underused ? 0
      : pick0 <= 5 || (pick0 <= 12 && jfp0 >= 100) ? 4
      : pick0 <= 20 || jfp0 >= 95 || (jmax >= 130 && jfp0 >= 80) || spike ? 3.5 : 0;
    // Pedigree on its own tops out at 4★: past that, he has to show it.
    const fromPedigree = stars(proj) > stars(peak) ? Math.min(4, stars(proj)) : stars(proj);
    return halfStar(Math.max(gate(Math.max(fromPedigree, C)), floor));
  }
  // Prime and beyond: judged on his last two full seasons (70/30), so a breakout year counts.
  const last2 = full.filter((h) => h[0] >= SEASON_NOW - 2).slice(-2);
  const lvl0 = last2.length === 2 ? 0.7 * last2[1][2] + 0.3 * last2[0][2] : last2.length ? last2[0][2] : level;
  // Back from injury: he's shown more in a full season in the last four years, so meet it halfway.
  const bestBack = wrecked ? Math.max(0, ...full.filter((h) => h[0] >= SEASON_NOW - 4).map((h) => h[2])) : 0;
  const lvl = Math.max(lvl0, (lvl0 + bestBack) / 2);
  if (a <= (ruck ? 29 : 27)) {
    const slope = last2.length === 2 ? last2[1][2] - last2[0][2] : 0;
    const climb = a <= 25 && slope >= 5 ? 0.5 : 0;
    return halfStar(gate(Math.min(stars(lvl) + climb, Math.max(4.5, stars(lvl)))));
  }
  const old = ruck ? a - 2 : a;
  const drop = old <= 28 ? 0 : old === 29 ? 0.5 : old <= 32 ? 1 : 1.5;
  return halfStar(stars(lvl) - drop);
}

// ---------------------------------------------------------------- team level
export const LINE_SLOTS: Record<Line, number> = { DEF: 5, MID: 7, RUC: 1, FWD: 5 };
export const BENCH_SLOTS = 4;

export interface Best22 {
  lines: Record<Line, PlayerRow[]>;
  bench: PlayerRow[];
  extended: PlayerRow[];
}

/** Picks the strongest 5 DEF / 7 MID / 1 RUC / 5 FWD + 4 bench by 2026 average, filling scarce lines first. */
export function best22(players: PlayerRow[]): Best22 {
  const sorted = [...players].sort((a, b) => (b.average ?? 0) - (a.average ?? 0));
  const lines: Record<Line, PlayerRow[]> = { DEF: [], MID: [], RUC: [], FWD: [] };
  const used = new Set<number>();
  for (const line of ['RUC', 'DEF', 'FWD', 'MID'] as Line[]) {
    for (const p of sorted) {
      if (lines[line].length >= LINE_SLOTS[line]) break;
      if (used.has(p.id) || !p.positions.includes(line)) continue;
      // Leave a dual-position player for a scarcer line only if that line still needs him.
      lines[line].push(p);
      used.add(p.id);
    }
  }
  const rest = sorted.filter((p) => !used.has(p.id));
  return { lines, bench: rest.slice(0, BENCH_SLOTS), extended: rest.slice(BENCH_SLOTS) };
}

/** The coach's saved lineup, or null if they haven't set a complete one. */
export function savedLineup(players: PlayerRow[]): Best22 | null {
  if (!players.some((p) => p.lineup)) return null;
  const by = (s: Slot) => players.filter((p) => p.lineup === s).sort((a, b) => (a.lineup_pos ?? 99) - (b.lineup_pos ?? 99) || (b.average ?? 0) - (a.average ?? 0));
  const lines = { DEF: by('DEF'), MID: by('MID'), RUC: by('RUC'), FWD: by('FWD') };
  const extended = players.filter((p) => !p.lineup).sort((a, b) => (b.average ?? 0) - (a.average ?? 0));
  return { lines, bench: by('BENCH'), extended };
}

export const best18Total = (b: Best22) =>
  LINES.flatMap((l) => b.lines[l]).reduce((a, p) => a + (p.average ?? 0), 0);

export type Status = 'Strong contender' | 'Top 4 contender' | 'Mid-table' | 'Rebuilding';
export const STATUSES: Status[] = ['Strong contender', 'Top 4 contender', 'Mid-table', 'Rebuilding'];
export function statusFromRank(rank: number): Status {
  return rank <= 2 ? 'Strong contender' : rank <= 4 ? 'Top 4 contender' : rank <= 7 ? 'Mid-table' : 'Rebuilding';
}

export const AGE_PHASES = [
  { name: 'Developing', range: 'Under 23', from: 0 },
  { name: 'Near-prime', range: '23–24', from: 23 },
  { name: 'Prime', range: '25–27', from: 25 },
  { name: 'Matured', range: '28–30', from: 28 },
  { name: 'Ageing', range: '31+', from: 31 },
] as const;
export function agePhase(avgAge: number) {
  let i = 0;
  AGE_PHASES.forEach((p, k) => { if (avgAge >= p.from) i = k; });
  return i;
}

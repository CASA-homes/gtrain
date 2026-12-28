// The league season: who plays who, results, the ladder and finals. Pure functions (no database), so the same code runs
// for a brand-new league, G-Train and the tests (scripts/season-check.ts replays G-Train's real 2026 through it).

export interface SeasonFormat {
  /** How many clubs play finals: 0 (first past the post), 2, 4, 6 or 8. */
  finals: 0 | 2 | 4 | 6 | 8;
  /** The AFL round the grand final is played in. */
  lastRound: number;
  /** What splits clubs level on points. */
  tiebreak: 'percentage' | 'points_for';
}
export const FINALS_WEEKS: Record<SeasonFormat['finals'], number> = { 0: 0, 2: 1, 4: 2, 6: 3, 8: 3 };
/** G-Train's charter: top six over three weeks, level clubs split on points scored. */
export const GTRAIN_FORMAT: SeasonFormat = { finals: 6, lastRound: 24, tiebreak: 'points_for' };
/** A new league: top four over the last two rounds (top two in a very small league). */
export const defaultFormat = (clubs: number): SeasonFormat => ({ finals: clubs >= 6 ? 4 : clubs >= 3 ? 2 : 0, lastRound: 24, tiebreak: 'percentage' });
export const homeAndAwayRounds = (f: SeasonFormat) => f.lastRound - FINALS_WEEKS[f.finals];

export type Stage = 'home_away' | 'elimination' | 'quarter' | 'semi' | 'grand_final';
/** away is null when the club has a bye (leagues with an odd number of clubs). */
export interface Match { round: number; home: number; away: number | null; stage: Stage }
export interface Result { round: number; home: number; away: number; hs: number; as: number; stage?: Stage }
export interface LadderRow { rank: number; team: number; p: number; w: number; d: number; l: number; pf: number; pa: number; pct: number; pts: number }

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * The home-and-away draw. Everyone meets once before anyone meets twice, and the order repeats until the rounds run out.
 * The same clubs and seed always give the same draw, so it only changes if the commish asks for a new one.
 */
export function makeDraw(clubs: number[], rounds: number, seed: number): Match[] {
  const ids: (number | null)[] = [...clubs].sort((a, b) => a - b);
  if (ids.length < 2) return [];
  const r = rng(seed);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  if (ids.length % 2) ids.push(null);
  const n = ids.length, cycle = n - 1, out: Match[] = [];
  for (let rd = 1; rd <= rounds; rd++) {
    const k = (rd - 1) % cycle, lap = Math.floor((rd - 1) / cycle);
    const ring = [ids[0], ...Array.from({ length: n - 1 }, (_, i) => ids[1 + ((i + k) % (n - 1))])];
    for (let i = 0; i < n / 2; i++) {
      let a = ring[i], b = ring[n - 1 - i];
      if ((i === 0 ? k : i) % 2) [a, b] = [b, a];
      if (lap % 2) [a, b] = [b, a];
      if (a == null) [a, b] = [b, a];
      out.push({ round: rd, home: a!, away: b, stage: 'home_away' });
    }
  }
  return out;
}

/** The ladder from home-and-away results. 4 points a win, 2 a draw. Finals never count. */
export function buildLadder(clubs: number[], results: Result[], tiebreak: SeasonFormat['tiebreak']): LadderRow[] {
  const by = new Map(clubs.map((t) => [t, { rank: 0, team: t, p: 0, w: 0, d: 0, l: 0, pf: 0, pa: 0, pct: 0, pts: 0 } as LadderRow]));
  for (const g of results) {
    if (g.stage && g.stage !== 'home_away') continue;
    for (const [t, f, a] of [[g.home, g.hs, g.as], [g.away, g.as, g.hs]]) {
      const x = by.get(t); if (!x) continue;
      x.p++; x.pf += f; x.pa += a;
      if (f > a) { x.w++; x.pts += 4; } else if (f === a) { x.d++; x.pts += 2; } else x.l++;
    }
  }
  const rows = [...by.values()];
  for (const x of rows) x.pct = x.pa ? (100 * x.pf) / x.pa : 0;
  rows.sort((a, b) => b.pts - a.pts || (tiebreak === 'points_for' ? b.pf - a.pf || b.pct - a.pct : b.pct - a.pct || b.pf - a.pf) || a.team - b.team);
  rows.forEach((x, i) => { x.rank = i + 1; });
  return rows;
}

export interface FinalMatch { round: number; stage: Stage; home: number | null; away: number | null; label: [string, string] }
/** The finals. Slots fill in as results arrive; a level final goes to the club that finished higher. */
export function finals(ladder: LadderRow[], f: SeasonFormat, results: Result[]): FinalMatch[] {
  if (!f.finals || ladder.length < f.finals) return [];
  const seed = (n: number) => ladder[n - 1].team, rank = new Map(ladder.map((x) => [x.team, x.rank]));
  const start = homeAndAwayRounds(f) + 1;
  type Slot = { t: number | null; label: string };
  const s = (n: number): Slot => ({ t: seed(n), label: `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}` });
  const out: FinalMatch[] = [];
  const play = (round: number, stage: Stage, a: Slot, b: Slot): Slot => {
    out.push({ round, stage, home: a.t, away: b.t, label: [a.label, b.label] });
    const label = `Winner ${a.label} v ${b.label}`.replace(/Winner /g, (_, i) => (i ? '' : 'Winner '));
    const g = results.find((x) => x.stage && x.stage !== 'home_away' && x.round === round && ((x.home === a.t && x.away === b.t) || (x.home === b.t && x.away === a.t)));
    if (!g || a.t == null || b.t == null) return { t: null, label };
    const hi = rank.get(a.t)! < rank.get(b.t)! ? a.t : b.t;
    return { t: g.hs === g.as ? hi : g.hs > g.as ? g.home : g.away, label };
  };
  if (f.finals === 2) play(start, 'grand_final', s(1), s(2));
  else if (f.finals === 4) { const a = play(start, 'semi', s(1), s(4)), b = play(start, 'semi', s(2), s(3)); play(start + 1, 'grand_final', a, b); }
  else if (f.finals === 6) {
    const e1 = play(start, 'elimination', s(3), s(6)), e2 = play(start, 'elimination', s(4), s(5));
    const a = play(start + 1, 'semi', s(1), e2), b = play(start + 1, 'semi', s(2), e1);
    play(start + 2, 'grand_final', a, b);
  } else {
    const q = [[1, 8], [4, 5], [2, 7], [3, 6]].map(([x, y]) => play(start, 'quarter', s(x), s(y)));
    const a = play(start + 1, 'semi', q[0], q[1]), b = play(start + 1, 'semi', q[2], q[3]);
    play(start + 2, 'grand_final', a, b);
  }
  return out;
}

/* ---------------- a club's score for a round ---------------- */

export interface PlayerRound { score: number | null; /** time on ground %, when the feed has it */ tog?: number | null }
export interface ScoringRules { captain: boolean; vc: boolean; captain_tog: number; tog: number }
export interface LineupLite { slots: Record<string, number[]>; c?: number | null; vc?: number | null }
export interface SlotLite { key: string; bench?: boolean; fits: readonly string[] | 'any' }
export interface ScoredLineup { total: number; captain: number | null; /** [starter, the emergency who came on for him] */ subs: [number, number][]; counted: number[] }

/** Starters' scores with emergencies on for anyone who didn't play (or was under the game-time line), and the captain doubled. */
export function scoreLineup(l: LineupLite, slots: readonly SlotLite[], rules: ScoringRules, of: (id: number) => PlayerRound | null): ScoredLineup {
  const under = (id: number, line: number) => { const x = of(id); return !x || x.score == null || (x.tog != null && x.tog < line); };
  const used = new Set<number>(), subs: [number, number][] = [], counted: number[] = [];
  const bench = slots.filter((s) => s.bench);
  for (const s of slots) if (!s.bench) for (const id of l.slots[s.key] ?? []) {
    let on = id;
    if (under(id, rules.tog)) {
      const e = bench.filter((b) => b.fits === 'any' || s.fits === 'any' || b.fits.some((x) => (s.fits as readonly string[]).includes(x)))
        .flatMap((b) => l.slots[b.key] ?? []).find((x) => !used.has(x) && !under(x, 0));
      if (e != null) { used.add(e); subs.push([id, e]); on = e; }
    }
    counted.push(on);
  }
  const cap = rules.captain && l.c && !under(l.c, rules.captain_tog) ? l.c : rules.captain && rules.vc && l.vc && !under(l.vc, rules.captain_tog) ? l.vc : null;
  let total = 0;
  for (const id of counted) total += (of(id)?.score ?? 0) * (id === cap ? 2 : 1);
  return { total, captain: cap, subs, counted };
}

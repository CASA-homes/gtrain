// Checks the season engine: draws for every league size, then G-Train's real 2026 replayed from its results.
import { readFileSync } from 'node:fs';
import { makeDraw, buildLadder, finals, homeAndAwayRounds, defaultFormat, GTRAIN_FORMAT, scoreLineup, type Result, type Stage } from '../lib/season.ts';
const j = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
let bad = 0; const ok = (c: unknown, m: string) => { if (!c) { bad++; console.log('FAIL', m); } };

for (let n = 2; n <= 20; n++) for (const seed of [1, 7, 99]) {
  const ids = Array.from({ length: n }, (_, i) => 100 + i), f = defaultFormat(n), R = homeAndAwayRounds(f), d = makeDraw(ids, R, seed);
  ok(JSON.stringify(d) === JSON.stringify(makeDraw([...ids].reverse(), R, seed)), `${n}: same seed, same draw`);
  const met = new Map<string, number>(), home = new Map<number, number>(), byes = new Map<number, number>();
  for (let r = 1; r <= R; r++) {
    const t = d.filter((m) => m.round === r).flatMap((m) => [m.home, m.away]).filter((x) => x != null);
    ok(t.length === n && new Set(t).size === n, `${n} clubs round ${r}: everyone once`);
  }
  for (const m of d) { home.set(m.home, (home.get(m.home) ?? 0) + (m.away == null ? 0 : 1)); if (m.away == null) byes.set(m.home, (byes.get(m.home) ?? 0) + 1); else { const k = [m.home, m.away].sort().join('-'); met.set(k, (met.get(k) ?? 0) + 1); } }
  if (R >= n) { const v = [...met.values()]; ok(met.size === n * (n - 1) / 2, `${n}: everyone meets`); ok(Math.max(...v) - Math.min(...v) <= 1, `${n}: meetings within one`); }
  const h = ids.map((x) => home.get(x) ?? 0); if (seed === 1) console.log(n, 'clubs', R, 'rounds, home games', Math.min(...h), '-', Math.max(...h), n % 2 ? `byes ${Math.min(...byes.values())}-${Math.max(...byes.values())}` : '');
}

const T = j('../lib/results-2026.json').teams as Record<string, [string, string, 'W' | 'L' | 'D', number, number][]>;
const L = j('../data/league.json'); const names = Object.keys(T), id = new Map(names.map((n, i) => [n, i + 1]));
const stage: Record<string, Stage> = { F1: 'elimination', F2: 'semi', F3: 'grand_final' };
const seen = new Set<string>(), res: Result[] = [];
for (const [t, rows] of Object.entries(T)) for (const [r, o, , f, a] of rows) {
  const k = [r, ...[t, o].sort()].join('|'); if (seen.has(k)) continue; seen.add(k);
  res.push({ round: r[0] === 'F' ? 21 + Number(r[1]) : Number(r), home: id.get(t)!, away: id.get(o)!, hs: f, as: a, stage: stage[r] ?? 'home_away' });
}
const lad = buildLadder([...id.values()], res, 'points_for');
for (const x of lad) { const o = L.ladder_2026_final.find((y: { team: string }) => y.team === names[x.team - 1]);
  ok(o && o.wl === `${x.w}-${x.l}-${x.d}` && o.pts === x.pts && o.for === x.pf && o.against === x.pa, `2026 ladder row ${names[x.team - 1]}: ${o?.wl} ${o?.for}/${o?.against} v ${x.w}-${x.l}-${x.d} ${x.pf}/${x.pa}`); }
const nm = (t: number | null) => (t ? names[t - 1] : '?');
// Start with no finals played and add them week by week: each week's match-ups must be the ones that really happened.
for (const wk of [22, 23, 24]) {
  const b = finals(lad, GTRAIN_FORMAT, res.filter((x) => x.round < wk)).filter((x) => x.round === wk);
  const real = res.filter((x) => x.round === wk); ok(b.length === real.length, `week ${wk} count`);
  for (const m of b) ok(real.some((x) => [x.home, x.away].sort().join() === [m.home, m.away].sort().join()), `week ${wk}: ${nm(m.home)} v ${nm(m.away)} really happened`);
  console.log(wk, b.map((m) => `${nm(m.home)} v ${nm(m.away)}`).join(' | '));
}
// Scoring: emergency on for a no-show and for under 25% game time, not for a starter who played; VC doubles only if the captain is out.
const S = [{ key: 'DEF', fits: ['DEF'] }, { key: 'MID', fits: ['MID'] }, { key: 'EDEF', fits: ['DEF'], bench: true }, { key: 'EMID', fits: ['MID'], bench: true }];
const rule = { captain: true, vc: true, captain_tog: 25, tog: 25 }, l = { slots: { DEF: [1, 2], MID: [3], EDEF: [4], EMID: [5] }, c: 1, vc: 3 };
const w = (o: Record<number, [number | null, number?]>) => scoreLineup(l, S, rule, (x) => (o[x] ? { score: o[x][0], tog: o[x][1] ?? null } : null)).total;
ok(w({ 1: [100, 80], 2: [50, 80], 3: [90, 80], 4: [70, 80], 5: [60, 80] }) === 340, 'plain');
ok(w({ 1: [100, 80], 3: [90, 80], 4: [70, 80], 5: [60, 80] }) === 360, 'no-show covered');
ok(w({ 1: [100, 80], 2: [10, 20], 3: [90, 80], 4: [70, 80] }) === 360, 'under 25% covered');
ok(w({ 1: [null], 2: [50, 80], 3: [90, 80], 4: [70, 80] }) === 300, 'VC takes over');
ok(w({ 1: [100], 2: [0], 3: [90], 4: [70] }) === 290, 'a real zero is not a no-show');
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);

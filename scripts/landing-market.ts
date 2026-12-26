// Builds lib/landing-market.json: the players shown on the homepage, with each one's real price after every game of
// the 2026 season. Uses the same formula as the Price movement graph on his player page (lib/value.ts), and the change
// is worked out from the line itself, so the graph, the price and the percentage can't disagree.
// Run: npx tsx scripts/landing-market.ts players.json   ({ avgs, players } from kc_value_table, players and player_seasons)
import { readFileSync, writeFileSync } from 'node:fs';
import { setRanking, startPriceFromPick, valuePath } from '../lib/value';

type Row = { id: number; name: string; full_name: string; afl_club: string; positions: string[]; birth_date: string; draft_pick: number | null; hist: [number, number, number][]; average: number; log: [number, number, number, number][] };
const { avgs, players } = JSON.parse(readFileSync(process.argv[2], 'utf8')) as { avgs: (number | string)[]; players: Row[] };
setRanking(avgs.map(Number));

const r1 = (n: number) => Math.round(n * 10) / 10;
const out = players.map((p) => {
  const path = valuePath(p.hist, { 2026: p.log.map((g) => g[1]) }, p.birth_date, 2027, startPriceFromPick(p.draft_pick));
  const pts = path.filter((x) => x.season >= 2026).map((x) => x.v);
  const start = pts[0], end = pts[pts.length - 1];
  return {
    name: p.full_name, short: p.name, club: p.afl_club, pos: p.positions.join('/'), avg: Number(p.average), last5: p.log.slice(-5).map((g) => g[1]),
    start: Math.round(start), value: Math.round(end), change: Math.round(((end - start) / start) * 100), pts: pts.map(r1),
  };
}).sort((a, b) => b.change - a.change);
writeFileSync('lib/landing-market.json', `${JSON.stringify({ season: 2026, players: out })}\n`);
for (const p of out) console.log(p.name.padEnd(18), p.club, `$${p.start}k → $${p.value}k`, `${p.change}%`, p.avg, p.last5.join(' '), p.pts.length);

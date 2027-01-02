// Match by match stats for one player: what built each score. Server only (the file covers every player, 2024 on).
import log from '@/lib/player-log.json';
import games from '@/lib/player-games.json';
import { aflRound, homeAndAway, PLAYER_GAMES_SEASON } from '@/lib/afl-rounds';
import type { LogGame, LogYear } from '@/components/players/MatchLog';

const L = (log as unknown as { players: Record<string, (number | string | null)[][]> }).players;
const G = (games as unknown as { players: Record<string, { g: (number | string | null)[][] }> }).players;

/** The last round anyone has played in each season, so a season in progress only shows the rounds so far. */
const LAST = new Map<number, number>();
for (const rows of Object.values(L)) for (const r of rows) LAST.set(r[0] as number, Math.max(LAST.get(r[0] as number) ?? 0, r[1] as number));

export interface SeasonRound { rd: string; opp: string | null; score: number | null }
/** Every round of his latest season, oldest first: a round he missed has no score. Finals show only when he played. */
export function seasonRounds(y: LogYear | undefined): SeasonRound[] {
  if (!y) return [];
  const by = new Map(y.games.map((g) => [g.n, g]));
  const { first, last } = homeAndAway(y.year);
  const out: SeasonRound[] = [];
  for (let n = first; n <= Math.min(last, LAST.get(y.year) ?? last); n++) { const g = by.get(n); out.push({ rd: aflRound(y.year, n), opp: g?.opp ?? null, score: g?.score ?? null }); }
  for (const g of [...y.games].sort((a, b) => a.n - b.n)) if (g.n > last) out.push({ rd: g.rd, opp: g.opp, score: g.score });
  return out;
}

/** Newest season first, newest game first. */
export function matchLog(dfsId: string | null | undefined): LogYear[] {
  const rows = dfsId ? L[dfsId] ?? [] : [];
  const heat = new Map((dfsId ? G[dfsId]?.g ?? [] : []).map((g) => [g[0], g[14] as string | null]));
  const no = dfsId?.match(/(\d+)$/)?.[1];
  const by = new Map<number, LogGame[]>();
  for (const r of rows) {
    const [y, rd, opp, venue, score, tog, k, h, m, t, ho, ff, fa, g, b, q1, q2, q3, q4] = r as number[];
    const hm = y === PLAYER_GAMES_SEASON ? heat.get(rd) : null;
    (by.get(y) ?? by.set(y, []).get(y)!).push({
      n: rd, rd: aflRound(y, rd), opp: String(opp ?? ''), venue: String(venue ?? ''), score, tog, k, h, m, t, ho, ff, fa, g, b, q: [q1, q2, q3, q4],
      heat: hm && no ? `https://s.afl.com.au/heatmaps/${y}/match-${hm}-${no}.png` : null,
    });
  }
  return [...by].sort((a, b) => b[0] - a[0]).map(([year, g]) => ({ year, games: g.sort((a, b) => b.n - a.n) }));
}

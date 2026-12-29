// Match by match stats for one player: what built each score. Server only (the file covers every player, 2024 on).
import log from '@/lib/player-log.json';
import games from '@/lib/player-games.json';
import { aflRound, PLAYER_GAMES_SEASON } from '@/lib/afl-rounds';
import type { LogGame, LogYear } from '@/components/players/MatchLog';

const L = (log as unknown as { players: Record<string, (number | string | null)[][]> }).players;
const G = (games as unknown as { players: Record<string, { g: (number | string | null)[][] }> }).players;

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

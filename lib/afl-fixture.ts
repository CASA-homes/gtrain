// The full AFL fixture for the season. Rounds past timesConfirmedTo have their match-ups but only placeholder times.
import data from './afl-fixture-2027.json';

export interface AflGame { round: number; home: string; away: string; start: string; venue: string; timeSet: boolean }
export const AFL_GAMES: AflGame[] = (data.games as [number, string, string, string, string][])
  .map(([round, home, away, start, venue]) => ({ round, home, away, start, venue, timeSet: round <= data.timesConfirmedTo }));
export const AFL_ROUNDS = Math.max(...AFL_GAMES.map((g) => g.round));
export const gamesIn = (round: number) => AFL_GAMES.filter((g) => g.round === round);
const CLUBS = [...new Set(AFL_GAMES.flatMap((g) => [g.home, g.away]))].sort();
/** AFL clubs with no game that round. */
export const byesIn = (round: number) => { const on = new Set(gamesIn(round).flatMap((g) => [g.home, g.away])); return CLUBS.filter((c) => !on.has(c)); };

/** When a round is over: 8 hours after its last game starts. A placeholder is that week's Monday, so it runs to Sunday night. */
const roundEnd = (r: number) => Math.max(...gamesIn(r).map((g) => Date.parse(g.start) + (g.timeSet ? 8 : 6.5 * 24) * 3600e3));
/** The round on now: it stays up until it's over, then the next one takes over. */
export function currentRound(now = Date.now()): number {
  for (let r = 1; r <= AFL_ROUNDS; r++) if (now < roundEnd(r)) return r;
  return AFL_ROUNDS;
}
/** First bounce of a round, ISO. Null until the AFL confirms its times. */
export const firstBounce = (round: number) => gamesIn(round).filter((g) => g.timeSet).map((g) => g.start).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;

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

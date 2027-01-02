// AFL round names, season by season. The format lives in afl-seasons.json: add each new year there (first round, last
// home-and-away round, then each finals week and how many clubs play in it). playerGamesSeason is the season held in
// player-games.json. scripts/check-rounds.mjs checks the two agree before every build.
import data from './afl-seasons.json';

type Season = { firstRound: number; lastHomeAndAway: number; finals: { label: string; clubs: number }[] };
const SEASONS = data.seasons as Record<string, Season | undefined>;

export const PLAYER_GAMES_SEASON = data.playerGamesSeason;

/** Short name for an AFL round: OR, R12, WC, QF/EF, SF, PF, GF. A season or round we don't know stays a plain number. */
export function aflRound(season: number, r: number | null): string {
  if (r == null) return '';
  const s = SEASONS[season];
  if (s && r === 0 && s.firstRound === 0) return 'OR';
  return (s && r > s.lastHomeAndAway ? s.finals[r - s.lastHomeAndAway - 1]?.label : undefined) ?? `R${r}`;
}

/** First and last home-and-away rounds of a season. */
export const homeAndAway = (season: number) => ({ first: SEASONS[season]?.firstRound ?? 1, last: SEASONS[season]?.lastHomeAndAway ?? 24 });

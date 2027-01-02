// What the season files don't hold: the AFL clubs a player has played for, how often his kicks hit the target, and
// whether he's a confirmed left footer. Built by scripts/extra-build.py.
import data from '@/lib/player-extra.json';

/** One spell at a club: code, first and last season, games, average, best season and its average. */
export type Spell = [string, number, number, number, number, number, number];
export interface Extra { c?: Spell[]; ke?: number; f?: 'L' }
const D = (data as unknown as { players: Record<string, Extra> }).players;
export const extraFor = (dfsId: string | null | undefined): Extra | null => (dfsId ? D[dfsId] ?? null : null);

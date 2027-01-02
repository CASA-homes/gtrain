// AFL heat maps load straight from the AFL's site. Switched off (2 Jan 2027) until the legal check says they're fine to show.
// Turn back on here: every heat map on the site goes through this.
import { aflSized } from '@/lib/photos';

export const SHOW_HEAT_MAPS: boolean = false;
export const heatMapUrl = (season: number, matchId: string | null | undefined, playerNo: string | null | undefined, width = 480): string | null =>
  SHOW_HEAT_MAPS && matchId && playerNo ? aflSized(`https://s.afl.com.au/heatmaps/${season}/match-${matchId}-${playerNo}.png`, width) : null;

// Players like him: the closest five on the same line by what they do in a game (each stat measured in standard
// deviations across the line), with their average and value, so a cheaper version of the same player is easy to spot.
import type { Box, Line, PlayerRow } from '@/lib/ratings';

const KEYS: (keyof Box)[] = ['k', 'h', 'm', 't', 'cp', 'cl', 'mg', 'it', 'r5', 'i5', 'mi5', 'cba', 'g', 'ho'];
const MIN_GAMES = 8;
export interface Similar { id: number; name: string; club: string | null; owner: string | null; avg: number; value: number }

export function similarPlayers(p: PlayerRow, all: PlayerRow[], rates: Map<number, number>, lineOf: (q: PlayerRow) => Line, ownerOf: (t: number | null) => string | null): { rows: Similar[]; pick: Similar | null } {
  const line = lineOf(p);
  if (!p.box || (p.box.gm ?? 0) < MIN_GAMES) return { rows: [], pick: null };
  const pool = all.filter((q) => q.box && (q.box.gm ?? 0) >= MIN_GAMES && q.average != null && !q.list_status && lineOf(q) === line);
  const sd = KEYS.map((k) => {
    const v = pool.map((q) => Number(q.box![k] ?? 0)), m = v.reduce((a, b) => a + b, 0) / (v.length || 1);
    return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length || 1));
  });
  const dist = (q: PlayerRow) => KEYS.reduce((t, k, i) => (sd[i] ? t + ((Number(q.box![k] ?? 0) - Number(p.box![k] ?? 0)) / sd[i]) ** 2 : t), 0);
  const rows = pool.filter((q) => q.id !== p.id).map((q) => ({ q, d: dist(q) })).sort((a, b) => a.d - b.d).slice(0, 5)
    .map(({ q }) => ({ id: q.id, name: q.full_name ?? q.name, club: q.afl_club, owner: ownerOf(q.team_id), avg: q.average!, value: rates.get(q.id) ?? 10 }))
    .sort((a, b) => b.avg - a.avg);
  // The one worth chasing: scores within 8% of him for clearly less.
  const mine = rates.get(p.id) ?? 0;
  const pick = rows.filter((r) => r.avg >= (p.average ?? 0) * 0.92 && mine - r.value >= 5).sort((a, b) => a.value - b.value)[0] ?? null;
  return { rows, pick };
}

'use server';
import { getContracts, yearsLeft } from '@/lib/contracts';
import type { GuideClub } from '@/lib/guide';

/** The signed-in coach's contracts, cap and KT for the guide popup. Null for guests and leagues without contracts yet. */
export async function guideClub(): Promise<GuideClub | null> {
  try {
    const d = await getContracts();
    const s = d.settings, t = d.me && !d.me.is_guest ? d.me.team_id : null;
    const club = t ? d.clubs.get(t) : null;
    if (!s || !d.ready || !t || !club) return null;
    const name = (id: number) => d.players.get(id)?.full_name ?? d.players.get(id)?.name ?? 'Player';
    const rate = (id: number) => d.rates.get(id) ?? 0;
    const mine = d.active.filter((c) => c.team_id === t);
    const signed = new Set(mine.map((c) => c.player_id));
    const ext = new Set(d.pending.filter((c) => c.team_id === t).map((c) => c.player_id));
    // The bargain: the longest deal paying furthest under his value now.
    const best = mine.filter((c) => !c.rookie && yearsLeft(s, c) > 1).sort((a, b) => (rate(b.player_id) - b.salary_k) - (rate(a.player_id) - a.salary_k))[0];
    return {
      name: club.team.name, salary: club.salary, cap: s.season_cap_k, keeperCap: club.keeperCapNow, kept: club.keptNow, bank: club.bank,
      best: best && rate(best.player_id) > best.salary_k ? { name: name(best.player_id), salary: best.salary_k, value: rate(best.player_id), years: yearsLeft(s, best) } : null,
      expiring: mine.filter((c) => c.end_season <= s.season && !ext.has(c.player_id)).map((c) => ({ id: c.player_id, name: name(c.player_id), value: rate(c.player_id) })).sort((a, b) => b.value - a.value).slice(0, 4),
      unsigned: [...club.list].filter((id) => !signed.has(id)).length,
    };
  } catch { return null; }
}

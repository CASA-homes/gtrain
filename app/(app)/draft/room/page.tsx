import { redirect } from 'next/navigation';
import { DraftRoom } from '@/components/draft/DraftRoom';
import { getLeague, getMe } from '@/lib/data';
import { loadRoomState, roomPool, roomTeams , contractedForDraft } from '@/lib/draft-room-data';
import { getContracts } from '@/lib/contracts';

export const metadata = { title: 'Draft Room' };
export const dynamic = 'force-dynamic';

export default async function DraftRoomPage() {
  const me = await getMe();
  if (!me) redirect('/');
  const [league, { ready, state }] = await Promise.all([getLeague(), loadRoomState()]);
  const kept = await contractedForDraft();
  // Cap check for draft day: kept salary per club (draftees excluded) and the draft day prices.
  const kc = await getContracts().catch(() => null);
  const ks = kc?.settings;
  const cap = ks && kc?.ready ? { cap: ks.season_cap_k, season: ks.season, r: [ks.draft_r1_k ?? 30, ks.draft_r2_k ?? 20, ks.draft_r3_k ?? 10] as [number, number, number], rookiePct: ks.rookie_pct ?? 50,
    kept: Object.fromEntries([...kc.clubs.values()].map((c) => [c.team.id, c.keptSalary])) as Record<number, number> } : null;
  const teams = roomTeams(league, kept);
  const mine = teams.find((t) => t.id === me.team_id);
  const first = (me.display_name ?? mine?.coach ?? 'coach').split(' ')[0];
  return (
    <div style={{ padding: '12px max(12px, env(safe-area-inset-left))' }}>
      <DraftRoom teams={teams} pool={roomPool(league, kept)} initial={state} ready={ready}
        me={{ team_id: mine ? me.team_id : null, is_commish: me.is_commish, first }} cap={cap} />
    </div>
  );
}

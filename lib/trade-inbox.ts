import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';

export type TradeWaiting = { id: string; from: number; kind: 'proposed' | 'countered'; at: string };

/** Live trades: offers and counters waiting on this club's answer, and (for the commish) deals ready to approve. */
export const getTradeInbox = cache(async (teamId: number): Promise<{ waiting: TradeWaiting[]; agreed: string[] }> => {
  const supabase = await createClient();
  const { data } = await supabase.from('desks')
    .select('id, status, desk_teams(team_id, accepted), desk_events(team_id, kind, created_at)').in('status', ['open', 'agreed']);
  const waiting: TradeWaiting[] = [];
  const agreed: string[] = [];
  for (const d of (data ?? []) as { id: string; status: string; desk_teams: { team_id: number; accepted: boolean }[]; desk_events: { team_id: number; kind: string; created_at: string }[] }[]) {
    if (d.status === 'agreed') { agreed.push(d.id); continue; }
    const me = d.desk_teams.find((t) => t.team_id === teamId);
    if (!me || me.accepted) continue;
    const last = d.desk_events.filter((e) => e.kind === 'proposed' || e.kind === 'countered').sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1);
    if (last && last.team_id !== teamId) waiting.push({ id: d.id, from: last.team_id, kind: last.kind as TradeWaiting['kind'], at: last.created_at });
  }
  return { waiting: waiting.sort((a, b) => b.at.localeCompare(a.at)), agreed };
});

// Club news: the coach's inbox. Messages from club staff, built from what's waiting on the club right now:
// the List Manager (contracts, cap, the contracted limit), the Trade desk (clauses paid, offers, trades waiting on
// the commish), the Head Scout (the next pick) and the League office (latest contract moves). Four show; the rest
// open in a popup. Other clubs' pages show only the League office.
import { getContracts, kt, moneyK } from '@/lib/contracts';
import { keeperSpots } from '@/lib/keepers';
import { createClient } from '@/lib/supabase/server';
import { getTradeInbox } from '@/lib/trade-inbox';
import { ClubInbox, type InboxMsg } from './ClubInbox';
import './news.css';

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `${Math.max(1, m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};
const KIND: Record<string, string> = { clause: 'Clause paid', match: 'Matched', free_agent: 'Signed', release: 'Released', extension: 'Extended', auction: 'Auction', tier: 'Clause', deficit: 'Deficit', draft: 'Draft', pending: 'Mid-season', seed: 'League' };
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Australia/Perth' });

export async function ClubNews({ teamId, mine, scout, listingOffers }: {
  teamId: number; mine: boolean; scout?: { pick: number; text: string } | null;
  listingOffers?: { id: number; name: string; offers: number }[];
}) {
  const d = await getContracts();
  const s = d.settings;
  const club = d.clubs.get(teamId);
  const base = `/clubhouse/${teamId}`;
  const msgs: InboxMsg[] = [];
  const name = (pid: number | null) => (pid ? d.players.get(pid)?.name ?? 'A player' : '');
  const team = (id: number | null) => d.teams.find((t) => t.id === id)?.short_code ?? '—';

  // An offer or counter waiting on our answer tops the inbox.
  if (mine) for (const w of (await getTradeInbox(teamId)).waiting)
    msgs.push({ from: 'td', text: `${d.teams.find((t) => t.id === w.from)?.name ?? 'Another club'} ${w.kind === 'countered' ? 'countered our trade' : 'offered us a trade'}. Have a look and answer them.`, href: `/market/desk/${w.id}`, ago: ago(w.at), unread: true, urgent: true });
  if (mine && s && d.ready && club) {
    // Trade desk: a clause paid on one of ours is the most urgent thing in the inbox.
    for (const c of d.claims.filter((x) => x.status === 'pending' && x.seller_team === teamId))
      msgs.push({ from: 'td', text: `${team(c.buyer_team)} paid ${name(c.player_id)}'s release clause (${kt(c.price_kt)}). Keep him or let him go before the 48 hours are up.`, href: `${base}?view=contracts`, ago: ago(c.created_at), unread: true, urgent: true });
    // List Manager: the contracted limit, the keeper cap, final-year deals.
    const limit = keeperSpots(s);
    if (club.keptNow > limit) {
      const n = club.keptNow - limit;
      const when = s.setup_until ? (new Date(s.setup_until) > new Date() ? `before deadline day, ${fmtDay(s.setup_until)}` : 'now. Deadline day has passed and the commish has been told') : 'before deadline day';
      msgs.push({ from: 'lm', text: `We have ${club.keptNow} players contracted into ${s.season}, and the limit is ${limit}. Release or trade ${n} ${when}.`, href: `${base}?view=contracts`, unread: true, urgent: true });
    }
    const over = club.keptSalary - club.keeperCapNow;
    if (over > 0) msgs.push({ from: 'lm', text: `We're ${moneyK(over)} over the ${s.season} hard cap. Clear room by deadline day or the commish releases a player.`, href: `${base}?view=finances`, unread: true, urgent: over > (club.deficitUsed ? 0 : s.deficit_max_k) });
    const finalYear = d.active.filter((c) => c.team_id === teamId && c.end_season <= s.season && !d.pending.some((p) => p.player_id === c.player_id) && !d.pendingFa.has(c.player_id)).length;
    if (finalYear && !d.midseason) msgs.push({ from: 'lm', text: `${finalYear} player${finalYear === 1 ? ' is' : 's are'} in the final year of their contract. Re-sign before the mid-season window closes or they become free agents.`, href: `${base}?view=contracts`, unread: true });
    const faOffers = d.freeAgents.filter((f) => f.kind === 'pending' && f.ex_team === teamId && f.offers > 0);
    if (faOffers.length) msgs.push({ from: 'td', text: `${faOffers.reduce((t, f) => t + f.offers, 0)} offers have come in for our pending free agents.`, href: `${base}?view=contracts`, unread: true });
  }
  if (mine) {
    for (const l of listingOffers ?? []) if (l.offers > 0)
      msgs.push({ from: 'td', text: `${l.offers} offer${l.offers === 1 ? '' : 's'} on ${l.name}. Have a look on the trade market.`, href: `/market/${l.id}`, unread: true });
    const supabase = await createClient();
    const { data: trades } = await supabase.from('trades').select('id, team_a, team_b, created_at').eq('status', 'proposed').or(`team_a.eq.${teamId},team_b.eq.${teamId}`);
    for (const t of trades ?? []) {
      const other = t.team_a === teamId ? t.team_b : t.team_a;
      msgs.push({ from: 'td', text: `Our trade with ${d.teams.find((x) => x.id === other)?.name ?? 'another club'} is waiting on the commish.`, href: '/market', ago: ago(t.created_at) });
    }
    if (scout) msgs.push({ from: 'sc', text: `Pick #${scout.pick}: ${scout.text}`, href: `${base}?view=picks` });
  }
  if (d.ready) {
    for (const t of d.transfers.filter((x) => x.from_team === teamId || x.to_team === teamId || x.kind === 'pending' || x.kind === 'draft').slice(0, 8)) {
      const who = t.player_id ? name(t.player_id) : '';
      const move = t.player_id && t.from_team && t.to_team && t.from_team !== t.to_team ? ` ${team(t.from_team)} → ${team(t.to_team)}` : '';
      msgs.push({ from: 'lo', text: `${KIND[t.kind] ?? t.kind}: ${who}${move}${t.note ? `${who ? '. ' : ''}${t.note}` : ''}`, href: `${base}?view=contracts`, ago: ago(t.created_at) });
    }
  }
  if (!msgs.length) msgs.push({ from: 'lo', text: mine ? 'Nothing waiting on you. Staff messages about contracts, trades and the draft land here.' : 'No club news yet.' });
  return <ClubInbox msgs={msgs} />;
}

// League economy: the stock market switch, where the league bank's KT came from, the end-of-season payout and the
// season top-up, with a preview of what every club gets. Every coach can see it; only the commish can change it.
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getMe } from '@/lib/data';
import { SubHead } from '@/components/LeagueSubpage';
import { getLeagueName, leagueTitle } from '@/lib/league-name';
import { Economy, type EconomyData } from '@/components/league/Economy';
import '@/components/contracts/contracts.css';
import '@/components/league/economy.css';

export const dynamic = 'force-dynamic';

export default async function EconomyPage() {
  const me = await getMe();
  if (!me) redirect('/auth/login');
  const supabase = await createClient();
  const [{ data, error }, leagueName] = await Promise.all([supabase.rpc('kc_economy'), getLeagueName()]);
  // Once the season is paid out, show what each club actually got (paid bank_prizes rows ref 'payout:<season>:<part>:<team>').
  const season = (data as EconomyData | null)?.season;
  const paid = season && (data as EconomyData).paid_out
    ? ((await supabase.from('bank_prizes').select('team_id, kt, ref').like('ref', `payout:${season}:%`).eq('status', 'paid')).data ?? [])
        .map((r) => ({ team: r.team_id as number, part: String(r.ref).split(':')[2], kt: r.kt as number }))
    : [];
  return (
    <div className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <SubHead eyebrow={leagueTitle(leagueName)} title="League economy" sub="Where every KT comes from and where it goes: the stock market, the league bank, the season payout and the top-up." />
      {error || !data ? <p className="muted">The league economy isn’t set up for this league yet.</p> : <Economy d={data as EconomyData} commish={!!me.is_commish} paid={paid} />}
    </div>
  );
}

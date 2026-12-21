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
  const [{ data, error }, leagueName] = await Promise.all([(await createClient()).rpc('kc_economy'), getLeagueName()]);
  return (
    <div className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <SubHead eyebrow={leagueTitle(leagueName)} title="League economy" sub="Where every KT comes from and where it goes: the stock market, the league bank, the season payout and the top-up." />
      {error || !data ? <p className="muted">The league economy isn’t set up for this league yet.</p> : <Economy d={data as EconomyData} commish={!!me.is_commish} />}
    </div>
  );
}

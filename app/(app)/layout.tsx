import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Nav } from '@/components/Nav';
import { InfoAutoClose } from '@/components/InfoAutoClose';
import { WelcomeCoach } from '@/components/setup/WelcomeCoach';
import { getLeague, getMe } from '@/lib/data';
import { createClient, currentLeagueId } from '@/lib/supabase/server';
import { getPlan, isSiteAdmin } from '@/lib/plan';
import { PlanProvider } from '@/components/PlanContext';
import { getHoloWeek } from '@/lib/holo-server';
import { getTradeInbox } from '@/lib/trade-inbox';
import { TradeWatch } from '@/components/TradeWatch';
import { PushPrompt } from '@/components/PushToggle';
import { DemoGuide } from '@/components/demo/DemoGuide';
import { getDemoGuide, type DemoSettings } from '@/lib/demo';
import { Tutorial } from '@/components/guide/Tutorial';
import { Guide } from '@/components/guide/Guide';
import { guideRules } from '@/lib/guide';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) redirect('/');
  const supabase = await createClient();
  const lid = await currentLeagueId();
  // While a new league's coaches pick their squads, every page points them (and the commish) at squad setup.
  const [{ teams }, { data: lq }, lgQ, siteAdmin, todoQ, trades, { data: kcRules }] = await Promise.all([getLeague(), supabase.rpc('my_leagues'),
    lid !== 1 && !me.is_guest ? supabase.from('leagues').select('setup_mode, squads_locked_at, settings').eq('id', lid).maybeSingle() : Promise.resolve({ data: null }), isSiteAdmin(),
    me.is_commish ? supabase.rpc('commish_todo') : Promise.resolve({ data: [] }), me.is_guest ? null : getTradeInbox(me.team_id),
    supabase.from('kc_settings').select('*').eq('league_id', lid).maybeSingle()]);
  const rules = guideRules(kcRules);
  // The red dot: offers waiting on this club first, then (commish) deals to approve and everything in commish_todo.
  const waiting = trades?.waiting ?? [];
  const agreed = me.is_commish ? trades?.agreed ?? [] : [];
  const todo = [
    ...waiting.map((w) => ({ kind: `trade-${w.id}`, n: 1, label: `${teams.find((t) => t.id === w.from)?.name ?? 'A club'} ${w.kind === 'countered' ? 'countered your trade' : 'offered you a trade'}`, href: `/market/desk/${w.id}` })),
    ...(agreed.length ? [{ kind: 'agreed', n: agreed.length, label: `${agreed.length} trade${agreed.length === 1 ? '' : 's'} to approve`, href: agreed.length === 1 ? `/market/desk/${agreed[0]}` : '/market/desk' }] : []),
    ...((todoQ.data ?? []) as { kind: string; n: number; label: string; href: string }[]),
  ];
  const lg = lgQ.data as { setup_mode?: string | null; squads_locked_at?: string | null; settings?: { demo?: DemoSettings } | null } | null;
  // A demo league: the guide walks the visitor through a clause sale and a buy.
  const demo = lg?.settings?.demo && me.team_id ? await getDemoGuide(me.team_id, lg.settings.demo) : null;
  const anon = demo ? !!(await supabase.auth.getClaims()).data?.claims?.is_anonymous : false;
  const picking = lg?.setup_mode === 'picks' && !lg.squads_locked_at;
  // A coach picking their squad: where they're at, for the banner and the first-visit welcome.
  const { data: mySetup } = picking && !me.is_commish && !me.is_guest && me.team_id
    ? await supabase.from('squad_setup').select('status').eq('team_id', me.team_id).maybeSingle() : { data: null };
  const myStatus = (mySetup as { status?: string } | null)?.status ?? 'picking';
  const { data: kcs } = picking && !me.is_commish ? await supabase.from('kc_settings').select('list_size').maybeSingle() : { data: null };
  const leagues = ((lq ?? []) as { id: number; name: string; is_commish: boolean }[]).map((l) => ({ id: l.id, name: l.name, is_commish: l.is_commish }));
  const mine = teams.find((t) => t.id === me.team_id);
  const [plan, holo] = await Promise.all([getPlan(), getHoloWeek()]);
  return (
    <PlanProvider premium={plan.isPro} holo={holo.map}>
      <Nav myTeamId={me.team_id} shortCode={me.is_guest ? 'G' : mine?.short_code ?? '?'} guest={!!me.is_guest} logo={mine?.logo_url ?? null} leagues={leagues} leagueId={lid} siteAdmin={siteAdmin} todo={todo} trades={waiting.length + agreed.length} />
      {!me.is_guest && <TradeWatch leagueId={lid} />}
      <InfoAutoClose />
      <main className="page">
        {picking && (
          <p className="su-prompt">
            <span>{me.is_commish ? 'Coaches are picking their squads.' : myStatus === 'approved' ? 'Your squad is signed off. The rest of the league is still picking.' : myStatus === 'submitted' ? 'Your squad is with the commish for review.' : 'Squads are being picked. Tick yours off the AFL list, then submit it for the commish to review.'}</span>
            <Link href="/league/setup">{me.is_commish ? 'Squad board →' : myStatus === 'picking' ? 'Pick your squad →' : 'View your squad →'}</Link>
          </p>
        )}
        {!demo && !me.is_guest && <PushPrompt />}
        {children}
      </main>
      {/* The start-of-game tutorial opens once by itself, unless the coach is being sent to pick a squad first. */}
      <Guide rules={rules} teamId={me.is_guest ? null : me.team_id} />
      <Tutorial rules={rules} club={me.is_guest ? null : mine?.name ?? null} auto={!me.is_guest && !(picking && !me.is_commish && myStatus === 'picking')} />
      {demo && <span hidden data-demo-league />}
      {demo && <DemoGuide g={demo} anon={anon} />}
      {picking && !me.is_commish && !me.is_guest && myStatus === 'picking' && (
        <WelcomeCoach leagueId={lid} leagueName={leagues.find((l) => l.id === lid)?.name ?? 'your league'} club={mine?.name ?? null} listSize={(kcs as { list_size?: number } | null)?.list_size ?? 33} />
      )}
    </PlanProvider>
  );
}

import Link from 'next/link';
import { TourVideo } from '@/components/landing/TourVideo';
import { Gate, GateLink } from '@/components/landing/Gate';
import { KeeperMark, KeeperWordmark } from '@/components/KeeperMark';
import { CardFan, type FanData, type HeatGame } from '@/components/landing/CardFan';
import { getMe } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { AFL_LANDING_2026 } from '@/lib/afl-landing-2026';
import { DRAFT_2026_DONE } from '@/lib/phantom-2026';
import LEAGUE from '@/data/league.json';
import GAMES from '@/lib/player-games.json';
import CRYSTAL from '@/lib/crystal-ball.json';
import PROFILES from '@/lib/draft-profiles-2026.json';
import '@/components/landing/landing.css';

export const dynamic = 'force-dynamic';

const ANDERSON = 'CD_I1009199';

function fanData(): FanData {
  const g = (GAMES as unknown as { players: Record<string, { g: (string | number | null)[][] }> }).players[ANDERSON]?.g ?? [];
  const games: HeatGame[] = g.map((x) => ({ round: Number(x[0]), opp: String(x[1] ?? ''), score: Number(x[3]), tog: x[4] == null ? null : Number(x[4]), heat: (x[14] as string | null) ?? null }));
  const reg = games.filter((x) => x.round <= 24);
  const pros = (CRYSTAL as unknown as { prospects: { name: string; boards: Record<string, number>; height: number; traits: string[]; flags: string[]; chance: number }[] }).prospects.find((p) => p.name === 'Ethan Drever');
  const prof = (PROFILES as unknown as { name: string; games?: { max: number; seasons: { label: string; avg: number }[] } }[]).find((p) => p.name === 'Ethan Drever');
  const land = AFL_LANDING_2026['Ethan Drever'];
  return {
    anderson: { avg: reg.length ? reg.reduce((a, x) => a + x.score, 0) / reg.length : 0, playerNo: ANDERSON.replace('CD_I', ''), games },
    honours: LEAGUE.honour_roll.map((h) => ({ year: h.year, premier: h.premier, spoon: h.spoon ?? null, medal: h.medal ?? null })),
    drever: {
      height: pros?.height ?? 188, avg: prof?.games?.seasons[0]?.avg ?? 108.6, best: prof?.games?.max ?? 148,
      boards: [['Twomey', pros?.boards.tw ?? 4], ['Rookie Me', pros?.boards.rm ?? 7], ['Zero Hanger', pros?.boards.zh ?? 3]],
      traits: ['Contested / inside', 'Athleticism', 'Speed'], flag: 'Kicking', chance: pros?.chance ?? 62,
      landing: land ? `${DRAFT_2026_DONE ? 'pick' : 'proj. pick'} ${land.pick}${land.club ? `, ${land.club}` : ''}` : 'top-5 prospect',
    },
  };
}

const WIRE = (() => {
  const [last] = LEAGUE.honour_roll;
  return [
    `${last.year} premiers: ${last.premier}`, `${last.year} runners-up: ${last.runner_up}`, last.medal ? `${last.year} league medal: ${last.medal}` : null,
    `Wooden spoon ${last.year}: ${last.spoon}`, 'Knockout Cup winners take a round 2 pick into next year’s draft', 'Future picks tradeable through 2028',
    'Ethan Drever went pick 2 to Essendon in the AFL draft', '18 keepers a club, the 18th must be a rookie', 'Every keeper on a contract under a $1.25M cap', 'Deadline day: the mid-season window opens clauses and free agency',
  ].filter(Boolean) as string[];
})();

// Keeper market ribbon: market value and change this season (illustrative).
const TAPE: [string, string, string][] = [
  ['HALL', '$93k', '+38'], ['GARCIA', '$66k', '+843'], ['SMITH', '$145k', '+6'], ['DAICOS', '$162k', '+11'], ['WILSON', '$49k', '+250'],
  ['ANDERSON', '$97k', '+4'], ['ENGLISH', '$46k', '-8'], ['RANKINE', '$84k', '+9'], ['WHITFIELD', '$65k', '-14'], ['SHEEZEL', '$128k', '+19'],
];

export default async function Landing({ searchParams }: { searchParams: Promise<{ error?: string; start?: string }> }) {
  const [me, sp] = await Promise.all([getMe(), searchParams]);
  // Signed in but not in a league yet (joined by code, waiting for the commish).
  type Joining = { league: string; club: string | null; status: string; code: string };
  let joining: Joining[] | null = null as Joining[] | null;
  let signedAs: string | null = null;
  let myLeagues: { id: number; name: string }[] = [];
  if (!me) {
    const sb = await createClient();
    const { data: cl } = await sb.auth.getClaims();
    if (cl?.claims?.sub) {
      joining = ((await sb.rpc('my_join_status')).data ?? []) as Joining[];
      signedAs = (cl.claims.email as string | undefined) ?? null;
      myLeagues = ((await sb.rpc('my_leagues')).data ?? []) as { id: number; name: string }[];
    }
  }
  return (
    <main className="kl">
      <header className="kl-ribbon">
        <div className="kl-lock"><KeeperMark size={36} /><KeeperWordmark /></div>
        <span className="kl-eyebrow">The all-in-one AFL keeper league platform</span>
        <nav className="kl-nav">
          {me ? <Link href="/live" className="kl-btn sm">Enter Matchday</Link> : joining ? (
            <form action="/auth/signout" method="post"><button type="submit" className="kl-link strong">Sign out</button></form>
          ) : (
            <><GateLink to="login" className="kl-link strong">Log in</GateLink><GateLink to="signup" className="kl-btn sm">Sign up</GateLink></>
          )}
        </nav>
      </header>
      <div className="kl-tape" aria-label="Keeper market"><div className="kl-tape-in">{[...TAPE, ...TAPE].map(([n, v, c], i) => (
        <span key={i}><b>{n}</b>{v}<em className={c.startsWith('-') ? 'dn' : 'up'}>{c.startsWith('-') ? '▼' : '▲'} {c.replace(/^[-+]/, '')}%</em></span>
      ))}</div></div>
      <section className="kl-left">
        <div className="kl-mid">
        <h1 className="kl-hl">The home of your<br /><b>AFL keeper league.</b></h1>
        <ul className="kl-sell">
          <li><b>Own the market</b> buy low, sell high</li>
          <li><b>Contracts &amp; signings</b> sign, extend, match</li>
          <li><b>A real salary cap</b> 17 + 1 under it</li>
          <li><b>Deadline day</b> the mid-season window</li>
          <li><b>Trade anything</b> players, picks, <i className="kl-kt">KT</i></li>
        </ul>
        </div>
        <div className="kl-bottom">
        <p className="kl-slogan">Keep your stars. <b>Build your dynasty.</b></p>
        <TourVideo />
        <div className="kl-form">
          {me ? (
            <Link href="/live" className="kl-enter">
              Enter Matchday
              <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10 H15 M11 6 L15 10 L11 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
          ) : joining && myLeagues.length ? (
            <div className="kl-gate">
              <div className="kl-soon"><b>Welcome back.</b> Pick a league to open.</div>
              {myLeagues.map((l) => <a key={l.id} href={`/auth/enter?l=${l.id}`} className="kl-btn">{l.name}</a>)}
              <p className="kl-note"><Link href="/start">Start another league</Link> · <form action="/auth/signout" method="post" style={{ display: 'inline' }}><button type="submit" className="kl-link">Sign out</button></form></p>
            </div>
          ) : joining ? (
            <div className="kl-gate">
              {joining.length
                ? joining.slice(0, 1).map((j) => (
                    <div key={j.code} className="kl-soon">
                      {j.status === 'pending' ? <><b>Waiting for your commish.</b> You’ve asked to join {j.league}{j.club ? ` as ${j.club}` : ''}. You’ll get in as soon as they approve.</>
                        : j.status === 'declined' ? <><b>Your request to join {j.league} wasn’t approved.</b> Check with your commish, then open their invite link again.</>
                        : <><b>You’re approved.</b> <Link href="/clubhouse">Go to your clubhouse</Link></>}
                    </div>
                  ))
                : <div className="kl-soon"><b>{signedAs ? <>You’re signed in as {signedAs}.</> : 'You’re signed in.'}</b> That email isn’t in a league yet. Open your commish’s invite link, start your own league, or sign out and use another email.</div>}
              <Link href="/start" className="kl-btn">Start your own league</Link>
              <form action="/auth/signout" method="post"><button type="submit" className="kl-btn ghost" style={{ width: '100%' }}>Sign out and use another email</button></form>
              <a href="/auth/demo" className="kl-demo">Just looking? <b>Try the demo league →</b></a>
            </div>
          ) : <><Gate linkError={sp.error === 'link'} start={sp.start === '1'} /><a href="/auth/demo" className="kl-demo">Just looking? <b>Try the demo league →</b></a></>}
        </div>
        </div>
      </section>
      <section className="kl-right">
        <CardFan data={fanData()} />
      </section>
      <div className="kl-wire" aria-hidden="true"><b>League wire</b><div className="kl-tk">{[...WIRE, ...WIRE].map((n, i) => <span key={i}>{n}</span>)}</div></div>
    </main>
  );
}

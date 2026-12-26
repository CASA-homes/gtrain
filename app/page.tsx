import type { Viewport } from 'next';
import Link from 'next/link';
import { TourVideo } from '@/components/landing/TourVideo';
import { Gate, GateLink } from '@/components/landing/Gate';
import { KeeperMark, KeeperWordmark } from '@/components/KeeperMark';
import { Portrait } from '@/components/Portrait';
import { getMe } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import market from '@/lib/landing-market.json';
import '@/components/landing/landing.css';
import '@/components/landing/home.css';

export const dynamic = 'force-dynamic';

// Sage status bar on phones, to match the top of the page.
export const viewport: Viewport = { themeColor: '#2f5d46', width: 'device-width', initialScale: 1 };

const WIRE = [
  'Free for 2027: set up your league in about two minutes', 'Every league sets its own salary cap', 'Contracts from one to five years, with release clauses',
  'Knockout Cup, Survivor and weekly games built in', 'Deadline day: the mid-season window opens clauses and free agency', 'Ethan Drever went pick 2 to Essendon in the AFL draft',
];
const STEPS = [
  ['Start your league', 'Set your cap, list size and contract rules'], ['Draft and sign', 'Draft, then lock players on contracts up to five years'], ['Work the market', 'Trade players and picks. Deadline day decides seasons'],
];
// The example squad: the demo league's club at the end of 2026.
const CLUB_STATS = [['Power rank', '#1'], ['Squad value', '$1.49M'], ['Contracted', '13 of 18'], ['Salary 2027', '$948k']];
const CLUB: Record<string, string> = { STK: 'St Kilda', ADE: 'Adelaide', GCS: 'Gold Coast', GEE: 'Geelong', CAR: 'Carlton', WBD: 'W. Bulldogs' };

const tone = (n: number) => (n >= 120 ? 't4' : n >= 100 ? 't3' : n >= 70 ? 't2' : 't1');

/** His real price after every game of the season (lib/landing-market.json), drawn to its own range. */
function PriceLine({ pts, name, start, value }: { pts: number[]; name: string; start: number; value: number }) {
  const lo = Math.min(...pts), span = Math.max(...pts) - lo || 1;
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${(3 + (i / (pts.length - 1)) * 128).toFixed(1)} ${(35 - ((v - lo) / span) * 30).toFixed(1)}`).join(' ');
  const [x, y] = d.slice(d.lastIndexOf('L') + 1).split(' ');
  return (
    <svg viewBox="0 0 136 40" className={value >= start ? 'up' : 'dn'} role="img" aria-label={`${name}'s price over 2026, from $${start}k to $${value}k`}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x} cy={y} r="3.6" fill="currentColor" />
    </svg>
  );
}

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
    <main className="hp">
      <div className="hp-top">
        <div className="hp-in">
          <header className="hp-bar">
            <div className="hp-lock"><KeeperMark size={34} /><KeeperWordmark /></div>
            <nav className="hp-nav">
              <TourVideo className="hp-link wide" />
              {me ? <Link href="/clubhouse" className="hp-btn sm">Enter Clubhouse</Link> : joining ? (
                <form action="/auth/signout" method="post"><button type="submit" className="hp-link">Sign out</button></form>
              ) : (
                <><GateLink to="login" className="hp-link">Log in</GateLink><GateLink to="signup" className="hp-btn sm">Sign up</GateLink></>
              )}
            </nav>
          </header>
          <div className="hp-hero">
            <div className="hp-copy">
              <h1>The keeper league with a market</h1>
              <p>Salary cap meets keeper league. Every player in your league has a price that moves with form, all season. Sign them, keep them, trade them.</p>
              <div id="sign-in" className="hp-gate">
                {me ? (
                  <Link href="/clubhouse" className="hp-btn">Enter Clubhouse</Link>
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
                ) : <Gate linkError={sp.error === 'link'} start={sp.start === '1'} />}
              </div>
              <TourVideo className="hp-link phone" />
            </div>
            {/* The goalposts from the logo, standing on the squad table. */}
            <div className="hp-posts" aria-hidden="true">
              <svg viewBox="0 0 480 680" preserveAspectRatio="xMidYMin slice"><g fill="#f4f6f1"><rect x="10" y="200" width="52" height="700" /><rect x="128" width="52" height="900" /><rect x="300" width="52" height="900" /><rect x="418" y="200" width="52" height="700" /></g><circle cx="240" cy="80" r="34" fill="#d9b566" /></svg>
            </div>
          </div>
          <section className="hp-squad" aria-label="An example club">
            <div className="hp-club"><h2>Your club</h2><dl>{CLUB_STATS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
            <table>
              <thead><tr><th colSpan={2}>Player</th><th className="avg">Average</th><th className="wide l5">Last five</th><th className="pl">Price in {market.season}</th><th className="num">Value</th><th className="num wide">Change</th></tr></thead>
              <tbody>{market.players.map((p) => {
                const change = <span className={p.change >= 0 ? 'up' : 'dn'}>{p.change >= 0 ? '+' : '−'}{Math.abs(p.change)}%</span>;
                return (
                  <tr key={p.name}>
                    <td className="pic"><Portrait club={p.club} size={40} label={CLUB[p.club]} /></td>
                    <td className="who"><b>{p.short}</b><small>{CLUB[p.club]}<span className="wide"> · {p.pos}</span></small></td>
                    <td className="avg"><i className={p.avg >= 100 ? 't4' : p.avg >= 90 ? 't3' : 't2'}>{p.avg.toFixed(1)}</i></td>
                    <td className="wide l5"><div>{p.last5.map((n, i) => <i key={i} className={tone(n)}>{n}</i>)}</div></td>
                    <td className="pl"><PriceLine pts={p.pts} name={p.name} start={p.start} value={p.value} /></td>
                    <td className="num val"><b>${p.value}k</b><small className="phone">{change}</small></td>
                    <td className="num wide chg">{change}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </section>
        </div>
      </div>
      <div className="hp-in">
        <section className="hp-steps">{STEPS.map(([h, t], i) => <div key={h}><b aria-hidden="true">{i + 1}</b><div><h2>{h}</h2><p>{t}</p></div></div>)}</section>
        <section className="hp-wire"><h2>League wire</h2><ul>{WIRE.map((n) => <li key={n}>{n}</li>)}</ul></section>
        <footer className="hp-foot">
          {!me && !joining && <p>Got an invite from your commish? <GateLink to="signup">Sign up</GateLink> with that email to set your password</p>}
          <nav><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/help">Help</Link></nav>
        </footer>
      </div>
    </main>
  );
}

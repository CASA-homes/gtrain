import Link from 'next/link';
import { TourVideo } from '@/components/landing/TourVideo';
import { Gate, GateLink } from '@/components/landing/Gate';
import { KeeperMark, KeeperWordmark } from '@/components/KeeperMark';
import { Portrait } from '@/components/Portrait';
import { getMe } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import '@/components/landing/landing.css';

export const dynamic = 'force-dynamic';

// Ticker along the bottom: news for every visitor, not one league's results.
const WIRE = [
  'Free for 2027: set up your league in about two minutes', 'Biggest riser of 2026: Hugo Garcia, $20k to $54k', 'Max Hall more than doubled in value in 2026',
  'Ethan Drever went pick 2 to Essendon in the AFL draft', 'Contracts from one to five years, with release clauses', 'Every league sets its own salary cap',
  'Trade players and picks', 'Knockout Cup, Survivor and weekly games built in', 'Deadline day: the mid-season window opens clauses and free agency',
];

// Keeper market ribbon: market value now and the change across the 2026 season (G-Train values, Dec 2026).
// The market board: full name and AFL club for each tape entry.
const BOARD: Record<string, [string, string]> = {
  GARCIA: ['Hugo Garcia', 'STK'], HALL: ['Max Hall', 'STK'], WORNER: ['Karl Worner', 'FRE'], SMITH: ['Bailey Smith', 'GEE'], DAICOS: ['Nick Daicos', 'COL'],
  WILSON: ['Darcy Wilson', 'STK'], RANKINE: ['Izak Rankine', 'ADE'], SHEEZEL: ['Harry Sheezel', 'NTH'], ENGLISH: ['Tim English', 'WBD'], MCCLUGGAGE: ['Hugh McCluggage', 'BRL'],
};
const BOARD_ROWS = ['GARCIA', 'HALL', 'WORNER', 'WILSON', 'RANKINE', 'SMITH', 'ENGLISH', 'MCCLUGGAGE'];
const TAPE: [string, string, string][] = [
  ['GARCIA', '$54k', '+174'], ['HALL', '$59k', '+147'], ['WORNER', '$36k', '+113'], ['SMITH', '$95k', '+8'], ['DAICOS', '$92k', '+6'],
  ['WILSON', '$44k', '+70'], ['RANKINE', '$74k', '+42'], ['SHEEZEL', '$94k', '+7'], ['ENGLISH', '$65k', '-26'], ['MCCLUGGAGE', '$51k', '-36'],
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
          {me ? <Link href="/clubhouse" className="kl-btn sm">Enter Clubhouse</Link> : joining ? (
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
        <span className="kl-kick">Salary cap meets keeper league</span>
        <h1 className="kl-hl">The keeper league<br /><b>with a market.</b></h1>
        <p className="kl-sub">Every player in your league has a price. It moves with form, all season. Sign them, keep them, trade them, and watch your list value climb.</p>
        </div>
        <div className="kl-bottom">
        <TourVideo />
        <div className="kl-form">
          {me ? (
            <Link href="/clubhouse" className="kl-enter">
              Enter Clubhouse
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
        <div className="kl-board" aria-label="Keeper market, 2026 season">
          <div className="kl-bh"><span>Keeper market</span><span>2026 season · value · change</span></div>
          {BOARD_ROWS.map((k) => { const t = TAPE.find((x) => x[0] === k)!; const [name, club] = BOARD[k]; const dn = t[2].startsWith('-'); return (
            <div key={k} className="kl-br2">
              <Portrait club={club} size={26} label={club} />
              <span className="nm">{name}</span>
              <span className="v">{t[1]}</span>
              <span className={dn ? 'dn' : 'up'}>{dn ? '▼' : '▲'} {t[2].replace(/^[-+]/, '')}%</span>
              <svg className="sp" viewBox="0 0 60 18" aria-hidden="true"><polyline fill="none" stroke={dn ? '#ff7a5c' : '#4fd08a'} strokeWidth="2" points={dn ? '0,4 12,6 24,5 36,10 48,12 60,15' : '0,15 12,13 24,12 36,8 48,6 60,2'} /></svg>
            </div>
          ); })}
          <div className="kl-bf">Biggest riser: <b>Hugo Garcia</b>, $20k to $54k</div>
        </div>
      </section>
      <section className="kl-steps">
        <div><b>1</b><h3>Start your league</h3><p>Set your cap, list size and contract rules.</p></div>
        <div><b>2</b><h3>Draft and sign</h3><p>Draft, then lock players on contracts up to five years.</p></div>
        <div><b>3</b><h3>Work the market</h3><p>Trade players and picks. Deadline day decides seasons.</p></div>
      </section>
      <div className="kl-wire" aria-hidden="true"><b>League wire</b><div className="kl-tk">{[...WIRE, ...WIRE].map((n, i) => <span key={i}>{n}</span>)}</div></div>
    </main>
  );
}

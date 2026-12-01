'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { demoStep } from '@/app/actions/demo';
import type { DemoGuideData } from '@/lib/demo';
import { tourFor, tourSteps } from './tours';
import './demo.css';

const kt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;
const STEPS = ['welcome', 'sale', 'buy', 'explore'] as const;

function hoursLeft(iso: string) {
  const h = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 3600e3));
  return h <= 1 ? 'under an hour' : `${h} hours`;
}

export function DemoGuide({ g, anon }: { g: DemoGuideData; anon: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  // Page tours: the first visit to each main page gets a short walkthrough. Finished ones are remembered.
  const [done, setDone] = useState<string[]>(g.seen);
  useEffect(() => setDone((d) => [...new Set([...d, ...g.seen])]), [g.seen]);
  const key = tourFor(path, g.teamId);
  const steps = key && !done.includes(key) ? tourSteps(key, g) : null;
  const [ti, setTi] = useState(0);
  useEffect(() => setTi(0), [key]);
  const spot = steps?.[ti]?.spot;
  useEffect(() => {
    if (!spot) return;
    const el = document.querySelector(spot);
    if (!el) return;
    el.classList.add('dg-spot');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return () => el.classList.remove('dg-spot');
  }, [spot]);
  const finishTour = () => {
    if (!key) return;
    setDone((d) => [...d, key]);
    demoStep(`seen:${key}`).catch(() => { /* remembered locally for this visit */ });
  };
  const [err, setErr] = useState<string | null>(null);
  const [min, setMin] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { try { setMin(localStorage.getItem('khq-demo-min') === '1'); } catch { /* storage off */ } }, []);
  const minimise = (v: boolean) => { setMin(v); try { localStorage.setItem('khq-demo-min', v ? '1' : '0'); } catch { /* storage off */ } };

  // While your clause bid is with a bot club, tick the countdown and check back for its answer.
  const waiting = g.step === 'buy' && !!g.target?.pendingUntil;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    const r = setInterval(() => router.refresh(), 8000);
    return () => { clearInterval(t); clearInterval(r); };
  }, [waiting, router]);

  const go = (a: Parameters<typeof demoStep>[0]) => start(async () => {
    setErr(null);
    const r = await demoStep(a);
    if (!r.ok) setErr(r.error ?? 'Something went wrong.');
    router.refresh();
  });

  if (steps) {
    const st = steps[ti];
    const last = ti === steps.length - 1;
    return (
      <aside className="dg" aria-label="Demo guide">
        <div className="dg-top">
          <span className="dg-eyebrow"><span className="dg-dot" /> {key === 'clubhouse' ? 'Clubhouse tour' : 'Quick tour'}</span>
          {steps.length > 1 && <ol className="dg-steps" aria-label={`Step ${ti + 1} of ${steps.length}`}>{steps.map((x, i) => <li key={x.title} className={i <= ti ? 'on' : ''} />)}</ol>}
          <button type="button" className="dg-x" onClick={finishTour} aria-label="Skip this tour">×</button>
        </div>
        <h3>{st.title}</h3>
        <p>{st.body}</p>
        <div className="dg-acts">
          {ti > 0 && <button type="button" className="kc-btn" onClick={() => setTi(ti - 1)}>Back</button>}
          {!last && <button type="button" className="kc-btn dark" onClick={() => setTi(ti + 1)}>Next →</button>}
          {last && <button type="button" className="kc-btn dark" onClick={finishTour}>{key === 'clubhouse' && g.step === 'welcome' ? 'Now, your first deal →' : 'Got it'}</button>}
          <span className="dg-count">{ti + 1} / {steps.length}</span>
        </div>
      </aside>
    );
  }

  if (g.step === 'done' || min) {
    return (
      <button type="button" className="dg-pill" onClick={() => { minimise(false); if (g.step === 'done') go('explore'); }}>
        <span className="dg-dot" /> Demo league · {hoursLeft(g.expires)} left <b>Guide</b>
      </button>
    );
  }

  const idx = STEPS.indexOf(g.step as (typeof STEPS)[number]);
  const secs = g.target?.pendingUntil ? Math.max(0, Math.round((new Date(g.target.pendingUntil).getTime() - now) / 1000)) : 0;
  const club = `/clubhouse/${g.teamId}`;

  return (
    <aside className="dg" aria-label="Demo guide">
      <div className="dg-top">
        <span className="dg-eyebrow"><span className="dg-dot" /> Demo league</span>
        <ol className="dg-steps" aria-label={`Step ${idx + 1} of 4`}>{STEPS.map((s, i) => <li key={s} className={i <= idx ? 'on' : ''} />)}</ol>
        <button type="button" className="dg-x" onClick={() => minimise(true)} aria-label="Minimise the guide">–</button>
      </div>

      {g.step === 'welcome' && (
        <>
          <h3>Your first deal</h3>
          <p>The 2027 draft has just been posted and the preseason transfer window is open, so clubs are shopping.</p>
          <div className="dg-stat"><span>Your bank</span><b>{kt(g.bank)}</b></div>
          <p className="dg-small">Every player sits on a contract with a salary and a release clause. Pay the clause and he’s yours, unless his club pays to keep him. Let’s see it happen.</p>
          <div className="dg-acts"><button type="button" className="kc-btn dark" disabled={pending} onClick={() => go('sell')}>{pending ? 'One sec…' : 'Show me how it works →'}</button></div>
        </>
      )}

      {g.step === 'sale' && g.sell && (
        <>
          <h3>📣 {g.sell.buyer} want {g.sell.name}</h3>
          <p>They’ve just paid his <b>{kt(g.sell.price)}</b> release clause. In a real league you’d get 48 hours to keep him by paying a retention fee ({kt(g.sell.retain)}).</p>
          <div className="dg-stat"><span>If you let him go</span><b className="up">+{kt(g.sell.net)}</b></div>
          <p className="dg-small">The league takes a 10% levy, so {kt(g.sell.price)} lands as {kt(g.sell.net)}. That gets you to {kt(g.bank + g.sell.net)}, enough to go shopping.</p>
          <div className="dg-acts">
            <button type="button" className="kc-btn dark" disabled={pending} onClick={() => go('let_go')}>{pending ? 'Banking it…' : `Let him go (+${kt(g.sell.net)})`}</button>
            <Link href={`${club}?view=contracts`} className="kc-btn">See his contract</Link>
          </div>
        </>
      )}

      {g.step === 'buy' && g.target && (
        waiting ? (
          <>
            <h3>Offer in for {g.target.name}</h3>
            <p>{g.target.seller} have 48 hours to match by paying the retention fee. In the demo, rival clubs decide within a minute.</p>
            <div className="dg-stat"><span>{g.target.seller} decide in</span><b>{secs > 0 ? `0:${String(secs).padStart(2, '0')}` : 'any moment'}</b></div>
            <div className="dg-acts"><button type="button" className="kc-btn" disabled={pending} onClick={() => go('decide')}>{pending ? 'Asking…' : 'Skip the wait'}</button></div>
          </>
        ) : (
          <>
            <h3>Now buy one</h3>
            <p><b>{g.target.name}</b> at {g.target.seller} has a <b>{kt(g.target.price)}</b> release clause, and you’ve got {kt(g.bank)}.</p>
            <p className="dg-small">You write his new contract: length, the clause he’ll carry, and a salary sweetener to make his club think twice about matching.</p>
            <div className="dg-acts"><Link href={`/contracts/clause/${g.target.cid}`} className="kc-btn dark">Make the offer →</Link></div>
          </>
        )
      )}

      {g.step === 'explore' && (
        <>
          <h3>{g.target?.mine ? `🎉 ${g.target.name} is yours` : 'Have a look around'}</h3>
          <p>{g.target?.mine ? 'He’s on your list and under your cap. ' : ''}The demo’s yours for {hoursLeft(g.expires)}. Break things, nobody’s watching.</p>
          <ul className="dg-links">
            <li><Link href={`${club}?view=finances`}><b>Finances</b> bank, salary cap, share portfolio</Link></li>
            <li><Link href={`${club}?view=contracts`}><b>Contracts</b> extend, change clauses, release</Link></li>
            <li><Link href="/market"><b>Trademarket</b> clauses, auctions, free agents</Link></li>
            <li><Link href="/draft/centre"><b>Draft centre</b> the 2027 draft, pick by pick</Link></li>
            <li><Link href="/league"><b>League</b> ladder, honour roll, chat</Link></li>
            <li><Link href="/league/settings"><b>Commish tools</b> you run this league</Link></li>
          </ul>
          <div className="dg-acts">
            {anon
              ? <form action="/auth/signout?next=start" method="post"><button type="submit" className="kc-btn dark">Start your own league</button></form>
              : <a href="/start" className="kc-btn dark">Start your own league</a>}
            <button type="button" className="kc-btn" disabled={pending} onClick={() => go('done')}>Hide guide</button>
          </div>
        </>
      )}

      {err && <p className="dg-err" role="alert">{err}</p>}
    </aside>
  );
}

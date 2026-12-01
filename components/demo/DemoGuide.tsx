'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { demoStep } from '@/app/actions/demo';
import type { DemoGuideData } from '@/lib/demo';
import { tourFor, tourSteps } from './tours';
import './demo.css';

const kt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;

function hoursLeft(iso: string) {
  const h = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 3600e3));
  return h <= 1 ? 'under an hour' : `${h} hours`;
}

/**
 * The demo league's guide. On each main page: a short tour the first time, then that page's job (sign a free agent,
 * extend a star, the clause deal, the trade offer, the Cup side). Otherwise a pill that opens the checklist.
 */
export function DemoGuide({ g, anon }: { g: DemoGuideData; anon: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const onContracts = useSearchParams().get('view') === 'contracts';
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Page tours: remembered once finished or skipped.
  const [done, setDone] = useState<string[]>(g.seen);
  useEffect(() => setDone((d) => [...new Set([...d, ...g.seen])]), [g.seen]);
  const key = tourFor(path, g.teamId);
  const steps = key && !done.includes(key) ? tourSteps(key, g) : null;
  const [ti, setTi] = useState(0);
  useEffect(() => { setTi(0); setOpen(false); }, [key]);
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
    demoStep(`seen:${key}`).catch(() => { /* remembered for this visit */ });
  };

  // While a clause bid sits with a bot club, tick the countdown and check back for its answer.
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

  const club = `/clubhouse/${g.teamId}`;
  const contracts = `${club}?view=contracts`;
  const clauseDone = g.step === 'explore' || g.step === 'done' || !!g.target?.mine;
  const tradeDone = !g.trade || g.trade.status === 'done' || g.trade.status === 'closed';
  const jobs = [
    { label: g.sign ? `Sign ${g.sign.name}` : 'Sign your free agent', done: !!g.sign?.done, href: contracts },
    { label: g.extend ? `Extend ${g.extend.name}` : 'Extend your star', done: !!g.extend?.done, href: contracts },
    { label: 'Sell and buy on a release clause', done: clauseDone, href: '/market' },
    { label: 'Review the trade offer', done: tradeDone, href: g.trade ? `/market/desk/${g.trade.id}` : '/market/desk' },
    { label: 'Finish your Cup side', done: !!g.cup?.done, href: '/live?g=cup' },
  ];

  const card = (eyebrow: string, body: ReactNode, onClose?: () => void) => (
    <aside className="dg" aria-label="Demo guide">
      <div className="dg-top">
        <span className="dg-eyebrow"><span className="dg-dot" /> {eyebrow}</span>
        <button type="button" className="dg-x" onClick={onClose ?? (() => setOpen(false))} aria-label="Close the guide">×</button>
      </div>
      {body}
      {err && <p className="dg-err" role="alert">{err}</p>}
    </aside>
  );
  // Closing a job card drops to the pill until the next page.
  const [hidden, setHidden] = useState<string | null>(null);
  useEffect(() => setHidden(null), [key]);
  const job = (eyebrow: string, body: ReactNode) => (hidden === key ? null : card(eyebrow, body, () => setHidden(key)));

  // 1. A page tour.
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
          {last && <button type="button" className="kc-btn dark" onClick={finishTour}>{key === 'clubhouse' && g.sign && !g.sign.done ? 'Now, your first job →' : 'Got it'}</button>}
          <span className="dg-count">{ti + 1} / {steps.length}</span>
        </div>
      </aside>
    );
  }

  // 2. The job for this page.
  let jobCard: ReactNode = null;
  if (!open) {
    if (key === 'clubhouse' && g.sign && !g.sign.done) jobCard = job('Job 1 of 5 · Free agent', (
      <>
        <h3>📣 {g.sign.name} is a free agent</h3>
        <p>Your head scout: “His deal’s up and he’s flying{g.sign.form ? `: ${g.sign.form} average over his last five` : ''}. If we don’t sign him for next season, another club will open bidding and poach him.”</p>
        {g.sign.avg != null && <div className="dg-stat"><span>2026 average</span><b>{g.sign.avg}</b></div>}
        <p className="dg-small">{onContracts ? 'Scroll down to Free agents, open his row and tap Offer contract.' : 'On Contracts, scroll to Free agents, open his row and tap Offer contract.'} Pick a length and a release clause: no clause costs more salary, but nobody can buy him.</p>
        {!onContracts && <div className="dg-acts"><Link href={contracts} className="kc-btn dark">Go to Contracts →</Link></div>}
      </>
    ));
    else if (key === 'clubhouse' && g.extend && !g.extend.done) jobCard = job('Job 2 of 5 · Extension', (
      <>
        <h3>⭐ Lock in {g.extend.name}</h3>
        <p>Your best player{g.extend.avg ? ` (${g.extend.avg} average)` : ''} is in the final year of his deal. Extend him now, before the mid-season window, or he becomes a free agent and anyone can bid.</p>
        <p className="dg-small">{onContracts ? 'Open his row (in yellow, final year) and use Extend.' : 'On Contracts, open his row (in yellow, final year) and use Extend.'} Pick the extra years and his new clause. The new deal starts when this one ends, and costs a small KT fee.</p>
        {!onContracts && <div className="dg-acts"><Link href={contracts} className="kc-btn dark">Extend him →</Link></div>}
      </>
    ));
    else if (key === 'market' && path.startsWith('/market/desk') && g.trade && !tradeDone) jobCard = job('Job 4 of 5 · Trade offer', (
      <>
        <h3>🤝 {g.trade.from} want a deal</h3>
        <p>They offer <b>{g.trade.gets.join(' + ')}</b> for <b>{g.trade.gives.join(' + ')}</b>.</p>
        <p className="dg-small">{g.trade.status === 'agreed' ? 'Both clubs have accepted. You’re the commish, so execute it to move the players.' : 'Accept it, tweak the board and counter, or decline. Once both clubs accept, the commish executes it.'}</p>
        {path !== `/market/desk/${g.trade.id}` && <div className="dg-acts"><Link href={`/market/desk/${g.trade.id}`} className="kc-btn dark">{g.trade.status === 'agreed' ? 'Execute the trade →' : 'Review the offer →'}</Link></div>}
      </>
    ));
    else if (key === 'market' && !path.startsWith('/market/desk') && !clauseDone) {
      if (g.step === 'welcome') jobCard = job('Job 3 of 5 · Release clauses', (
        <>
          <h3>Clubs are shopping</h3>
          <p>The preseason window is open, so release clauses move players straight away.</p>
          <div className="dg-stat"><span>Your bank</span><b>{kt(g.bank)}</b></div>
          <p className="dg-small">Pay a player’s clause and he’s yours, unless his club pays a retention fee to keep him. Let’s see it happen to you first.</p>
          <div className="dg-acts"><button type="button" className="kc-btn dark" disabled={pending} onClick={() => go('sell')}>{pending ? 'One sec…' : 'Show me →'}</button></div>
        </>
      ));
      else if (g.step === 'sale' && g.sell) jobCard = job('Job 3 of 5 · Release clauses', (
        <>
          <h3>📣 {g.sell.buyer} want {g.sell.name}</h3>
          <p>They’ve just paid his <b>{kt(g.sell.price)}</b> release clause. In a real league you’d get 48 hours to keep him by paying a retention fee ({kt(g.sell.retain)}).</p>
          <div className="dg-stat"><span>If you let him go</span><b className="up">+{kt(g.sell.net)}</b></div>
          <p className="dg-small">The league takes a 10% levy, so {kt(g.sell.price)} lands as {kt(g.sell.net)}. That gets you to {kt(g.bank + g.sell.net)}, enough to go shopping.</p>
          <div className="dg-acts"><button type="button" className="kc-btn dark" disabled={pending} onClick={() => go('let_go')}>{pending ? 'Banking it…' : `Let him go (+${kt(g.sell.net)})`}</button></div>
        </>
      ));
      else if (g.step === 'buy' && g.target) {
        const secs = g.target.pendingUntil ? Math.max(0, Math.round((new Date(g.target.pendingUntil).getTime() - now) / 1000)) : 0;
        jobCard = job('Job 3 of 5 · Release clauses', waiting ? (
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
        ));
      }
    }
    else if (key === 'matchday' && g.cup && !g.cup.done) jobCard = job('Job 5 of 5 · Knockout Cup', (
      <>
        <h3>🏆 Your Cup side is one short</h3>
        <p>Group game 1 of the Knockout Cup: your 14 starters are picked but the Utility spot is empty.</p>
        <p className="dg-small">With the Knockout Cup game open in the selector, tap the empty Utility spot and choose a player{g.cup.util ? `. ${g.cup.util} is the obvious pick` : ''}. Save, and you’re set.</p>
      </>
    ));
  }
  if (jobCard) return jobCard;

  // 3. The checklist (opened from the pill).
  if (open) return card('Demo league', (
    <>
      <h3>{jobs.every((j) => j.done) ? 'All five done 🎉' : 'Your jobs'}</h3>
      <ul className="dg-jobs">{jobs.map((j) => <li key={j.label} className={j.done ? 'done' : ''}><Link href={j.href} onClick={() => setOpen(false)}>{j.done ? '✓' : '○'} {j.label}</Link></li>)}</ul>
      <p className="dg-small">The demo’s yours for {hoursLeft(g.expires)}. Break things, nobody’s watching.</p>
      <div className="dg-acts">
        {anon
          ? <form action="/auth/signout?next=start" method="post"><button type="submit" className="kc-btn dark">Start your own league</button></form>
          : <a href="/start" className="kc-btn dark">Start your own league</a>}
      </div>
    </>
  ));

  const left = jobs.filter((j) => !j.done).length;
  return (
    <button type="button" className="dg-pill" onClick={() => setOpen(true)}>
      <span className="dg-dot" /> Demo league · {left ? `${left} job${left === 1 ? '' : 's'} left` : `${hoursLeft(g.expires)} left`} <b>Guide</b>
    </button>
  );
}

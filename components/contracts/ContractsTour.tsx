'use client';
// A short click-through for a coach's first visit to their contracts page. It spotlights each part of the page in turn
// (sections carry data-tour="…"), then remembers it's been seen. "How contracts work" replays it any time.
import { useCallback, useEffect, useMemo, useState } from 'react';

type Step = { target?: string; title: string; body: React.ReactNode };

const KEY = 'khq-tour-contracts-v1';

const Tag = ({ c, children }: { c: string; children: React.ReactNode }) => <span className={`kc-tag ${c}`} style={{ marginRight: 6 }}>{children}</span>;

/** The league's clause settings, so the tour quotes real numbers. */
export interface ClauseRules { std: number; high: number; highPrem: number; nonePrem: number; ktPerK: number; retain: number; levy: number; maxBuys: number; maxYears: number }
const DEFAULT_CLAUSE: ClauseRules = { std: 25, high: 50, highPrem: 20, nonePrem: 40, ktPerK: 100, retain: 50, levy: 10, maxBuys: 2, maxYears: 5 };
const ktFmt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;

function steps(setup: boolean, keeperCap: number, softCap: number, deadline: string, label: string, c: ClauseRules): Step[] {
  const perK = (pct: number) => (c.ktPerK * pct) / 100;   // KT of clause per $1k of market value
  const eg = 100;                                          // worked example: a $100k player
  const egClause = eg * perK(c.std);
  return [
    {
      title: 'Welcome to your contracts',
      body: <>This is where you build your list for the season: who you keep, what you pay them, and how hard they are to poach. It takes a minute to learn. Tap <b>Next</b>.</>,
    },
    ...(setup ? [{
      target: 'setup',
      title: 'Re-sign your list',
      body: <>First off-season: <b>every player starts unsigned</b>. The players you sign become your <b>{label} keepers</b>; anyone unsigned expires on deadline day. This card tracks how many you’ve signed and your room under the <b>${keeperCap}k keeper cap</b>. Everything is provisional until <b>{deadline}</b> (deadline day), so experiment freely.</>,
    }] : []),
    {
      target: 'unsigned',
      title: 'Your unsigned players',
      body: <>Players without a contract are listed here, shaded light red. <b>Tap any player</b> to open his row and offer him a contract. Each row shows his market value, trend and age.</>,
    },
    {
      target: 'unsigned',
      title: 'Offering a contract',
      body: (
        <>
          <p style={{ margin: '0 0 6px' }}>Pick a <b>length</b> (1 to 5 years) and a <b>release clause</b>, then swipe to sign.</p>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
            <li><b>Length:</b> short deals cost more (1 yr +10%), long deals less (5 yrs −15%). 3 years is market value.</li>
            <li><b>Home-grown:</b> your own players get 20% off.</li>
          </ul>
        </>
      ),
    },
    {
      title: 'Release clauses: your choice',
      body: (
        <>
          <p style={{ margin: '0 0 6px' }}>A release clause is the KT price a rival coach can pay to take your player. You pick one of three when you sign him: the harder he is to poach, the more he costs you in salary.</p>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
            <li><b>Standard:</b> normal salary. Clause is {perK(c.std)} KT per $1k of market value (a ${eg}k player is {ktFmt(egClause)}). Easiest to poach.</li>
            <li><b>High:</b> +{c.highPrem}% salary. Clause is {perK(c.high)} KT per $1k ({ktFmt(eg * perK(c.high))} for a ${eg}k player).</li>
            <li><b>No clause</b> <span aria-hidden="true">🔒</span>: +{c.nonePrem}% salary. Nobody can buy him.</li>
          </ul>
          <p style={{ margin: '6px 0 0' }}>The clause climbs with his market value and never drops below where you signed it, so a player in form gets dearer to poach. Draftees have no clause until the mid-season window. Rising young players on a standard clause are the ones rivals target.</p>
        </>
      ),
    },
    {
      title: 'When a rival pays your clause',
      body: (
        <>
          <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
            <li><b>They pay the clause in KT</b> and choose his new contract: 1 to {c.maxYears} years. His salary becomes the higher of what you pay him now or his market value for that length, and it has to fit under their soft cap. Each club can pay {c.maxBuys} clauses per window.</li>
            <li><b>You get a notification and 48 hours.</b> Their KT is held, and no one else can pay his clause in the meantime.</li>
            <li><b>Keep him:</b> pay a retention fee of {c.retain}% of the clause ({ktFmt(egClause * c.retain / 100)} on a {ktFmt(egClause)} clause) and the rival gets their KT back. He stays, but <b>on the terms they offered</b>: their salary and length, which must fit under your cap. You can only keep the same player once a season.</li>
            <li><b>Let him go</b> (or let the 48 hours run out): you get the clause less a {c.levy}% league levy ({ktFmt(egClause * (100 - c.levy) / 100)} of {ktFmt(egClause)}).
              <ul style={{ margin: '4px 0 0', paddingLeft: 16, display: 'grid', gap: 3 }}>
                <li><b>During a trade window</b>, he moves to their club straight away on the new contract.</li>
                <li><b>Outside a window</b>, he stays and plays for you until the end of the season, marked <b>Departing</b>, then joins them from next season.</li>
              </ul>
            </li>
          </ol>
          <p style={{ margin: '8px 0 0' }}>The clause decision card shows on your Contracts tab, at the top of Under contract, with the countdown and both options.</p>
        </>
      ),
    },
    {
      target: 'contracts',
      title: 'Under contract',
      body: <>Signed players move up here. Tap one to see his deal. Until deadline day you can <b>Undo</b> a signing for free or <b>Lock</b> it in. After that you can <b>extend</b> him (priced off his market value then) or <b>release</b> him (you keep paying dead money).</>,
    },
    {
      title: 'What the tags mean',
      body: (
        <div style={{ display: 'grid', gap: 7 }}>
          <span><Tag c="exp">Unsigned</Tag>no contract yet: sign him or he walks at season end</span>
          <span><Tag c="exp">Provisional</Tag>signed, but you can still undo it before deadline day</span>
          <span><Tag c="std">3 yrs left</Tag>under contract</span>
          <span><Tag c="exp">Final year</Tag>re-sign before the mid-season window closes or he becomes a free agent</span>
          <span><Tag c="high">Extended</Tag>a new deal starts next season</span>
          <span><Tag c="rook">Draft deal</Tag>a draftee: protected, no clause until mid-season</span>
          <span><Tag c="high">Home-grown</Tag>your own player, 20% cheaper to re-sign</span>
          <span><Tag c="exp">Pending FA</Tag>other clubs are making offers for him</span>
        </div>
      ),
    },
    {
      target: 'rookie',
      title: 'Your rookie slot',
      body: <>Keep one young player (10 or fewer games) as your 18th keeper, <b>off the cap</b>. Pick him here before player drop day.</>,
    },
    {
      title: 'The caps',
      body: <>Your keepers must fit under the <b>${keeperCap}k keeper cap</b> by deadline day. During the season you can go up to <b>${softCap}k over</b> it (the soft cap), mostly used up by draftees. Your <b>Finances</b> tab has a cap simulator to test signings, releases and trades first.</>,
    },
    {
      title: 'You’re set',
      body: <>Start by tapping your best player in the unsigned list. You can replay this any time with <b>How contracts work</b> at the top of the page.</>,
    },
  ];
}

/** A small "How contracts work" button that opens the tour from anywhere on the page. */
export function TourButton({ className = 'kc-btn small' }: { className?: string }) {
  // Close any open info popup first, so the tour isn't hidden behind it.
  return <button type="button" className={className} onClick={() => { document.querySelectorAll('details[open]').forEach((d) => d.removeAttribute('open')); window.dispatchEvent(new Event('khq-tour-open')); }}>How contracts work</button>;
}

export function ContractsTour({ setup, keeperCap, softCap, deadline, showButton = true, keepers = '17 + 1', clause = DEFAULT_CLAUSE }: { setup: boolean; keeperCap: number; softCap: number; deadline: string; showButton?: boolean; keepers?: string; clause?: ClauseRules }) {
  const list = useMemo(() => steps(setup, keeperCap, softCap, deadline, keepers, clause), [setup, keeperCap, softCap, deadline, keepers, clause]);
  const [i, setI] = useState<number | null>(null);
  // Opens by itself the first time, except in a demo league, where the demo guide already tours this page.
  useEffect(() => { if (document.querySelector('[data-demo-league]')) return; /* the start-of-game tutorial goes first; this waits for the next visit */ try { if (localStorage.getItem('khq-tutorial-v1') && !localStorage.getItem(KEY)) setI(0); } catch { /* storage blocked: skip the auto tour */ } }, []);

  useEffect(() => { const o = () => setI(0); window.addEventListener('khq-tour-open', o); return () => window.removeEventListener('khq-tour-open', o); }, []);
  const close = useCallback(() => { setI(null); try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } }, []);

  // Spotlight the current step's section and bring it into view.
  useEffect(() => {
    document.querySelectorAll('.tour-hl').forEach((el) => el.classList.remove('tour-hl'));
    if (i == null) return;
    const t = list[i]?.target;
    const el = t ? document.querySelector<HTMLElement>(`[data-tour="${t}"]`) : null;
    if (el) { el.classList.add('tour-hl'); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [i, list]);
  useEffect(() => () => { document.querySelectorAll('.tour-hl').forEach((el) => el.classList.remove('tour-hl')); }, []);
  useEffect(() => {
    if (i == null) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') setI((n) => (n == null ? n : Math.min(list.length - 1, n + 1))); if (e.key === 'ArrowLeft') setI((n) => (n == null ? n : Math.max(0, n - 1))); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [i, close, list.length]);

  const step = i != null ? list[i] : null;
  const spot = !!step?.target && typeof document !== 'undefined' && !!document.querySelector(`[data-tour="${step.target}"]`);
  return (
    <>
      {showButton && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="kc-btn small" onClick={() => setI(0)}>How contracts work</button>
        </div>
      )}
      {step && (
        <>
          {!spot && <div className="tour-dim" onClick={close} aria-hidden="true" />}
          <div className="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-t">
            <div className="tour-top"><span>{i! + 1} of {list.length}</span><button type="button" className="tour-x" onClick={close} aria-label="Close the tour">Skip</button></div>
            <h3 id="tour-t">{step.title}</h3>
            <div className="tour-body">{step.body}</div>
            <div className="tour-foot">
              <div className="tour-dots" aria-hidden="true">{list.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {i! > 0 && <button type="button" className="kc-btn small" onClick={() => setI(i! - 1)}>Back</button>}
                {i! < list.length - 1
                  ? <button type="button" className="kc-btn small sage" onClick={() => setI(i! + 1)}>Next</button>
                  : <button type="button" className="kc-btn small sage" onClick={close}>Got it</button>}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

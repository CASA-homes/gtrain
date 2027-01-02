'use client';
// The guide: a popup any coach can open from the header on any page. Contracts, salary cap and KT, each starting with
// this coach's own numbers, then the rules in plain words.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { guideClub } from '@/app/actions/guide';
import { gClause, gk, gkt, gPrice, type GuideClub, type GuideRules } from '@/lib/guide';
import { GUIDE_EVENT, openTutorial, type GuideTab } from './open';
import './guide.css';

const TABS: [GuideTab, string][] = [['contracts', 'Contracts'], ['cap', 'Salary cap'], ['kt', 'KT']];

export function Guide({ rules: r, teamId }: { rules: GuideRules; teamId: number | null }) {
  const [tab, setTab] = useState<GuideTab | null>(null);
  const [me, setMe] = useState<GuideClub | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = (e: Event) => { setTab((e as CustomEvent<GuideTab>).detail ?? 'contracts'); guideClub().then(setMe).catch(() => { /* rules still show */ }); };
    window.addEventListener(GUIDE_EVENT, o);
    return () => window.removeEventListener(GUIDE_EVENT, o);
  }, []);
  const on = tab != null;
  useEffect(() => {
    if (!on) return;
    box.current?.focus();
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setTab(null); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = o; window.removeEventListener('keydown', esc); };
  }, [on]);
  useEffect(() => { box.current?.querySelector('.tu-main')?.scrollTo(0, 0); }, [tab]);
  if (!tab) return null;
  const close = () => setTab(null);
  const eg = 50, lens = [1, 2, 3, 4, 5].filter((y) => y <= r.maxYears);
  const club = teamId ? `/clubhouse/${teamId}` : '/clubhouse';
  const room = me ? me.cap - me.salary : 0;
  const clause = gClause(r, eg, 'standard')!;

  return (
    <div className="tu-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="tu gd" role="dialog" aria-modal="true" aria-labelledby="gd-t" tabIndex={-1} ref={box}>
        <div className="tu-top"><h2 id="gd-t">Coach’s guide</h2><button type="button" className="tu-skip" onClick={close}>Close</button></div>
        <div className="gd-tabs" role="tablist" aria-label="Guide">{TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
        <div className="tu-main" role="tabpanel">

          {tab === 'contracts' && <>
            <p className="gd-lead">A contract locks in a player’s salary. <b>Sign him before he’s good and he stays cheap</b> for the life of the deal.</p>
            {me && (me.best || me.expiring.length > 0 || me.unsigned > 0) && (
              <div className="gd-me"><span>Your club</span>
                {me.best && <p>Your best deal is <b>{me.best.name}</b>: {gk(me.best.salary)} a year for a player worth {gk(me.best.value)}, with {me.best.years} years left.</p>}
                {me.unsigned > 0 && <p><b>{me.unsigned} player{me.unsigned === 1 ? ' has' : 's have'} no contract yet.</b> Sign the ones you want to keep.</p>}
                {me.expiring.length > 0 && <p>In their final year: {me.expiring.map((x, i) => <span key={x.id}>{i > 0 && ', '}<b>{x.name}</b> ({gk(x.value)})</span>)}. Extend them or they become free agents.</p>}
                <Link href={`${club}?view=contracts`} onClick={close}>Go to my contracts</Link>
              </div>
            )}
            <h3>Longer is cheaper</h3>
            <p>A player worth {gk(eg)} costs this much a year:</p>
            <div className="gd-len">{lens.map((y) => <div key={y}><em>{gk(gPrice(r, eg, y))}</em><i style={{ height: `${(gPrice(r, eg, y) / gPrice(r, eg, 1)) * 54}px` }} /><span>{y} yr{y > 1 ? 's' : ''}</span></div>)}</div>
            <p>The risk is a player who goes backwards. Release him early and half his salary stays on your cap this season, then 20% for each year left.</p>
            <h3>Release clauses</h3>
            <p>A clause is the KT a rival pays to go after your player. It’s set by his value and climbs as he does. For a {gk(eg)} player on 3 years:</p>
            <table className="gd-t"><thead><tr><th>Clause</th><th>You pay him</th><th>Rival pays</th></tr></thead><tbody>
              <tr><td>Standard</td><td>{gk(gPrice(r, eg, 3))}</td><td>{gkt(clause)}</td></tr>
              <tr><td>High</td><td>{gk(gPrice(r, eg, 3, 'high'))}</td><td>{gkt(gClause(r, eg, 'high')!)}</td></tr>
              <tr><td>None</td><td>{gk(gPrice(r, eg, 3, 'none'))}</td><td>Can’t be poached</td></tr>
            </tbody></table>
            <h3>What sets a player’s value</h3>
            <p>Where his last 30 games rank against every player, with the newest 10 counting for more. Age trims it from 30, and it’s capped so one big score can’t send it flying.</p>
          </>}

          {tab === 'cap' && <>
            <p className="gd-lead">Every salary counts towards your cap. <b>Cheap long deals are how you fit more good players in.</b></p>
            {me && (
              <div className="gd-me"><span>Your club</span>
                <div className="tu-cap"><div><span>Salaries</span><b>{gk(me.salary)} <small>of {gk(me.cap)}</small></b></div><i><u className={room < 0 ? 'bad' : ''} style={{ width: `${Math.min(100, (me.salary / me.cap) * 100)}%` }} /><s style={{ left: `${(me.keeperCap / me.cap) * 100}%` }} /></i></div>
                <p>{room >= 0 ? <><b>{gk(room)}</b> of room before the soft cap.</> : <><b>{gk(-room)} over</b> the soft cap.</>} You have {me.kept} of {r.keepers} keepers signed.</p>
                <Link href={`${club}?view=finances`} onClick={close}>Go to my finances</Link>
              </div>
            )}
            <h3>Two caps, two times of year</h3>
            <table className="gd-t"><thead><tr><th>Cap</th><th>Amount</th><th>When</th></tr></thead><tbody>
              <tr><td>Keeper cap</td><td>{gk(r.keeperCap)}</td><td>Deadline day, before the draft</td></tr>
              <tr><td>Soft cap</td><td>{gk(r.softCap)}</td><td>During the season</td></tr>
            </tbody></table>
            <p>The {gk(r.softCap - r.keeperCap)} in between is there for your draftees, free agents and trades.</p>
            <h3>If you’re over</h3>
            <p>On deadline day, trade or release players to get under the keeper cap.{r.deficit > 0 ? ` You can carry up to ${gk(r.deficit)} over, for a fee, but next year’s cap drops by the same amount.` : ''} In season, you can’t add anyone who’d take you past the soft cap.</p>
            <h3>Your rookie is free</h3>
            <p>One of your {r.keepers} keepers can be a young player with 10 or fewer games. His salary doesn’t count.</p>
          </>}

          {tab === 'kt' && <>
            <p className="gd-lead">KT is your club’s token bank. <b>Salary cap is what you can pay players. KT is what you use to get them, and to keep them.</b> It isn’t real money.</p>
            {me && (
              <div className="gd-me"><span>Your club</span>
                <p className="gd-big"><b>{gkt(me.bank)}</b> in the bank</p>
                <p>On a standard clause, that’s enough to go after a player worth up to <b>{gk(me.bank / Math.max(1, gClause(r, 1, 'standard')!))}</b>{r.retain > 0 ? <>, or to hold onto one of yours worth up to <b>{gk(me.bank / Math.max(1, (gClause(r, 1, 'standard')! * r.retain) / 100))}</b></> : null}.</p>
                <Link href={`${club}?view=finances`} onClick={close}>Go to my bank</Link>
              </div>
            )}
            <h3>When a rival pays a clause</h3>
            <ol className="gd-ol">
              <li>They pay the clause, say {gkt(clause)}, and offer him a new contract. Each club gets {r.maxBuys} of these a window.</li>
              <li>You get a notification and 48 hours to decide.</li>
              <li><b>Keep him:</b> match their offer{r.retain > 0 ? ` and pay ${r.retain}% of the clause (${gkt((clause * r.retain) / 100)})` : ''}. The rival gets their KT back.</li>
              <li><b>Let him go:</b> you bank {gkt((clause * (100 - r.levy)) / 100)}{r.levy > 0 ? `, after the ${r.levy}% league levy` : ''}.</li>
            </ol>
            <h3>Keep some in the bank</h3>
            <p>A club with no KT can’t fight off a raid. If you have a star on a clause, hold enough to keep him, or sign him with no clause.</p>
            <h3>Where KT comes from</h3>
            <p>You start with {gkt(r.startKt)}. You earn more by selling players and finishing well.{r.extras ? ' Your league also has the extra finances on: you can buy shares in players, lock KT away in term deposits, and lend to other clubs.' : ''}</p>
          </>}
        </div>
        <div className="tu-foot">
          <button type="button" className="tu-btn" onClick={() => { close(); openTutorial(); }}>Play the tutorial</button>
          <Link href="/league/rules" className="tu-btn" onClick={close}>Full league rules</Link>
        </div>
      </div>
    </div>
  );
}

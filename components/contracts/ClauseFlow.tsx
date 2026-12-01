'use client';
// The 4-step "pay a release clause" popup: player → new contract → what his club can do → review, then swipe to pay.
// On success: a celebration with the player's card. Mirrors kc_buy (salary = the higher of his pay now or his market
// value for the length you offer; it has to fit under your cap for the season he'd join).
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { buyClause } from '@/app/(app)/contracts/actions';
import { SignSheet } from '@/components/contracts/SignSheet';

const money = (k: number) => `$${Math.round(k).toLocaleString('en-AU')}k`;
const kt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;
const LF: Record<number, number> = { 1: 1.1, 2: 1.05, 3: 1, 4: 0.925, 5: 0.85 };
const STEPS = ['Player', 'New contract', 'Their move', 'Review'];
const TIER: Record<string, string> = { standard: 'Standard clause', high: 'High clause', none: 'No clause', protected: 'Protected draft deal' };

export interface ClausePlayer { id: number; name: string; positions: string[]; club: string | null; age: number | null; average: number | null; games: number | null; img: string | null }

export function ClauseFlow({ contractId, player, owner, contract, rate, price, bank, capRoom, seasonCap, joinSeason, season, windowOpen, maxYears, used, maxBuys, retainPct, levyPct, blockers, tiers, closed }: {
  contractId: number; player: ClausePlayer; owner: { id: number; name: string }; contract: { salary: number; end: number; tier: string; extended?: boolean };
  rate: number; price: number; bank: number; capRoom: number; seasonCap: number; joinSeason: number; season: number; windowOpen: boolean;
  maxYears: number; used: number; maxBuys: number; retainPct: number; levyPct: number; blockers: string[];
  tiers: { highPrem: number; nonePrem: number; stdPct: number; highPct: number; ktPerK: number };
  /** clauses can't be paid yet (first season before lock and draft): you can build the offer, not place it */
  closed?: string | null;
}) {
  const router = useRouter();
  const leave = () => { if (typeof window !== 'undefined' && window.history.length > 1) router.back(); else router.push('/market'); };
  const [step, setStep] = useState(0);
  const [years, setYears] = useState(Math.min(3, maxYears));
  const [sheet, setSheet] = useState(false);
  const [extraPct, setExtraPct] = useState(0);
  const [tier, setTier] = useState<'standard' | 'high' | 'none'>('standard');
  // Minimum base salary: the higher of his pay now or his market value for the length (mirrors kc_buy_offer).
  const minFor = (y: number) => Math.max(contract.salary, Math.round(rate * (LF[y] ?? 1)));
  const prem = (t: string) => 1 + (t === 'high' ? tiers.highPrem : t === 'none' ? tiers.nonePrem : 0) / 100;
  const minBase = minFor(years);
  const base = Math.min(Math.round(minBase * 1.5), Math.round(minBase * (1 + extraPct / 100)));
  const sal = Math.round(base * prem(tier));
  const salaryFor = (y: number) => Math.round(minFor(y) * (1 + extraPct / 100) * prem(tier));
  const newClause = (t: string) => (t === 'none' ? null : Math.round((rate * tiers.ktPerK * (t === 'high' ? tiers.highPct : tiers.stdPct)) / 100));
  const from = joinSeason, to = joinSeason + years - 1;
  const retain = Math.floor((price * retainPct) / 100);
  const theyGet = price - Math.floor((price * levyPct) / 100);
  const short = bank < price;
  const overCap = sal > capRoom;
  const allBlockers = [...blockers, short && `You need ${kt(price)} and have ${kt(bank)}.`].filter(Boolean) as string[];
  const canPay = allBlockers.length === 0 && !overCap && !closed;
  const when = windowOpen ? 'straight away, because a trade window is open' : `at the end of ${season}. Until then he plays out the season for ${owner.name}, marked Departing`;

  const card = (
    <div className="cf-card">
      {player.img ? <img src={player.img} alt="" /> : <span className="cf-ini">{player.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>}
      <div>
        <b>{player.name}</b>
        <span>{[player.positions.join('/'), player.club, player.age ? `${player.age} yrs` : null].filter(Boolean).join(' · ')}</span>
        <em>{player.average != null ? `${player.average.toFixed(1)} avg` : '–'} · {player.games ?? 0} games · {money(rate)} market value</em>
      </div>
    </div>
  );

  const Side = () => (
    <aside className="kc-side-sum">
      <div className="kc-card dark" style={{ padding: 18 }}>
        <div className="kc-stat"><span>Clause</span><b>{kt(price)}</b><em>held for 48 hours · refunded if they keep him</em></div>
        <div className="kc-kv" style={{ borderColor: 'rgba(255,255,255,.15)', marginTop: 10 }}><span style={{ color: '#c9cec8' }}>Your bank after</span><strong style={{ color: short ? '#ff9b85' : '#e5c98a' }}>{kt(bank - price)}</strong></div>
        <div className="kc-kv" style={{ borderColor: 'rgba(255,255,255,.15)' }}><span style={{ color: '#c9cec8' }}>Your offer to him</span><strong style={{ color: '#fff' }}>{years} yr{years > 1 ? 's' : ''} · {money(sal)}</strong></div>
        <div className="kc-kv" style={{ borderColor: 'rgba(255,255,255,.15)' }}><span style={{ color: '#c9cec8' }}>His clause</span><strong style={{ color: '#fff' }}>{tier === 'none' ? 'None' : tier === 'high' ? 'High' : 'Standard'}</strong></div>
      </div>
      <div className="kc-card" style={{ padding: 16 }}>
        <p className="eyebrow" style={{ margin: 0 }}>Your {joinSeason} cap</p>
        <div className="kc-kv"><span>Room now</span><strong>{money(capRoom)}</strong></div>
        <div className="kc-kv"><span>After him</span><strong className={overCap ? 'kc-down' : ''}>{money(capRoom - sal)}</strong></div>
        <p className="kc-sub" style={{ fontSize: 12, margin: '6px 0 0' }}>Soft cap {money(seasonCap)}</p>
      </div>
      <div className="kc-card" style={{ padding: 16 }}>
        <div className="kc-kv"><span>Clauses paid this period</span><strong>{used} of {maxBuys}</strong></div>
      </div>
    </aside>
  );

  const body = () => {
    if (step === 0) return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <div style={{ flex: '1 1 420px', minWidth: 0 }}>
          {card}
          <h3 style={{ font: '600 20px var(--font)', margin: '18px 0 6px' }}>Buy him on his release clause</h3>
          <p className="kc-sub" style={{ marginBottom: 14 }}>Pay {kt(price)} and offer him a new contract. {owner.name} then get 48 hours to keep him or let him go. If they let him go, he’s yours {windowOpen ? 'straight away' : `at the end of ${season}`}.</p>
          <div className="kc-card" style={{ padding: '6px 16px' }}>
            <div className="kc-kv"><span>His club</span><strong>{owner.name}</strong></div>
            <div className="kc-kv"><span>Contract now</span><strong>{money(contract.salary)} a year to {contract.end}</strong></div>
            <div className="kc-kv"><span>Clause type</span><strong>{TIER[contract.tier] ?? contract.tier}{contract.extended ? ' (from his extension)' : ''}</strong></div>
            <div className="kc-kv"><span>Release clause</span><strong>{kt(price)}</strong></div>
            <div className="kc-kv"><span>Your bank</span><strong className={short ? 'kc-down' : ''}>{kt(bank)}</strong></div>
          </div>
          {closed && <div className="cf-closed" role="status"><b>Not open yet.</b> {closed} You can still build an offer to see what he’d cost.</div>}
          {allBlockers.length > 0 && <div className="kc-msg err" style={{ marginTop: 12 }}>{allBlockers.map((b) => <p key={b} style={{ margin: 0 }}>{b}</p>)}</div>}
        </div>
        <Side />
      </div>
    );
    if (step === 1) return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <div style={{ flex: '1 1 420px', minWidth: 0 }}>
          <h3 style={{ font: '600 20px var(--font)', margin: '0 0 6px' }}>Offer him a new contract</h3>
          <p className="kc-sub" style={{ marginBottom: 14 }}>The minimum salary is the higher of what he earns now{contract.extended ? ' or on his extension' : ''} ({money(contract.salary)}) or his market value for the length you pick. Longer deals are cheaper each year; you carry the risk if he drops off.</p>
          <div className="kc-opts" style={{ gridTemplateColumns: `repeat(${maxYears}, minmax(0, 1fr))` }}>
            {Array.from({ length: maxYears }, (_, i) => i + 1).map((y) => (
              <button key={y} type="button" className="kc-opt" aria-pressed={years === y} onClick={() => setYears(y)}>
                <strong>{y} yr{y > 1 ? 's' : ''}</strong><small>{money(salaryFor(y))} / yr</small>
              </button>
            ))}
          </div>
          <div className="cf-field">
            <div className="cf-field-h"><label htmlFor="cf-extra">Sweeten the salary</label><b>{extraPct ? `+${extraPct}% · ${money(base)}` : `Minimum · ${money(minBase)}`}</b></div>
            <input id="cf-extra" type="range" min={0} max={50} step={5} value={extraPct} onChange={(e) => setExtraPct(Number(e.target.value))} />
            <p className="kc-sub">Paying more makes keeping him dearer for {owner.name}: to match, they take on your salary for the whole deal. Up to 50% above the minimum.</p>
          </div>
          <div className="cf-field">
            <div className="cf-field-h"><span>His release clause on your deal</span></div>
            <div className="kc-opts" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              {(['standard', 'high', 'none'] as const).map((t) => (
                <button key={t} type="button" className="kc-opt" aria-pressed={tier === t} onClick={() => setTier(t)}>
                  <strong>{t === 'standard' ? 'Standard' : t === 'high' ? 'High' : 'No clause'}</strong>
                  <small>{t === 'standard' ? 'No salary premium' : `+${t === 'high' ? tiers.highPrem : tiers.nonePrem}% salary`}</small>
                  <small>{newClause(t) != null ? `Clause ${kt(newClause(t)!)}` : 'Nobody can buy him'}</small>
                </button>
              ))}
            </div>
          </div>
          <div className="kc-card" style={{ padding: '6px 16px', marginTop: 14, background: 'var(--sunk)', border: 0 }}>
            <div className="kc-kv"><span>Contract</span><strong>{years} year{years > 1 ? 's' : ''}, {from}{to > from ? `–${to}` : ''}</strong></div>
            <div className="kc-kv"><span>Salary on the cap</span><strong>{money(sal)} a year</strong></div>
            <div className="kc-kv"><span>Release clause</span><strong>{tier === 'none' ? 'None' : `${tier === 'high' ? 'High' : 'Standard'} · ${kt(newClause(tier)!)}`}</strong></div>
          </div>
          {overCap && <p className="kc-msg err" style={{ marginTop: 12 }}>{money(sal)} won’t fit: you have {money(capRoom)} of room under the {money(seasonCap)} cap for {joinSeason}. Try a longer deal or clear room first.</p>}
        </div>
        <Side />
      </div>
    );
    if (step === 2) return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <div style={{ flex: '1 1 420px', minWidth: 0 }}>
          <h3 style={{ font: '600 20px var(--font)', margin: '0 0 6px' }}>What {owner.name} can do</h3>
          <p className="kc-sub" style={{ marginBottom: 14 }}>They get a notification the moment you pay, and 48 hours to decide.</p>
          <div className="cf-opts">
            <div className="cf-opt keep">
              <span className="eyebrow">If they keep him</span>
              <ul>
                <li>They pay a <b>{kt(retain)} retention fee</b> ({retainPct}% of the clause).</li>
                <li>He stays, but <b>on your terms</b>: {money(sal)} a year for {years} year{years > 1 ? 's' : ''}{extraPct ? <>, including your +{extraPct}% sweetener</> : null}, which has to fit under their cap.</li>
                <li>Your <b>{kt(price)} comes back</b> in full.</li>
                <li>They can only keep him this way <b>once a season</b>.</li>
              </ul>
            </div>
            <div className="cf-opt go">
              <span className="eyebrow">If they let him go, or don’t answer in 48 hours</span>
              <ul>
                <li><b>He’s yours</b> on {money(sal)} a year to {to}, with {tier === 'none' ? 'no release clause' : `a ${tier} clause (${kt(newClause(tier)!)})`}.</li>
                <li>He joins you {when}.</li>
                <li>{owner.name} get your {kt(price)}, less a {levyPct}% league levy ({kt(theyGet)}).</li>
              </ul>
            </div>
          </div>
          <p className="kc-sub" style={{ marginTop: 12 }}>While it’s pending, he shows a “Clause paid” warning on {owner.name}’s list and in the Trademarket, and no other club can pay his clause.</p>
        </div>
        <Side />
      </div>
    );
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <div style={{ flex: '1 1 420px', minWidth: 0 }}>
          <h3 style={{ font: '600 20px var(--font)', margin: '0 0 6px' }}>Check and pay</h3>
          <div className="kc-card" style={{ padding: '6px 16px' }}>
            <div className="kc-kv"><span>Player</span><strong>{player.name} · {owner.name}</strong></div>
            <div className="kc-kv"><span>You pay now</span><strong>{kt(price)} (held 48 hours)</strong></div>
            <div className="kc-kv"><span>Your offer to him</span><strong>{years} yr{years > 1 ? 's' : ''} · {money(sal)} a year · {from}{to > from ? `–${to}` : ''}</strong></div>
            <div className="kc-kv"><span>His new clause</span><strong>{tier === 'none' ? 'None' : `${tier === 'high' ? 'High' : 'Standard'} · ${kt(newClause(tier)!)}`}</strong></div>
            <div className="kc-kv"><span>To keep him they pay</span><strong>{kt(retain)}, and take on your terms</strong></div>
            <div className="kc-kv"><span>If he’s yours</span><strong>{windowOpen ? 'Joins straight away' : `Joins at the end of ${season}`}</strong></div>
          </div>
          {(allBlockers.length > 0 || overCap || closed) && <div className="kc-msg err" style={{ marginTop: 12 }}>{[closed && `You can’t place this offer yet. ${closed}`, ...allBlockers, overCap && `His salary won’t fit under your ${joinSeason} cap.`].filter(Boolean).map((b) => <p key={String(b)} style={{ margin: 0 }}>{b}</p>)}</div>}
        </div>
        <Side />
      </div>
    );
  };

  return (
    <div className="kc-modal-back">
      <div className="kc-modal" role="dialog" aria-modal="true" aria-labelledby="cf-h">
        <div className="kc-modal-head">
          <div className="row-between" style={{ alignItems: 'center' }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--khq-brass-text)' }}>Release clause · {owner.name}</span>
              <h2 id="cf-h" style={{ font: '600 22px var(--font)', marginTop: 2 }}>{player.name}</h2>
            </div>
            <button type="button" className="kc-btn" aria-label="Close" onClick={leave}>✕</button>
          </div>
          <ol className="kc-steps">
            {STEPS.map((l, i) => <li key={l} data-n={i + 1} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}>{l}</li>)}
          </ol>
        </div>
        <div className="kc-modal-body">{body()}</div>
        <div className="kc-modal-foot">
          {step === 0 ? <button type="button" className="kc-btn" onClick={leave}>Cancel</button> : <button type="button" className="kc-btn" onClick={() => setStep(step - 1)}>Back</button>}
          <span className="kc-sub">Step {step + 1} of {STEPS.length}</span>
          {step < STEPS.length - 1
            ? <button type="button" className="kc-btn dark" disabled={step === 0 && allBlockers.length > 0} onClick={() => setStep(step + 1)}>Next: {STEPS[step + 1].toLowerCase()}</button>
            : <button type="button" className="kc-btn dark" disabled={!canPay} title={closed ?? undefined} onClick={() => setSheet(true)}>{closed ? 'Not open yet' : `Pay ${kt(price)}`}</button>}
        </div>
      </div>
      {sheet && (
        <SignSheet
          title={`Pay ${player.name}’s clause`} name={player.name} verb="pay" knob="KT" busyLabel="Paying…" winLabel="Clause paid"
          terms={[['You pay', `${kt(price)}, held 48 hours`], ['Your offer', `${years} yr${years > 1 ? 's' : ''} · ${money(sal)} a year`], ['His clause', tier === 'none' ? 'none' : `${tier} · ${kt(newClause(tier)!)}`], ['They can keep him', `for ${kt(retain)} on your terms`], ['If he’s yours', windowOpen ? 'joins straight away' : `joins at the end of ${season}`]]}
          fine={`${owner.name} get 48 hours to keep him. If they do, your ${kt(price)} comes back in full.`}
          headline={`${owner.name} have 48 hours to respond`}
          winCard={<div className="cf-win">{card}</div>}
          confirm={() => buyClause(contractId, years, base, tier)}
          onClose={() => setSheet(false)}
          onDone={() => router.push('/market')}
        />
      )}
    </div>
  );
}

/** Small link that opens the flow (used on player profiles and club contract lists). */
export function PayClauseLink({ contractId, price, className = 'kc-btn small sage' }: { contractId: number; price: number; className?: string }) {
  return <Link href={`/contracts/clause/${contractId}`} className={className}>Pay clause · {kt(price)}</Link>;
}

'use client';
// League economy page: the stock market switch, the league bank, the payout split and the season top-up, with a live
// preview of every club's end-of-season payout. The maths mirrors kc_payout_rows (supabase/migrations/0124):
// each part is a % of what's free in the bank (balance less pledged prizes), rounded down; catch-up gives last on the
// ladder n parts and first 1; whatever isn't paid (a place with no club named, rounding) stays in the bank.
import { useMemo, useState } from 'react';
import { useRun } from '@/components/contracts/client';
import { cashOutShares, payOutSeason, saveEconomy, type Split } from '@/app/(app)/league/economy/actions';

type Club = { id: number; name: string; rank: number | null; bank: number };
export interface EconomyData {
  season: number; topup_kt: number; start_kt: number; payout: Split; shares_open: boolean; paid_out: boolean; free: number;
  bank: { sources: Record<string, number>; collected: number; paid: number; pledged: number; balance: number };
  shares: { qty: number; clubs: number; cost: number; value: number };
  clubs: Club[] | null;
  picks: { premier: number | null; runner: number | null; minor: number | null };
}

const SOURCES: [string, string][] = [
  ['start', 'Starting balance'], ['shares', 'Share fees and gains tax'], ['levy', 'Transfer levies'], ['release', 'Release fees'],
  ['extension', 'Extension fees'], ['deficit', 'Over-cap fees'], ['burned', 'Burned clause matches'], ['games', 'Tournament and mini game cuts'],
];
const PARTS: { k: keyof Split; n: string; d: string; c: string }[] = [
  { k: 'premier', n: 'Premiers', d: 'Grand final winner', c: '#c09a4b' },
  { k: 'runner', n: 'Runner-up', d: 'Grand final loser', c: '#d9b566' },
  { k: 'minor', n: 'Minor premiers', d: 'Top of the ladder', c: '#80622a' },
  { k: 'even', n: 'Even share', d: 'Split equally between every club', c: '#2f7d4f' },
  { k: 'catchup', n: 'Catch-up', d: 'More the lower you finish', c: '#2f6db3' },
  { k: 'keep', n: 'Keep in the bank', d: 'Rolls into next season', c: '#9aa79f' },
];
const kt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;

export function Economy({ d, commish, paid = [] }: { d: EconomyData; commish: boolean; paid?: { team: number; part: string; kt: number }[] }) {
  const clubs = d.clubs ?? [];
  const { pending, go, note } = useRun();
  const [split, setSplit] = useState<Split>(d.payout);
  const [topup, setTopup] = useState(d.topup_kt);
  const [open, setOpen] = useState(d.shares_open);
  const [picks, setPicks] = useState(d.picks);
  const total = PARTS.reduce((a, p) => a + (Number(split[p.k]) || 0), 0);
  const dirty = open !== d.shares_open || topup !== d.topup_kt || PARTS.some((p) => split[p.k] !== d.payout[p.k]);
  const name = (id: number | null) => clubs.find((c) => c.id === id)?.name ?? null;

  const rows = useMemo(() => {
    const free = d.free, n = clubs.length || 1, pct = (k: keyof Split) => free * (Number(split[k]) || 0) / 100;
    const parts = clubs.reduce((a, c) => a + (c.rank ?? n), 0) || 1;
    if (d.paid_out) return clubs.map((c) => {
      const got = (k: string[]) => paid.filter((r) => r.team === c.id && k.includes(r.part)).reduce((a, r) => a + r.kt, 0);
      const prize = got(['premier', 'runner', 'minor']), even = got(['even']), catchup = got(['catchup']);
      return { ...c, bank: c.bank - prize - even - catchup, prize, even, catchup, next: c.bank + topup };
    });
    return clubs.map((c) => {
      const prize = (['premier', 'runner', 'minor'] as const).reduce((a, k) => a + (picks[k] === c.id ? Math.floor(pct(k)) : 0), 0);
      const even = Math.floor(pct('even') / n), catchup = Math.floor(pct('catchup') * (c.rank ?? n) / parts);
      return { ...c, prize, even, catchup, next: c.bank + prize + even + catchup + topup };
    });
  }, [clubs, split, picks, topup, d.free, d.paid_out, paid]);
  const sum = (k: 'bank' | 'prize' | 'even' | 'catchup' | 'next') => rows.reduce((a, r) => a + r[k], 0);
  const paidKt = sum('prize') + sum('even') + sum('catchup');
  const nowKt = clubs.reduce((a, c) => a + c.bank, 0) + d.bank.balance, nextKt = d.paid_out ? nowKt + topup * clubs.length : sum('next') + d.bank.balance - paidKt;
  const grow = nowKt ? (nextKt - nowKt) / nowKt : 0;
  const unnamed = (['premier', 'runner', 'minor'] as const).filter((k) => !picks[k] && Number(split[k]) > 0);

  return (
    <div className="ec">
      <section className="ec-grid">
        <div className="card ec-card">
          <div className="ec-row"><h2 className="h2">Extra finances</h2>
            {commish ? <label className="ec-sw"><input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} aria-label="Extra finances on" /><span /></label>
              : <span className={`ec-pill ${d.shares_open ? 'on' : ''}`}>{d.shares_open ? 'On' : 'Off'}</span>}
          </div>
          <p className="muted">The stock market, term deposits and club loans. Off leaves contracts, the salary cap and KT. Anyone holding shares, a deposit or a loan keeps it until it’s sold, matures or is repaid.</p>
          <dl className="ec-kv"><div><dt>Shares held</dt><dd>{d.shares.qty} shares · {d.shares.clubs} club{d.shares.clubs === 1 ? '' : 's'}</dd></div><div><dt>Worth today</dt><dd>{kt(d.shares.value)}</dd></div></dl>
          {commish && d.shares.qty > 0 && (
            <button type="button" className="kc-btn" disabled={pending} onClick={() => go(cashOutShares, `Every share sells back to the league at market value, with no fee or tax, and the stock market closes. ${kt(d.shares.value)} goes back to ${d.shares.clubs} club${d.shares.clubs === 1 ? '' : 's'}. This can’t be undone.`, { title: 'Close and cash out?', cta: 'Cash out', tone: 'danger' })}>Close and cash everyone out</button>
          )}
        </div>

        <div className="card ec-card">
          <div className="ec-row"><h2 className="h2">League bank</h2><b className="ec-big">{kt(d.bank.balance)}</b></div>
          <p className="muted">Every fee and entry cut lands here. Nothing is lost: it’s what the league pays out at season end.</p>
          <dl className="ec-kv">
            {SOURCES.filter(([k]) => (d.bank.sources[k] ?? 0) > 0).map(([k, l]) => <div key={k}><dt>{l}</dt><dd>+{kt(d.bank.sources[k])}</dd></div>)}
            {d.bank.paid > 0 && <div><dt>Prizes paid</dt><dd>−{kt(d.bank.paid)}</dd></div>}
            {d.bank.pledged > 0 && <div><dt>Set aside for prizes (Cup, bets)</dt><dd>{kt(d.bank.pledged)}</dd></div>}
            <div className="ec-tot"><dt>Free to pay out</dt><dd>{kt(d.free)}</dd></div>
          </dl>
        </div>
      </section>

      <section className="card ec-card">
        <div className="ec-row"><h2 className="h2">End-of-season payout</h2><span className={`ec-pill ${total === 100 ? 'on' : 'bad'}`}>{total}% of 100%</span></div>
        <p className="muted">How the free KT in the bank goes back to the clubs at the end of {d.season}. {commish ? 'Set your own split; it has to add up to 100%.' : 'The commish sets the split.'}</p>
        <div className="ec-bar" aria-hidden="true">{PARTS.map((p) => <i key={p.k} style={{ width: `${Math.min(100, Number(split[p.k]) || 0)}%`, background: p.c }} />)}</div>
        <div className="ec-parts">
          {PARTS.map((p) => (
            <label key={p.k} className="ec-part" style={{ borderColor: p.c }}>
              <span>{p.n}</span><small>{p.d}</small>
              <span className="ec-in">
                {commish ? <input type="number" inputMode="numeric" min={0} max={100} step={5} value={split[p.k]} onChange={(e) => setSplit({ ...split, [p.k]: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) })} /> : <b>{split[p.k]}</b>}%
                <em>{kt(Math.floor(d.free * (Number(split[p.k]) || 0) / 100))}</em>
              </span>
            </label>
          ))}
        </div>
        {total !== 100 && <p className="ec-bad">The parts add up to {total}%. Make it 100% to save.</p>}
      </section>

      <section className="ec-grid">
        <div className="card ec-card">
          <h2 className="h2">Season top-up</h2>
          <p className="muted">New KT every club gets when the season rolls over. Any top-up grows the league’s KT and makes each one worth less; at 0 the only KT that changes hands is what clubs pay each other and the bank pays back.</p>
          <label className="ec-field">KT per club
            {commish ? <input type="number" inputMode="numeric" min={0} step={50} value={topup} onChange={(e) => setTopup(Math.max(0, Math.round(Number(e.target.value) || 0)))} /> : <b>{kt(topup)}</b>}
          </label>
          <dl className="ec-kv">
            <div><dt>KT in the league now</dt><dd>{kt(nowKt)}</dd></div>
            <div><dt>After the payout and top-up</dt><dd>{kt(nextKt)} <small className={grow > 0.005 ? 'up' : ''}>{grow > 0.005 ? `up ${(grow * 100).toFixed(1)}%` : 'no inflation'}</small></dd></div>
          </dl>
        </div>
        {commish && (
          <div className="card ec-card ec-save">
            <h2 className="h2">Save changes</h2>
            <p className="muted">Changes apply straight away, show to every coach and go on the league log.</p>
            <button type="button" className="kc-btn sage" disabled={pending || !dirty || total !== 100} onClick={() => go(() => saveEconomy(open, topup, split))}>{pending ? 'Saving…' : dirty ? 'Save economy settings' : 'Saved'}</button>
            {note}
          </div>
        )}
      </section>

      <section className="card ec-card">
        <div className="ec-row"><h2 className="h2">{d.paid_out ? `${d.season} payout made` : `If ${d.season} ended today`}</h2><span className="ec-pill">Every coach sees this</span></div>
        <div className="ec-picks">
          {(['premier', 'runner', 'minor'] as const).map((k) => (
            <label key={k} className="ec-field">{PARTS.find((p) => p.k === k)!.n}
              {commish && !d.paid_out
                ? <select value={picks[k] ?? ''} onChange={(e) => setPicks({ ...picks, [k]: e.target.value ? Number(e.target.value) : null })}><option value="">Not decided yet</option>{clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                : <b>{name(d.paid_out ? (paid.find((r) => r.part === k)?.team ?? null) : picks[k]) ?? (d.paid_out ? 'Not paid' : 'Not decided yet')}</b>}
            </label>
          ))}
        </div>
        {d.paid_out && <p className="muted ec-note">Paid out {kt(paidKt)} from the league bank. Anything collected from here on pays out next season.</p>}
        {!d.paid_out && unnamed.length > 0 && <p className="muted ec-note">No club named for {unnamed.map((k) => PARTS.find((p) => p.k === k)!.n.toLowerCase()).join(' or ')} yet, so that share stays in the bank.</p>}
        <div className="ec-scroll">
          <table className="ec-tb">
            <thead><tr><th>Club</th><th>{d.paid_out ? 'Before payout' : 'Bank now'}</th><th>Prizes</th><th>Even share</th><th>Catch-up</th><th>Top-up</th><th>{d.paid_out ? 'After top-up' : 'New bank'}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}><td>{r.rank ? `${r.rank}. ` : ''}{r.name}</td><td>{kt(r.bank)}</td><td className={r.prize ? 'g' : ''}>{r.prize ? `+${kt(r.prize)}` : '–'}</td><td>{r.even ? `+${kt(r.even)}` : '–'}</td><td>{r.catchup ? `+${kt(r.catchup)}` : '–'}</td><td>{topup ? `+${kt(topup)}` : '–'}</td><td><b>{kt(r.next)}</b></td></tr>
              ))}
              <tr className="ec-sum"><td>Total</td><td>{kt(sum('bank'))}</td><td>+{kt(sum('prize'))}</td><td>+{kt(sum('even'))}</td><td>+{kt(sum('catchup'))}</td><td>+{kt(topup * rows.length)}</td><td>{kt(sum('next'))}</td></tr>
            </tbody>
          </table>
        </div>
        {commish && !d.paid_out && (
          <div className="ec-row">
            <p className="muted" style={{ margin: 0 }}>Pay this out once the grand final is done, before you roll the season over. {dirty ? 'Save your changes first.' : ''}</p>
            <button type="button" className="kc-btn sage" disabled={pending || dirty || paidKt <= 0} onClick={() => go(() => payOutSeason(picks.premier, picks.runner, picks.minor), `${kt(paidKt)} leaves the league bank and goes to the clubs as shown. Each club’s token record shows what it got and why. You can only do this once for ${d.season}.`, { title: `Pay out ${d.season}?`, cta: 'Pay it out' })}>Pay out {kt(paidKt)}</button>
          </div>
        )}
        {!commish && note}
      </section>
    </div>
  );
}

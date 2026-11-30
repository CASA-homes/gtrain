'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

/** First visit for a coach who joined with a league code while squads are being picked: where to pick, what happens next. */
export function WelcomeCoach({ leagueId, leagueName, club, listSize }: { leagueId: number; leagueName: string; club: string | null; listSize: number }) {
  const key = `khq_welcome_${leagueId}`;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem(key) === '1'; } catch { /* storage off */ }
    if (!seen && !location.pathname.startsWith('/league/setup')) setOpen(true);
  }, [key]);
  const done = () => { try { localStorage.setItem(key, '1'); } catch { /* storage off */ } setOpen(false); };
  if (!open) return null;
  return (
    <div className="wc-bg" role="dialog" aria-modal="true" aria-labelledby="wc-h">
      <div className="wc">
        <span className="eyebrow">Welcome to {leagueName}</span>
        <h2 id="wc-h">You’re in{club ? ` as ${club}` : ''}. Next, pick your squad.</h2>
        <ol className="wc-steps">
          <li><span>1</span><div><b>Pick your players</b> in <b>League → Squad setup</b>. Tick up to {listSize} off the AFL list: everyone you had in your league.</div></li>
          <li><span>2</span><div><b>Submit your squad</b> when it’s done. You can keep changing it until then.</div></li>
          <li><span>3</span><div><b>Your commish reviews it.</b> They check it, sort out any player two clubs both picked, and accept it. You’ll see it here once it’s signed off.</div></li>
        </ol>
        <div className="wc-acts">
          <Link href="/league/setup" className="btn dark" onClick={done}>Pick my squad</Link>
          <button type="button" className="btn" onClick={done}>Later</button>
        </div>
      </div>
    </div>
  );
}

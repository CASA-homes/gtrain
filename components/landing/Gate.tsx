'use client';
// Homepage actions for someone who isn't signed in: Start your league / Try the demo, or the sign-in forms.
// "Start your league" makes an account (no invite needed) and goes on to /start.
import { useEffect, useState } from 'react';
import { LoginForm } from '@/components/LoginForm';

type Pane = 'choose' | 'login' | 'signup' | 'start';

const legal = (
  <p className="kl-note" style={{ marginTop: 14, fontSize: 12, opacity: 0.8 }}>
    <a href="/terms" className="kl-link">Terms</a> · <a href="/privacy" className="kl-link">Privacy</a> · <a href="/help" className="kl-link">Help</a>
  </p>
);

export function Gate({ linkError, start = false }: { linkError: boolean; start?: boolean }) {
  const [pane, setPane] = useState<Pane>(linkError ? 'login' : start ? 'start' : 'choose');
  // The header's Log in / Start a league buttons switch panes too.
  useEffect(() => {
    const on = (e: Event) => setPane((e as CustomEvent<Pane>).detail);
    window.addEventListener('kl-gate', on);
    return () => window.removeEventListener('kl-gate', on);
  }, []);
  const back = <button type="button" className="kl-link" onClick={() => setPane('choose')}>← Back</button>;
  if (pane === 'login' || pane === 'signup') return <div className="kl-gate"><LoginForm key={pane} linkError={linkError} initialMode={pane === 'signup' ? 'signup' : 'login'} /><p className="kl-note">{back}</p>{legal}</div>;
  if (pane === 'start') return (
    <div className="kl-gate">
      <p className="kl-note" style={{ margin: '0 0 10px' }}><b>Start your league.</b> Make an account, name your league and clubs, then invite your coaches. It takes about two minutes.</p>
      <LoginForm founder next="/start" initialMode="signup" />
      <p className="kl-note">{back}</p>
      {legal}
    </div>
  );
  return (
    <div className="kl-gate choose">
      <button type="button" className="hp-btn" onClick={() => setPane('start')}>Start your league</button>
      <a href="/auth/demo" className="hp-btn line">Try the demo league</a>
    </div>
  );
}

/** A button elsewhere on the page that opens a sign-in pane, and brings it into view if it's off screen. */
export function GateLink({ to, className, children }: { to: Pane; className?: string; children: React.ReactNode }) {
  const open = () => {
    window.dispatchEvent(new CustomEvent('kl-gate', { detail: to }));
    requestAnimationFrame(() => document.getElementById('sign-in')?.scrollIntoView({ block: 'nearest' }));
  };
  return <button type="button" className={className} onClick={open}>{children}</button>;
}

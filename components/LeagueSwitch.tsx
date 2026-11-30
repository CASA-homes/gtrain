'use client';
// Header league button: your club badge + the league you're in. Opens a menu with your club, every league you're
// in (one tap to switch) and starting or joining another.
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { switchLeague } from '@/app/actions/league';
import type { MyLeague } from '@/components/NavSettings';

export function LeagueSwitch({ leagues, current, myTeamId, shortCode, logo, guest }: {
  leagues: MyLeague[]; current: number; myTeamId: number; shortCode: string; logo: string | null; guest: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const here = leagues.find((l) => l.id === current);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const go = (id: number) => { setBusy(id); start(async () => { const r = await switchLeague(id); if (r.ok) { setOpen(false); router.push('/clubhouse'); router.refresh(); } setBusy(null); }); };
  const badge = logo
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={logo} alt="" className="nav-me-logo" />
    : <span>{guest ? 'G' : shortCode}</span>;
  return (
    <div className="nav-lg" ref={ref}>
      <button type="button" className="nav-me" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} title={here?.name ?? 'My league'}>
        {badge}<em>{here?.name ?? 'My league'}</em>
        <svg className="nav-lg-chev" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="nav-lg-menu" role="menu">
          <Link href={guest ? '/live' : `/clubhouse/${myTeamId}`} className="nav-lg-row club" role="menuitem" onClick={() => setOpen(false)}>
            {badge}<b>{guest ? 'Matchday' : 'My club'}</b><small>{here?.name}</small>
          </Link>
          <span className="nav-lg-h">Your leagues</span>
          {leagues.map((l) => (
            <button key={l.id} type="button" role="menuitemradio" aria-checked={l.id === current} className={`nav-lg-row${l.id === current ? ' cur' : ''}`}
              disabled={pending || l.id === current} onClick={() => go(l.id)}>
              <i aria-hidden="true">{l.name.slice(0, 1).toUpperCase()}</i><b>{l.name}</b>
              <small>{l.id === current ? 'Viewing' : busy === l.id ? 'Switching…' : l.is_commish ? 'Commish' : 'Switch'}</small>
            </button>
          ))}
          <form className="nav-lg-join" onSubmit={(e) => { e.preventDefault(); const c = code.trim().toUpperCase(); if (c) { setOpen(false); router.push(`/join/${encodeURIComponent(c)}`); } }}>
            <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="League code" autoCapitalize="characters" aria-label="Join a league with its code" />
            <button className="btn dark" disabled={!code.trim()}>Join</button>
          </form>
          <a href="/start" className="nav-lg-row start" onClick={() => setOpen(false)}><i aria-hidden="true">+</i><b>Start a new league</b><small /></a>
        </div>
      )}
    </div>
  );
}

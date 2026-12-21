'use client';
// League settings › Clubs: the commish adds or removes a club until the draft starts. Only an empty club (no coach,
// no players, no contracts, no traded picks) can go. 4 to 16 clubs.
import { useState, useTransition } from 'react';
import { addClub, removeClub } from '@/app/(app)/league/settings/club-actions';

type Club = { id: number; name: string; coach: string | null };

export function LeagueClubs({ clubs }: { clubs: Club[] }) {
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [sure, setSure] = useState<number | null>(null);
  const [busy, start] = useTransition();
  const go = (p: Promise<{ ok: boolean; message: string }>, after?: () => void) => start(async () => { const r = await p; setMsg(r); if (r.ok) after?.(); setSure(null); });

  return (
    <section className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }} aria-labelledby="lc-h">
      <h2 id="lc-h" className="h2" style={{ fontSize: 18, margin: 0 }}>Clubs · {clubs.length}</h2>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>Add or remove clubs until the draft starts, between 4 and 16. Draft picks are renumbered for you. Only a club with no coach and no players can be removed.</p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {clubs.map((c) => (
          <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: '1px solid var(--line)', fontSize: 14 }}>
            <b style={{ flex: 1 }}>{c.name}</b>
            <span className="muted" style={{ fontSize: 13 }}>{c.coach ?? 'No coach yet'}</span>
            {!c.coach && clubs.length > 4 && (sure === c.id
              ? <><button className="lg-btn" style={{ background: '#b3402e', padding: '6px 12px' }} disabled={busy} onClick={() => go(removeClub(c.id))}>Remove {c.name}</button>
                  <button className="lg-alt" style={{ padding: '6px 10px' }} onClick={() => setSure(null)}>Keep</button></>
              : <button className="lg-alt" style={{ padding: '6px 10px' }} onClick={() => setSure(c.id)}>Remove</button>)}
          </li>
        ))}
      </ul>
      {clubs.length < 16 && (
        <form style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); go(addClub(name), () => setName('')); }}>
          <label className="sr-only" htmlFor="lc-name">New club name</label>
          <input id="lc-name" className="lg-in" style={{ flex: '1 1 200px' }} placeholder="New club name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="lg-btn" disabled={busy || !name.trim()}>{busy ? 'Saving…' : 'Add club'}</button>
        </form>
      )}
      {msg && <p role="status" style={{ margin: 0, fontSize: 13, color: msg.ok ? '#1f6b3a' : '#b3402e' }}>{msg.message}</p>}
    </section>
  );
}

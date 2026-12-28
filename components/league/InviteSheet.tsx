'use client';
// "Fill your league". One panel showing which clubs have a coach and an Invite a coach button that opens the code and
// link, for every coach. The commish also gets Approve / Decline for anyone waiting, and can make a new code. Used on the League page and in League settings.
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import './invite.css';

export type JoinAdmin = {
  code: string | null;
  requests: { id: number; email: string; team_id: number | null; club: string | null; at: string }[];
  open: { id: number; name: string }[];
};
type Club = { id: number; name: string; short_code?: string | null };

const short = (name: string) => {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.slice(0, 3).map((w) => w[0]).join('') : name.slice(0, 3)).toUpperCase();
};
const Plus = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="9" cy="8" r="4" /><path d="M2 20c0-4 3-6 7-6s7 2 7 6M19 7v6M16 10h6" /></svg>
);

/** popup: the League page. Only a small button on the page; the sheet opens by itself once a day until every club has a coach. */
export function FillLeague({ admin, clubs, league, commish, popup }: { admin: JoinAdmin; clubs: Club[]; league: string; commish: boolean; popup?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const dlg = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState('');
  const [pick, setPick] = useState<Record<number, number>>({});
  const openIds = new Set(admin.open.map((o) => o.id));
  const coached = clubs.filter((c) => !openIds.has(c.id));
  const full = admin.open.length === 0;
  const link = admin.code ? `https://keeperhq.au/join/${admin.code}` : '';

  const show = () => { setNote(''); if (!dlg.current?.open) dlg.current?.showModal(); };
  // The settings menu links here with ?invite=1.
  const wants = params.get('invite') === '1';
  useEffect(() => { if (wants && dlg.current && !dlg.current.open) dlg.current.showModal(); }, [wants]);

  useEffect(() => {
    if (!popup) return;
    const key = `khq-fill-${popup}`;
    try { if (Date.now() - Number(localStorage.getItem(key) ?? 0) < 20 * 3600e3) return; localStorage.setItem(key, String(Date.now())); } catch { return; }
    if (dlg.current && !dlg.current.open) dlg.current.showModal();
  }, [popup]);

  const act = (fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string, say: (r: { ok: boolean; text: string }) => void) => start(async () => {
    const { error } = await fn();
    say(error ? { ok: false, text: error.message } : { ok: true, text: ok });
    if (!error) router.refresh();
  });
  const copy = async (text: string, ok: string) => {
    try { await navigator.clipboard.writeText(text); setNote(ok); } catch { setNote('Couldn’t copy it. Press and hold the link below instead.'); }
  };
  const share = async () => {
    if (!navigator.share) { await copy(link, 'Invite link copied. Paste it in a message.'); return; }
    try { await navigator.share({ title: `Join ${league} on Keeper HQ`, text: `Join ${league} on Keeper HQ. Tap the link and pick your club:`, url: link }); }
    catch (e) { if ((e as Error).name !== 'AbortError') await copy(link, 'Invite link copied. Paste it in a message.'); }
  };

  const waiting = admin.requests.length > 0 && (
        <section className="fl-wait" aria-labelledby="fl-wait-h">
          <h2 id="fl-wait-h">{admin.requests.length === 1 ? '1 coach is waiting' : `${admin.requests.length} coaches are waiting`}</h2>
          {admin.requests.map((r) => {
            const taken = r.team_id != null && !openIds.has(r.team_id);
            const to = pick[r.id] ?? (taken ? undefined : r.team_id ?? undefined);
            return (
              <div key={r.id} className="fl-req">
                <p><b>{r.email}</b> wants <b>{r.club ?? 'a club'}</b>{taken && ', which already has a coach'}</p>
                <div className="fl-acts">
                  <label><span className="sr-only">Club for {r.email}</span>
                    <select value={to ?? ''} onChange={(e) => setPick({ ...pick, [r.id]: Number(e.target.value) })}>
                      {to == null && <option value="" disabled>Pick a club</option>}
                      {admin.open.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                  </label>
                  <button type="button" className="fl-btn" disabled={pending || to == null} onClick={() => act(() => createClient().rpc('join_decide', { p_id: r.id, p_approve: true, p_team: to }), `${r.email} is in.`, setMsg)}>Approve</button>
                  <button type="button" className="fl-btn alt" disabled={pending} onClick={() => act(() => createClient().rpc('join_decide', { p_id: r.id, p_approve: false }), `${r.email} declined.`, setMsg)}>Decline</button>
                </div>
              </div>
            );
          })}
        </section>
      );
  const tiles = (
        <ul className="fl-clubs">
          {coached.map((c) => <li key={c.id} title={c.name}><span aria-hidden="true">{(c.short_code || short(c.name)).slice(0, 4)}</span><span className="sr-only">{c.name} has a coach</span></li>)}
          {admin.open.map((c) => <li key={c.id} className="open" title={`${c.name} needs a coach`}><span aria-hidden="true">+</span><span className="sr-only">{c.name} needs a coach</span></li>)}
        </ul>
  );

  return (
    <>
      {popup ? (
        <button type="button" className="fl-pill" onClick={show}>{admin.requests.length > 0 ? `${admin.requests.length} waiting to join` : 'Invite a coach'}</button>
      ) : <>{waiting}
      <section className={`fl-card${full ? ' full' : ''}`} aria-labelledby="fl-h">
        <div className="fl-top"><h2 id="fl-h">{full ? 'Your league is full' : 'Fill your league'}</h2><span>{coached.length} of {clubs.length} clubs</span></div>
        {tiles}
        <button type="button" className={`fl-btn big${full ? ' alt' : ''}`} onClick={show}><Plus />{full ? 'League code and link' : 'Invite a coach'}</button>
        {msg && <p className={`fl-msg${msg.ok ? '' : ' err'}`} role="status">{msg.text}</p>}
      </section>
      </>}

      <dialog ref={dlg} className="fl-sheet" aria-labelledby="fl-sheet-h" onClose={() => { if (wants) router.replace('/league/settings?g=coaches', { scroll: false }); }} onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}>
        <div className="fl-in">
          <div className="fl-top"><h2 id="fl-sheet-h">{popup ? 'Fill your league' : 'Invite a coach'}</h2><button type="button" className="fl-x" aria-label="Close" onClick={() => dlg.current?.close()}>✕</button></div>
          {popup && <><p className="fl-p">{coached.length} of {clubs.length} clubs have a coach.</p>{tiles}{waiting}{msg && <p className={`fl-msg${msg.ok ? '' : ' err'}`} role="status">{msg.text}</p>}</>}
          <p className="fl-p">They tap the link, sign up and pick a club, then {commish ? 'you approve' : 'your commish approves'} them.</p>
          <div className="fl-code"><span>League code</span><b>{admin.code ?? '–'}</b></div>
          <button type="button" className="fl-btn big" disabled={!link} onClick={share}>Share invite link</button>
          <div className="fl-two">
            <button type="button" className="fl-btn alt" disabled={!link} onClick={() => copy(link, 'Invite link copied.')}>Copy link</button>
            <button type="button" className="fl-btn alt" disabled={!link} onClick={() => copy(admin.code ?? '', 'League code copied.')}>Copy code</button>
          </div>
          <p className="fl-msg" role="status">{note}</p>
          <p className="fl-link">{link}</p>
          {full
            ? <p className="fl-p">Every club has a coach, so nobody else can join right now.</p>
            : <div><b>{admin.open.length === 1 ? '1 club needs a coach' : `${admin.open.length} clubs need a coach`}</b><p className="fl-p">{admin.open.map((o) => o.name).join(', ')}</p></div>}
          {commish && <button type="button" className="fl-new" disabled={pending} onClick={() => { if (confirm('Make a new code? The old link stops working.')) act(() => createClient().rpc('join_reset_code'), 'New code made. Share the new link.', (r) => setNote(r.text)); }}>Make a new code</button>}
        </div>
      </dialog>
    </>
  );
}

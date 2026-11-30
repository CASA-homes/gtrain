'use client';
import { useState, useTransition } from 'react';
import { deleteMyAccount, saveMyName } from '@/app/(app)/account/actions';

export function NameForm({ initial }: { initial: string }) {
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="pf-form" onSubmit={(e) => { e.preventDefault(); start(async () => setMsg(await saveMyName(v))); }}>
      <label className="pf-lab">Your name<input className="input" value={v} maxLength={40} onChange={(e) => { setV(e.target.value); setMsg(null); }} placeholder="Christian Lopez" /></label>
      <div className="pf-acts">
        <button className="btn dark" disabled={pending || v.trim() === initial.trim()}>{pending ? 'Saving…' : 'Save'}</button>
        {msg && <span className={msg.ok ? 'pf-ok' : 'pf-err'} role="status">{msg.message}</span>}
      </div>
    </form>
  );
}

export function DeleteAccount({ blockers }: { blockers: string[] }) {
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) return <button type="button" className="btn pf-danger" onClick={() => setOpen(true)}>Delete my account</button>;
  return (
    <div className="pf-del">
      <p>This can’t be undone. Your login, your place in every league (your club goes back to “no coach yet”), your watchlist, notifications and your own listings and offers are deleted. Chat messages, news and trades stay in the league without your name.</p>
      {blockers.length > 0 && <p className="pf-err">You’re the only commish of {blockers.join(', ')}. Make another coach commish there first.</p>}
      <label className="pf-lab">Type DELETE to confirm<input className="input" value={txt} onChange={(e) => { setTxt(e.target.value); setErr(null); }} autoCapitalize="characters" autoComplete="off" /></label>
      <div className="pf-acts">
        <button type="button" className="btn pf-danger-solid" disabled={pending || txt.trim().toUpperCase() !== 'DELETE' || blockers.length > 0}
          onClick={() => start(async () => { const r = await deleteMyAccount(txt); if (r.ok) window.location.href = '/?deleted=1'; else setErr(r.message); })}>
          {pending ? 'Deleting…' : 'Delete my account'}
        </button>
        <button type="button" className="btn" onClick={() => { setOpen(false); setTxt(''); setErr(null); }}>Cancel</button>
      </div>
      {err && <p className="pf-err" role="alert">{err}</p>}
    </div>
  );
}

/** Opens the "Get the app" sheet (InstallPrompt listens for this). */
export function GetAppButton() {
  return <button type="button" className="btn" onClick={() => window.dispatchEvent(new Event('khq:install'))}>Get the app on this phone</button>;
}

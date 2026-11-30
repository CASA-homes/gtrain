'use client';
// "Get the Keeper HQ app" sheet for phones. Keeper HQ installs from the browser to the home screen and opens full
// screen like an app. Android Chrome gets a one-tap Install button when it offers one; every other phone browser
// gets the steps for that browser. Shows a couple of seconds into a phone visit, hides once installed and for
// 7 days after "Not now". The Profile page's "Get the app" button opens it any time (event khq:install).
import { useEffect, useState } from 'react';

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Mode = 'android-1tap' | 'android' | 'samsung' | 'ios-safari' | 'ios-chrome' | 'ios-other' | 'installed';
const KEY = 'khq_install_snooze';
const SNOOZE_DAYS = 7;

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
function detect(): Mode | null {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const android = /Android/i.test(ua);
  if (ios) return /CriOS/i.test(ua) ? 'ios-chrome' : /FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV|Line\//i.test(ua) ? 'ios-other' : 'ios-safari';
  if (android) return /SamsungBrowser/i.test(ua) ? 'samsung' : 'android';
  return null;
}

const Share = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>;
const Dots = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-label="Menu"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>;
const Plus = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;

function Steps({ mode }: { mode: Mode }) {
  const s = (items: React.ReactNode[]) => <ol className="ip-steps">{items.map((x, i) => <li key={i}><span>{i + 1}</span><div>{x}</div></li>)}</ol>;
  switch (mode) {
    case 'ios-safari': return s([<>Tap <b>Share</b> <Share /> at the bottom of Safari</>, <>Scroll down and tap <b>Add to Home Screen</b> <Plus /></>, <>Tap <b>Add</b>. Keeper HQ is on your home screen</>]);
    case 'ios-chrome': return s([<>Tap <b>Share</b> <Share /> in the address bar (top right)</>, <>Tap <b>Add to Home Screen</b> <Plus /></>, <>Tap <b>Add</b>. Keeper HQ is on your home screen</>]);
    case 'ios-other': return s([<>Open <b>keeperhq.au</b> in <b>Safari</b></>, <>Tap <b>Share</b> <Share />, then <b>Add to Home Screen</b> <Plus /></>, <>Tap <b>Add</b></>]);
    case 'samsung': return s([<>Tap the menu <b>☰</b> at the bottom</>, <>Tap <b>Add page to</b>, then <b>Home screen</b></>, <>Tap <b>Add</b></>]);
    case 'android': return s([<>Tap the menu <Dots /> top right in Chrome</>, <>Tap <b>Install app</b> (or <b>Add to Home screen</b>)</>, <>Tap <b>Install</b></>]);
    default: return null;
  }
}

export function InstallPrompt() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [evt, setEvt] = useState<BIP | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    let bip: BIP | null = null;
    const onBip = (e: Event) => { e.preventDefault(); bip = e as BIP; setEvt(bip); setMode((m) => (m === 'android' ? 'android-1tap' : m)); };
    window.addEventListener('beforeinstallprompt', onBip);
    // "Get the app" from the Profile page: open now, whatever the snooze.
    const onAsk = () => {
      if (isStandalone()) { setMode('installed'); return; }
      const m = detect() ?? 'android';
      setMode(m === 'android' && bip ? 'android-1tap' : m);
    };
    window.addEventListener('khq:install', onAsk);
    const onInstalled = () => setMode(null);
    window.addEventListener('appinstalled', onInstalled);

    let t: ReturnType<typeof setTimeout> | undefined;
    if (!isStandalone()) {
      let snoozed = false;
      try { snoozed = Number(localStorage.getItem(KEY) || 0) > Date.now(); } catch { /* storage off */ }
      const m = detect();
      if (m && !snoozed) t = setTimeout(() => setMode(m === 'android' && bip ? 'android-1tap' : m), 2500);
    }
    return () => { window.removeEventListener('beforeinstallprompt', onBip); window.removeEventListener('khq:install', onAsk); window.removeEventListener('appinstalled', onInstalled); if (t) clearTimeout(t); };
  }, []);

  const close = () => { try { localStorage.setItem(KEY, String(Date.now() + SNOOZE_DAYS * 864e5)); } catch { /* storage off */ } setMode(null); };
  if (!mode) return null;
  return (
    <div className="ip" role="dialog" aria-label="Get the Keeper HQ app">
      <div className="ip-top">
        <img src="/icons/icon-192.png?v=3" alt="" width={48} height={48} />
        <div className="ip-head">
          <b>{mode === 'installed' ? 'You’re using the app' : 'Get the Keeper HQ app'}</b>
          <span>{mode === 'installed' ? 'Keeper HQ is already on your home screen.' : 'Free. Opens full screen from your home screen, with notifications for clauses, offers and deadlines.'}</span>
        </div>
        <button className="ip-x" onClick={close} aria-label="Close">×</button>
      </div>
      {mode !== 'installed' && mode !== 'android-1tap' && <Steps mode={mode} />}
      <div className="ip-acts">
        {mode === 'android-1tap' && evt && <button className="ip-go" onClick={async () => { await evt.prompt(); const r = await evt.userChoice.catch(() => null); setEvt(null); setMode(r?.outcome === 'accepted' ? null : 'android'); }}>Install app</button>}
        <button className="ip-no" onClick={close}>{mode === 'installed' ? 'Close' : 'Not now'}</button>
      </div>
    </div>
  );
}

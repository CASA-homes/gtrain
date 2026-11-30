'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Push notifications for this device: turn on (asks the browser, subscribes, saves the subscription), send a test,
// turn off. Lives in the settings menu.

const VAPID_PUBLIC = 'BLxhf4v4h8MMJsPC9TV62fTZY0U6tilFgH79JWrp4ytEMN3Wf1V3zcSKQmW_Qd5O3HvzVDxDmk0hwxpvwFvIcTw';

type State = 'loading' | 'unsupported' | 'ios-install' | 'blocked' | 'off' | 'on';

function keyBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration('/');
  return existing ?? navigator.serviceWorker.register('/sw.js');
}

export function PushToggle() {
  const [state, setState] = useState<State>('loading');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        setState(isIos() && !standalone() ? 'ios-install' : 'unsupported'); return;
      }
      if (Notification.permission === 'denied') { setState('blocked'); return; }
      try {
        const reg = await navigator.serviceWorker.getRegistration('/');
        const sub = await reg?.pushManager.getSubscription();
        setState(sub && Notification.permission === 'granted' ? 'on' : 'off');
      } catch { setState('off'); }
    })();
  }, []);

  const turnOn = async () => {
    setBusy(true); setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { setState(perm === 'denied' ? 'blocked' : 'off'); return; }
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) });
      const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const supabase = createClient();
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('push_subscriptions').upsert(
        { user_id: u.user?.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) },
        { onConflict: 'endpoint' });
      if (error) throw new Error(error.message);
      setState('on'); setMsg('Notifications are on for this device.');
    } catch (e) {
      setMsg(`Couldn’t turn them on: ${(e as Error).message}`);
    } finally { setBusy(false); }
  };

  const turnOff = async () => {
    setBusy(true); setMsg(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await createClient().from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      setState('off'); setMsg('Notifications are off for this device.');
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };

  const test = async () => {
    setBusy(true); setMsg(null);
    const { error } = await createClient().rpc('push_test');
    setBusy(false);
    setMsg(error ? error.message : 'Test sent. It should arrive in a few seconds.');
  };

  return (
    <div className="nset-sec">
      <span className="nset-h">Notifications</span>
      {state === 'loading' && <span className="nset-note">Checking this device…</span>}
      {state === 'unsupported' && <span className="nset-note">This browser can’t receive notifications.</span>}
      {state === 'ios-install' && <span className="nset-note">On iPhone, add Keeper HQ to your home screen first (Share → Add to Home Screen), then open it from there.</span>}
      {state === 'blocked' && <span className="nset-note">Notifications are blocked for this site. Allow them in your browser’s site settings, then come back.</span>}
      {state === 'off' && <button type="button" className="nset-row" onClick={turnOn} disabled={busy}><b>Turn on notifications</b><span>Release clauses, offers and deadlines</span></button>}
      {state === 'on' && <>
        <button type="button" className="nset-row" onClick={test} disabled={busy}><b>Send me a test</b><span>Check this device gets them</span></button>
        <button type="button" className="nset-row" onClick={turnOff} disabled={busy}><b>Turn off on this device</b><span /></button>
      </>}
      {msg && <span className="nset-note" role="status">{msg}</span>}
    </div>
  );
}

// push-send: delivers queued push notifications (push_outbox) to every device each user has subscribed
// (push_subscriptions). Called by the database (pg_net) right after something is queued, and every 5 minutes as a
// sweep. Takes no input and returns only counts, so it's safe to leave open (verify_jwt off).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

Deno.serve(async () => {
  const { data: keys, error: kErr } = await db.rpc('push_vapid');
  if (kErr || !keys?.private) return new Response(JSON.stringify({ error: 'no keys' }), { status: 500 });
  webpush.setVapidDetails('mailto:hello@keeperhq.au', keys.public, keys.private);

  const { data: rows } = await db.from('push_outbox').select('*').is('sent_at', null).order('created_at').limit(100);
  let sent = 0, failed = 0, gone = 0;
  for (const m of rows ?? []) {
    // Claim the row first so two runs never send the same message twice.
    const { data: claimed } = await db.from('push_outbox').update({ sent_at: new Date().toISOString(), result: 'sending' }).eq('id', m.id).is('sent_at', null).select('id');
    if (!claimed?.length) continue;
    const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', m.user_id);
    if (!subs?.length) { await db.from('push_outbox').update({ result: 'no devices' }).eq('id', m.id); continue; }
    const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url ?? '/', tag: m.tag ?? undefined });
    const results: string[] = [];
    for (const s of subs) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24, urgency: 'high' });
        await db.from('push_subscriptions').update({ last_ok_at: new Date().toISOString() }).eq('id', s.id);
        results.push('ok'); sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode ?? 0;
        if (code === 404 || code === 410) { await db.from('push_subscriptions').delete().eq('id', s.id); gone++; results.push('gone'); }
        else { results.push(`err ${code}`); failed++; }
      }
    }
    await db.from('push_outbox').update({ result: results.join(',') }).eq('id', m.id);
  }
  return new Response(JSON.stringify({ queued: rows?.length ?? 0, sent, failed, gone }), { headers: { 'Content-Type': 'application/json' } });
});

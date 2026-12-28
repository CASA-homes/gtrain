'use client';
// Keeps an open page honest about trades: looks for a new offer, counter, answer or message while the tab is showing (more
// often on the trade desk) and refreshes the page when there is one.
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

export function TradeWatch({ leagueId }: { leagueId: number }) {
  const router = useRouter();
  const desk = usePathname().startsWith('/market/desk');
  const seen = useRef<string | null>(null);
  useEffect(() => { seen.current = null; }, [leagueId]);
  useEffect(() => {
    let stop = false, busy = false;
    const look = async () => {
      if (stop || busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const sb = createClient();
        const [e, c] = await Promise.all([
          sb.from('desk_events').select('id').order('id', { ascending: false }).limit(1),
          sb.from('desk_comments').select('created_at').order('created_at', { ascending: false }).limit(1),
        ]);
        if (stop || e.error || c.error) return;
        const now = `${e.data?.[0]?.id ?? 0}|${c.data?.[0]?.created_at ?? ''}`;
        if (seen.current != null && seen.current !== now) router.refresh();
        seen.current = now;
      } finally { busy = false; }
    };
    look();
    const t = setInterval(look, desk ? 15_000 : 60_000);
    document.addEventListener('visibilitychange', look);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [desk, leagueId, router]);
  return null;
}

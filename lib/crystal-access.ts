import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type { Me } from '@/lib/data';

// Crystal Ball is a per-coach add-on (coach_addons, migration 0127), on any league plan. Free to turn on in 2027.
export const hasAddon = cache(async (addon: 'crystal_ball'): Promise<boolean> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('coach_addons').select('paid_until, source').eq('addon', addon).maybeSingle();
  if (error || !data) return false;
  const row = data as { paid_until: string | null; source: string };
  return row.source === 'free_2027' || !row.paid_until || new Date(row.paid_until).getTime() > Date.now();
});

export async function crystalUnlocked(me: Me | null): Promise<boolean> {
  if (!me || me.is_guest) return false;
  return hasAddon('crystal_ball');
}

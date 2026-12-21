'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getMe } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';

/** Turn the Crystal Ball add-on on for this coach (free in 2027). */
export async function turnOnCrystal(form: FormData) {
  const me = await getMe();
  if (!me || me.is_guest) redirect('/');
  const { error } = await (await createClient()).rpc('addon_on', { p_addon: 'crystal_ball' });
  revalidatePath('/', 'layout');
  const back = String(form.get('back') ?? '/draft/crystal-ball');
  redirect(error ? `${back}?error=1` : back.startsWith('/') ? back : '/draft/crystal-ball');
}

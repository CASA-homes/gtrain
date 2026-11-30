'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export type Res = { ok: boolean; message: string };

/** The name other coaches see, in every league you're in. */
export async function saveMyName(name: string): Promise<Res> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_my_name', { n: name });
  if (error) return { ok: false, message: error.message };
  revalidatePath('/', 'layout');
  return { ok: true, message: name.trim() ? 'Name saved.' : 'Name cleared.' };
}

/** Delete the signed-in account for good, then sign out. */
export async function deleteMyAccount(confirm: string): Promise<Res> {
  if (confirm.trim().toUpperCase() !== 'DELETE') return { ok: false, message: 'Type DELETE to confirm.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_my_account');
  if (error) return { ok: false, message: error.message };
  await supabase.auth.signOut();
  return { ok: true, message: 'Your account has been deleted.' };
}

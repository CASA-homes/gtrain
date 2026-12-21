'use server';
// League economy: the commish saves the stock market switch, the season top-up and the payout split, pays the season
// out of the league bank, or cashes out the stock market. All of it runs in the database (supabase/migrations/0124).
import { revalidatePath } from 'next/cache';
import { getMe } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Result } from '@/app/(app)/contracts/actions';

export type Split = { premier: number; runner: number; minor: number; even: number; catchup: number; keep: number };

async function run(fn: string, args: Record<string, unknown>, done: (data: unknown) => string): Promise<Result> {
  if (!(await getMe())?.is_commish) return { ok: false, message: 'Only the commish can change the league economy.' };
  const { data, error } = await (await createClient()).rpc(fn, args);
  if (error) return { ok: false, message: error.message.replace(/^.*?ERROR:\s*/, '') };
  revalidatePath('/', 'layout');
  return { ok: true, message: done(data) };
}
const kt = (n: unknown) => `${Number(n).toLocaleString('en-AU')} KT`;

export async function saveEconomy(sharesOpen: boolean, topup: number, split: Split) {
  return run('kc_set_economy', { p_shares_open: sharesOpen, p_topup: Math.round(topup), p_payout: split }, () => 'Saved. Every coach can see the new settings.');
}
export async function payOutSeason(premier: number | null, runner: number | null, minor: number | null) {
  return run('kc_payout_season', { p_premier: premier, p_runner: runner, p_minor: minor }, (n) => `Paid out ${kt(n)}. Every club’s token record shows what it got.`);
}
export async function cashOutShares() {
  return run('kc_shares_cash_out', {}, (n) => `Stock market closed. ${kt(n)} paid back to the clubs that held shares.`);
}

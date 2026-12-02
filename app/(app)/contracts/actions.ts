'use server';
// Every change goes through a database function (migrations 0030–0033), which checks the rules and who's allowed.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient, currentLeagueId } from '@/lib/supabase/server';
import { getCoach, getMe } from '@/lib/data';

export interface Result { ok: boolean; message: string }

async function run(fn: string, args: Record<string, unknown>, done: (data: unknown) => string): Promise<Result> {
  const me = await getMe();
  if (!me) return { ok: false, message: 'Sign in first.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, message: error.message.replace(/^.*?ERROR:\s*/, '') };
  revalidatePath('/', 'layout');
  return { ok: true, message: done(data) };
}

const kt = (n: unknown) => `${Number(n).toLocaleString('en-AU')} KT`;

// Coaches
/** Commish: void, restore or edit a contract. */
export async function adminContract(contractId: number, action: 'void' | 'restore' | 'edit', salary?: number | null, end?: number | null) {
  return run('kc_admin_contract', { cid: contractId, p_action: action, p_salary: salary ?? null, p_end: end ?? null },
    (r) => (r === 'voided' ? 'Contract voided.' : r === 'restored' ? 'Contract restored.' : 'Contract updated.'));
}
/** Commish: release a player (e.g. a club still over the cap after deadline day). */
export async function adminUnlock(contractId: number | null, teamId: number | null) {
  const me = await getMe();
  if (!me?.is_commish) return { ok: false, message: 'Only the commish can do that.' };
  return run('kc_unlock_contracts', { cid: contractId, t: teamId }, (n) => `${n} contract${Number(n) === 1 ? '' : 's'} unlocked. They’re provisional again.`);
}
export async function adminRelease(contractId: number) {
  const me = await getMe();
  if (!me?.is_commish) return { ok: false, message: 'Only the commish can do that.' };
  return run('kc_release', { cid: contractId }, (d) => `Released. $${Number(d)}k dead money.`);
}
export async function signOwn(playerId: number, years: number, tier: string) {
  if (!(await getCoach())) return { ok: false, message: 'Guests can only look.' };
  return run('kc_sign_own', { pid: playerId, p_years: years, new_tier: tier }, (s) => `Signed: ${years} year${years > 1 ? 's' : ''} at $${Number(s)}k a year.`);
}
export async function extendPlayer(contractId: number, years: number, tier: string) {
  if (!(await getCoach())) return { ok: false, message: 'Guests can only look.' };
  return run('kc_extend', { cid: contractId, p_years: years, new_tier: tier }, (s) => `Extended: ${years} years at $${Number(s)}k a year from next season.`);
}
export async function setTier(contractId: number, tier: string) {
  return run('kc_set_tier', { cid: contractId, new_tier: tier }, () => 'Release clause updated.');
}
export async function releasePlayer(contractId: number) {
  return run('kc_release', { cid: contractId }, (d) => `Delisted. $${d}k of dead money stays on your cap this season. He's a free agent and goes into the draft pool.`);
}
export async function listAuction(contractId: number, reserve: number, hours: number) {
  return run('kc_list_auction', { cid: contractId, reserve: Math.max(0, Math.round(reserve)), hours: Math.round(hours) }, () => 'Listed. The auction is live on the Transfer Market.');
}
export async function cancelAuction(auctionId: number) {
  return run('kc_cancel_auction', { aid: auctionId }, () => 'Auction cancelled.');
}
export async function bid(auctionId: number, amount: number) {
  return run('kc_bid', { aid: auctionId, amount: Math.round(amount) }, () => `Bid of ${kt(amount)} placed.`);
}
export async function settleAuction(auctionId: number) {
  return run('kc_settle', { aid: auctionId }, (d) => (d === 'sold' ? 'Sold. He joins the winner at season end.' : d === 'unsold' ? 'No valid bids: he stays put.' : 'Auction closed.'));
}
export async function buyClause(contractId: number, years: number, base?: number, tier: 'standard' | 'high' | 'none' = 'standard') {
  return run('kc_buy_offer', { cid: contractId, p_years: years, p_base: base ?? null, p_tier: tier }, () => 'Clause paid. His club has 48 hours to keep him. If they don’t, he’s yours: straight away if a window is open, otherwise at season’s end.');
}
export async function matchClaim(claimId: number) {
  return run('kc_match', { claim_id: claimId }, () => 'Kept. He stays on the new terms, the retention fee went to the league bank and the buyer got their KT back.');
}
export async function completeClaim(claimId: number) {
  return run('kc_complete_claim', { claim_id: claimId }, (d) => (d === 'completed' ? 'Done. He’s signed with his new club. The fee is in your bank, less the levy.' : 'The buy fell through and the buyer was refunded.'));
}
/** Commish: set the contract deadline, or null to go back to one month before the draft. */
export async function setDeadline(at: string | null) {
  return run('kc_set_deadline', { p_at: at }, (d) => `Contract deadline set: ${new Date(String(d)).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Perth' })} Perth time.`);
}
export async function acceptOffer(offerId: number) {
  return run('kc_accept_offer', { oid: offerId }, () => 'Offer accepted. The fee is in your bank. He plays out the season with you, then moves.');
}
export async function lockIn(teamId: number) {
  return run('kc_lockin', { t: teamId }, (d) => (d === 'deficit' ? 'Locked in with a deficit. Next year’s keeper cap drops by that amount.' : 'Locked in: you’re under the keeper cap.'));
}
/** Offer for a contracted player: opens a trade desk with him coming to you. */
export async function offerForPlayer(playerId: number, ownerTeamId: number, name: string) {
  const me = await getCoach();
  if (!me) redirect('/login');
  const supabase = await createClient();
  const { data, error } = await supabase.from('desks').insert({ team_id: me.team_id, title: `Offer for ${name}`, details: null }).select('id').single();
  if (error || !data) redirect(`/players/${playerId}?error=${encodeURIComponent(error?.message ?? 'Couldn’t open a desk')}`);
  await supabase.from('desk_items').insert({ desk_id: data.id, from_team_id: ownerTeamId, to_team_id: me.team_id, added_by_team: me.team_id, player_id: playerId, pick_id: null });
  revalidatePath('/market/desk');
  redirect(`/market/desk/${data.id}`);
}
/** Rival coach: open offers on an out-of-contract player on another list, then go to the offer screen. */
export async function openUnsigned(playerId: number) {
  const me = await getCoach();
  if (!me) redirect('/login');
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('kc_open_unsigned', { pid: playerId });
  if (error) redirect(`/players/${playerId}?error=${encodeURIComponent(error.message)}`);
  redirect(`/contracts/offer/${Number(data)}`);
}
export async function tableOffer(faId: number, years: number, salary: number, tier: string, sweet: number, pickIds: number[]) {
  return run('kc_offer', { faid: faId, p_years: years, p_salary: Math.round(salary), new_tier: tier, sweet: Math.round(sweet), picks_in: pickIds }, (d) => `Offer tabled. Score ${d}.`);
}
export async function closeFreeAgent(faId: number) {
  return run('kc_close_fa', { faid: faId }, (d) => (d === 'signed' ? 'Closed: the best offer signed him.' : 'Closed with no offers: he goes back into the draft pool.'));
}

// Commish
export async function seedContracts() {
  return run('kc_seed', {}, (n) => `${n} contracts set up and every club has its starting bank.`);
}
export async function setWindow(open: boolean, kind: string, hours: number) {
  return run('kc_window', { p_open: open, p_kind: kind, p_hours: Math.round(hours) }, () => (open ? 'Window open.' : 'Window closed.'));
}
export async function grantTokens(teamId: number, amount: number, why: string) {
  return run('kc_grant', { t: teamId, amount: Math.round(amount), why }, () => `${amount > 0 ? 'Gave' : 'Took'} ${kt(Math.abs(amount))}.`);
}
/** Commish: give (positive) or take (negative) KT with a reason; shows on the club's token record. */
export async function commishAdjust(teamId: number, amount: number, why: string) {
  return run('kc_commish_adjust', { t: teamId, amount: Math.round(amount), why }, (m) => String(m));
}
/** Commish: rewind an open term deposit (KT back, no interest). */
export async function rewindDeposit(depositId: number) {
  return run('kc_rewind_deposit', { did: depositId }, (m) => String(m));
}
/** Commish: cancel a loan offer, or rewind an active loan (KT back to the lender, no interest). */
export async function rewindLoan(loanId: number) {
  return run('kc_rewind_loan', { lid: loanId }, (m) => String(m));
}
/** Commish: rewind a club's open deposits, cancel loan offers and put its bank back to the starting KT. */
export async function resetFinances(teamId: number) {
  return run('kc_reset_finances', { t: teamId }, (m) => String(m));
}
export async function chargeTax() {
  return run('kc_charge_tax', {}, (d) => `Luxury tax charged: ${kt(d)} shared among the bottom three.`);
}
export async function startMidseason() {
  return run('kc_start_midseason', {}, (n) => `Done. ${n} final-year players are now free agents.`);
}
export async function signDraftees() {
  return run('kc_sign_draftees', {}, (n) => `${n} draftees signed: rookies on rookie contracts (no clause all season), everyone else on redraft contracts (free agents at the mid-season window unless signed).`);
}
export async function draftReview(contractId: number, tier: string) {
  return run('kc_draft_review', { cid: contractId, new_tier: tier }, (sal) => `Done. He's on $${sal}k with ${tier === 'none' ? 'no clause' : `a ${tier} clause`}.`);
}
export async function rollover() {
  return run('kc_rollover', {}, (n) => `New season started. ${n} players are now free agents.`);
}
export async function faDeadline(hours: number) {
  return run('kc_fa_deadline', { hours: Math.round(hours) }, () => `Free-agent offers close in ${hours} hours.`);
}
export async function saveSettings(patch: Record<string, number | boolean>): Promise<Result> {
  const me = await getMe();
  if (!me?.is_commish) return { ok: false, message: 'Only the commish can change settings.' };
  const allowed = ['keeper_cap_k', 'season_cap_k', 'tax_line_k', 'tax_kt_per_k', 'start_kt', 'max_years', 'floor_def', 'floor_mid', 'floor_ruc', 'floor_fwd',
    'clause_std_pct', 'clause_high_pct', 'deficit_fee_kt', 'high_pct', 'none_pct', 'home_grown_pct', 'levy_pct', 'max_buys', 'deficit_max_k', 'hold_back_k'];
  const clean = Object.fromEntries(Object.entries(patch).filter(([k, v]) => allowed.includes(k) && Number.isFinite(Number(v))).map(([k, v]) => [k, k === 'tax_kt_per_k' ? Math.round(Number(v) * 100) / 100 : Math.round(Number(v))]));
  const supabase = await createClient();
  const { error } = await supabase.from('kc_settings').update({ ...clean, updated_at: new Date().toISOString() }).eq('league_id', await currentLeagueId());
  if (error) return { ok: false, message: error.message };
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Settings saved.' };
}

// Rookie slot, term deposits, loans
export async function setRookieSlot(playerId: number, season: number, on: boolean) {
  return run('kc_set_rookie_slot', { pid: playerId, p_season: season, p_on: on }, (d) => (d === 'set' ? `Done. He's your cap-free rookie for ${season}.` : 'Rookie slot cleared.'));
}
/** Commish: set (or clear) player drop day, when rookie slots lock. */
export async function setDropDay(iso: string | null): Promise<Result> {
  const me = await getMe();
  if (!me?.is_commish) return { ok: false, message: 'Only the commish can set drop day.' };
  const when = iso ? new Date(iso) : null;
  if (when && Number.isNaN(when.getTime())) return { ok: false, message: 'That date doesn’t look right.' };
  const supabase = await createClient();
  const { error } = await supabase.from('kc_settings').update({ rookie_lock_at: when ? when.toISOString() : null, updated_at: new Date().toISOString() }).eq('league_id', await currentLeagueId());
  if (error) return { ok: false, message: error.message };
  revalidatePath('/', 'layout');
  return { ok: true, message: when ? 'Drop day set. Rookie slots lock then.' : 'Drop day cleared.' };
}
// Player shares
export async function buyShares(playerId: number, n: number) {
  return run('kc_share_buy', { pid: playerId, n }, (paid) => `Bought ${n} share${n > 1 ? 's' : ''} for ${kt(paid)}.`);
}
export async function sellShares(playerId: number, n: number) {
  return run('kc_share_sell', { pid: playerId, n }, (got) => `Sold ${n} share${n > 1 ? 's' : ''}. ${kt(got)} back in your bank.`);
}
/** Commish: undo a club's shares in a player, refunded at what it paid. */
export async function rewindShares(teamId: number, playerId: number) {
  return run('kc_share_rewind', { p_team: teamId, pid: playerId }, (kt0) => `Rewound. ${kt(kt0)} refunded.`);
}

export async function makeDeposit(amount: number, months: number) {
  return run('kc_deposit', { amount, p_months: months }, () => `${kt(amount)} locked in a term deposit for ${months === 6 ? '6 months' : months === 12 ? '1 year' : '2 years'}.`);
}
export async function withdrawOffer(offerId: number) {
  return run('kc_withdraw_offer', { oid: offerId }, (kt0) => (Number(kt0) > 0 ? `Offer cancelled. ${kt(Number(kt0))} back in your bank.` : 'Offer cancelled.'));
}
export async function collectDeposits() {
  return run('kc_collect_deposits', {}, (n) => (Number(n) > 0 ? `${kt(Number(n))} collected.` : 'Nothing has matured yet.'));
}
export async function undoContract(contractId: number) {
  return run('kc_undo_contract', { cid: contractId }, () => 'Undone. He’s unsigned again.');
}
export async function lockContracts(contractId: number | null, teamId: number | null) {
  return run('kc_lock_contracts', { cid: contractId, t: teamId }, (n) => `${n} contract${n === 1 ? '' : 's'} locked.`);
}
export async function freshStart() {
  return run('kc_fresh_start', {}, (n) => `${n} contracts cleared. Every list is unsigned.`);
}
export async function offerLoan(borrower: number, amount: number, rate: number) {
  return run('kc_loan_offer', { p_borrower: borrower, amount, p_rate: rate }, () => `Loan of ${kt(amount)} offered at ${rate}%. It goes through when they accept.`);
}
export async function respondLoan(loanId: number, accept: boolean) {
  return run('kc_loan_respond', { lid: loanId, p_accept: accept }, (d) => (d === 'active' ? 'Loan accepted. The KT is in your bank.' : d === 'cancelled' ? 'Loan offer withdrawn.' : 'Loan declined.'));
}

/** Match the top offer on your pending free agent: he re-signs with you on the same years, salary and clause. */
export async function matchOffer(faId: number) {
  return run('kc_match_offer', { p_fa: faId }, () => 'Matched. He stays with you on the same terms from next season.');
}

/** Sign a redraft player to a full contract: market value less the home-grown discount, from this season. */
export async function signRedraft(contractId: number, years: number, tier: string) {
  return run('kc_redraft_sign', { cid: contractId, p_years: years, new_tier: tier }, (s) => `Signed: ${years} year${years > 1 ? 's' : ''} at $${Number(s)}k a year from this season. He’s off his redraft contract and safe from free agency.`);
}
/** Keep a redraft free agent by matching an offer at its terms. */
export async function matchRedraft(faId: number, offerId: number) {
  return run('kc_match_redraft', { p_fa: faId, p_offer: offerId }, (s) => `Matched. He stays at $${Number(s)}k a year and the other offers were refunded.`);
}
/** Commish: switch a draft day contract between rookie and redraft. */
export async function setDraftKind(contractId: number, rookie: boolean) {
  return run('kc_set_draft_kind', { cid: contractId, p_rookie: rookie }, (s) => `Done: ${rookie ? 'rookie' : 'redraft'} contract at $${Number(s)}k.`);
}

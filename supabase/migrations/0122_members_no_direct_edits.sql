-- Coaches could update any column of their own members row, including is_commish. The site changes names through
-- set_my_name() and joins through security-definer functions, so nobody needs to write to this table directly.
-- Applied to the live database 17 Dec 2026.
drop policy if exists "update own name" on public.members;
revoke insert, update, delete, truncate, references, trigger on public.members from anon, authenticated;

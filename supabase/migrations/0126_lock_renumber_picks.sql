-- league_renumber_picks takes a league id, so only league_add_club / league_remove_club (which check the commish) may call it.
revoke execute on function public.league_renumber_picks(int) from public, anon, authenticated;

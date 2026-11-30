-- Applied via MCP as commish_todo_over_contract_limit.
-- kc_over_limit(): clubs with more players contracted into the coming season than the keeper limit.
-- commish_todo(): after deadline day, adds "N clubs over the contracted limit" → /contracts/admin#over-limit,
-- where the commish delists the player each coach picks (kc_release already allows the commish).
create or replace function public.kc_over_limit()
 returns table(team_id int, kept int, lim int)
 language sql stable security definer set search_path to 'public'
as $$
  select c.team_id, count(distinct c.player_id)::int, coalesce(k.keepers, 18)
    from kc_settings k join kc_contracts c on c.league_id = k.league_id
   where k.league_id = public.current_league() and c.status = 'active' and c.start_season <= k.season and c.end_season >= k.season
   group by c.team_id, k.keepers
  having count(distinct c.player_id) > coalesce(k.keepers, 18);
$$;
revoke all on function public.kc_over_limit() from public, anon;
grant execute on function public.kc_over_limit() to authenticated;
-- commish_todo body: see the MCP migration (same as 0105's plus the overlimit block).

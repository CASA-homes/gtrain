-- Release clauses rise with the player. A clause was fixed at signing, so a player signed cheap who became a star kept a
-- bargain clause and was easy to poach, which undid the point of backing him early. Now it's the higher of the clause at
-- signing and the same percentage of his value today: it climbs as he does and never drops below where it started.
create or replace function public.kc_clause(cid bigint)
 returns integer language sql stable security definer set search_path to 'public'
as $function$
  select case
    when e.id is not null then case when e.tier = 'none' then null else greatest(coalesce(e.clause_kt, 0), public.kc_clause_at(e.player_id, e.tier, e.league_id)) end
    when c.tier in ('none', 'protected') or public.kc_is_pending(c.player_id)
         or (c.end_season <= k.season and k.midseason_at is not null) then null
    else greatest(coalesce(c.clause_kt, 0), public.kc_clause_at(c.player_id, c.tier, c.league_id)) end
    from kc_contracts c join kc_settings k on k.league_id = c.league_id
    left join lateral (select x.* from kc_contracts x where x.player_id = c.player_id and x.team_id = c.team_id and x.league_id = c.league_id
                        and x.status = 'pending' and x.how = 'extension' order by x.id desc limit 1) e on true
   where c.id = cid and c.league_id = public.current_league()
$function$;

-- Any coach in the league can see the league code and invite people. Requests (with emails) still go to the commish only,
-- and approving, declining and resetting the code stay commish-only (join_decide, join_reset_code are unchanged).
create or replace function public.join_admin()
 returns json
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select case when public.is_member() then json_build_object(
    'code', (select join_code from leagues where id = public.current_league()),
    'requests', case when public.is_commish() then coalesce((select json_agg(json_build_object('id', r.id, 'email', r.email, 'team_id', r.team_id, 'club', t.name, 'status', r.status, 'at', r.created_at) order by r.created_at desc)
                          from join_requests r left join teams t on t.id = r.team_id where r.league_id = public.current_league() and r.status = 'pending'), '[]'::json) else '[]'::json end,
    'open', coalesce((select json_agg(json_build_object('id', t.id, 'name', t.name) order by t.name) from teams t
                      where t.league_id = public.current_league() and not coalesce(t.is_guest, false)
                        and not exists (select 1 from members m where m.team_id = t.id and m.league_id = t.league_id)), '[]'::json)
  ) end
$function$;

-- Redraft signings are a fresh contract to the end of the season (no length choice, no 12-month lock); keep him for
-- next season with a normal extension. Players who agree to join another club after the mid-season window (and
-- off-season free agents poached before the deadline) move on deadline day. Off-season: offers on your unsigned
-- player are accepted or matched, like in-season free agents. The season rollover re-arms the deadline.

create or replace function public.kc_redraft_sign(cid bigint, p_years integer, new_tier text) returns integer
language plpgsql security definer set search_path = public as $$
declare c kc_contracts; k kc_settings; base int; sal int;
begin
  select * into k from kc_settings where league_id = public.current_league();
  select * into c from kc_contracts where id = cid and status = 'active' and league_id = public.current_league() for update;
  if c is null then raise exception 'That contract isn''t active'; end if;
  if not c.redraft then raise exception 'He isn''t on a redraft contract'; end if;
  if c.team_id is distinct from public.my_team_id() and not public.is_commish() then raise exception 'Only his club can sign him'; end if;
  if exists (select 1 from kc_offers o join kc_free_agents f on f.id = o.fa_id
              where f.player_id = c.player_id and f.status = 'open' and f.kind = 'redraft' and o.status = 'tabled' and f.league_id = c.league_id) then
    raise exception 'He has offers on the table. Match one or accept one';
  end if;
  if new_tier not in ('standard', 'high', 'none') then raise exception 'Pick a release clause'; end if;
  base := greatest(5, round(public.kc_rate(c.player_id) * public.kc_length_factor(1) * (100 - k.home_grown_pct) / 100.0))::int;
  sal := round(base * public.kc_premium(new_tier))::int;
  if public.kc_salary(c.team_id, k.season) - c.salary_k + sal > k.season_cap_k then
    raise exception 'His $%k would take you over the $%k cap in %', sal, k.season_cap_k, k.season;
  end if;
  update kc_contracts set base_k = base, salary_k = sal, tier = new_tier, end_season = k.season, redraft = false, home_grown = true, locked_until = null,
         clause_kt = case when new_tier = 'none' then null else public.kc_clause_at(c.player_id, new_tier, c.league_id) end, updated_at = now()
   where id = c.id;
  update kc_free_agents set status = 'kept', match_offer = null, match_by = null where player_id = c.player_id and status = 'open' and kind = 'redraft' and league_id = c.league_id;
  perform public.kc_log(c.player_id, c.team_id, c.team_id, 'extension', 0, 0,
    'Signed off his redraft contract to the end of ' || k.season || ' at $' || sal || 'k (' || case when new_tier = 'none' then 'no clause' else new_tier || ' clause' end || ')');
  return sal;
end $$;

-- Deadline day: players contracted to another club move there, then anyone unsigned goes to the draft pool.
create or replace function public.kc_deadline_sweep() returns integer
language plpgsql security definer set search_path = public as $$
declare k kc_settings; n int; mv int;
begin
  select * into k from kc_settings where league_id = public.current_league() for update;
  if k.league_id is null or k.setup_until is null or now() < k.setup_until or k.unsigned_swept_at is not null then return 0; end if;
  update squad s set team_id = c.team_id, is_keeper = false, is_rookie_keeper = false, lineup = null,
         acquired_how = 'Free agency', acquired_season = k.season, updated_at = now()
    from kc_contracts c
   where c.player_id = s.player_id and c.league_id = s.league_id and c.status = 'active' and c.team_id <> s.team_id and s.league_id = k.league_id;
  get diagnostics mv = row_count;
  delete from squad s
   where s.league_id = k.league_id
     and not exists (select 1 from kc_contracts c where c.player_id = s.player_id and c.league_id = s.league_id and c.status in ('active', 'pending'));
  get diagnostics n = row_count;
  update kc_contracts set provisional = false, updated_at = now() where league_id = k.league_id and provisional;
  update kc_settings set unsigned_swept_at = now(), updated_at = now() where league_id = k.league_id;
  perform public.kc_log(null::int, null, null, 'seed', 0, 0, 'Contract deadline passed: '
    || case when mv > 0 then mv || ' player' || case when mv = 1 then '' else 's' end || ' moved to their new clubs, ' else '' end
    || n || ' unsigned player' || case when n = 1 then '' else 's' end || ' released into the draft pool');
  return n + mv;
end $$;

-- Rollover re-arms the deadline for the new season (the commish sets the new date).
do $$
declare d text;
begin
  d := pg_get_functiondef('public.kc_rollover()'::regprocedure);
  if position('unsigned_swept_at = null' in d) = 0 then
    d := replace(d, 'update kc_settings set season = k.season + 1, midseason_at = null, fa_day = null,',
                    'update kc_settings set season = k.season + 1, midseason_at = null, fa_day = null, unsigned_swept_at = null, setup_until = null, deadline_custom = false,');
    execute d;
  end if;
  -- Your own unsigned player with offers on the table: accept one or match one (no discount signing over them).
  d := pg_get_functiondef('public.kc_sign_own(integer, integer, text)'::regprocedure);
  if position('offers on the table' in d) = 0 then
    d := replace(d, '  if p_years < 1 or p_years > k.max_years then raise exception ''Contracts run 1 to % years'', k.max_years; end if;',
                    '  if exists (select 1 from kc_offers o join kc_free_agents f on f.id = o.fa_id where f.player_id = pid and f.status = ''open'' and f.kind = ''offseason'' and o.status = ''tabled'' and f.league_id = public.current_league()) then
    raise exception ''He has offers on the table. Match one or accept one'';
  end if;
  if p_years < 1 or p_years > k.max_years then raise exception ''Contracts run 1 to % years'', k.max_years; end if;');
    execute d;
  end if;
  d := pg_get_functiondef('public.kc_accept_offer(bigint)'::regprocedure);
  d := replace(d, '''Signed for '' || (k.season + 1) || '', moves at season''''s end''', '''Signed for '' || (k.season + 1) || '', moves on deadline day''');
  d := replace(d, '''He joins you at season''''s end.''', '''He joins you on deadline day.''');
  execute d;
  d := pg_get_functiondef('public.kc_offer(bigint, integer, integer, text, integer, integer[])'::regprocedure);
  d := replace(d, '''Accept or match before deadline day. He moves at season''''s end.''', '''Accept or match before deadline day. If he moves, it''''s on deadline day.''');
  execute d;
  d := pg_get_functiondef('public.kc_match_redraft(bigint, bigint)'::regprocedure);
  d := replace(d, 'and kind = ''redraft'' and league_id = public.current_league() for update;', 'and kind in (''redraft'', ''offseason'') and league_id = public.current_league() for update;');
  execute d;
end $$;

do $$ declare d text; begin
  d := pg_get_functiondef('public.kc_complete_claim(bigint)'::regprocedure);
  d := replace(d, ''', moves at season''''s end''', ''', moves on deadline day''');
  execute d;
end $$;

-- 0125 · Commish setup checklist, and adding or removing a club before the draft.
--
--   • league_setup_status(): what the league-home checklist needs (clubs, coaches, waiting joins, squads signed off,
--     clubs with contracts, the contract deadline, draft time, setup mode). Members can read it; the page shows it to
--     the commish until the draft starts.
--   • league_add_club(name): commish, before the draft starts, up to 16 clubs. The new club gets the starting bank, a
--     2027 draft pick in every round (last in each round; the commish can reorder in the draft centre) and its 2028 picks.
--   • league_remove_club(team): commish, before the draft starts, at least 4 clubs left. Only a club with no coach,
--     no players, no contracts and no traded picks; its picks go and every round is renumbered.
--   • create_league: draftee salary defaults are $30k / $20k / $10k by round (as 0118 set for kc_settings).

create or replace function public.league_draft_open() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select d.status = 'scheduled' and (d.starts_at is null or now() < d.starts_at)
                     from draft_room d where d.league_id = public.current_league() and d.year = 2027), true)
$$;

create or replace function public.league_setup_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lid int := public.current_league(); k kc_settings;
begin
  if not public.is_member() then return null; end if;
  select * into k from kc_settings where league_id = lid;
  return jsonb_build_object(
    'league', (select name from leagues where id = lid),
    'mode', (select setup_mode from leagues where id = lid),
    'clubs', (select count(*) from teams where league_id = lid and not coalesce(is_guest, false)),
    'coached', (select count(distinct m.team_id) from members m join teams t on t.id = m.team_id where m.league_id = lid and not coalesce(t.is_guest, false)),
    'waiting', (select count(*) from join_requests where league_id = lid and status = 'pending'),
    'squads_ok', (select count(*) from squad_setup where league_id = lid and status = 'approved'),
    'squads_in', (select count(*) from squad_setup where league_id = lid and status = 'submitted'),
    'contracted', (select count(distinct c.team_id) from kc_contracts c where c.league_id = lid and c.status in ('active', 'pending') and c.end_season >= coalesce(k.season, 2027)),
    'deadline', k.setup_until,
    'keeper_cap', k.keeper_cap_k,
    'draft_at', (select starts_at from draft_room where league_id = lid and year = 2027),
    'draft_status', (select status from draft_room where league_id = lid and year = 2027),
    'draft_open', public.league_draft_open(),
    'is_commish', public.is_commish());
end $$;

-- Renumber every 2027 draft round 1..n in its current order.
create or replace function public.league_renumber_picks(lid int) returns void
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from teams where league_id = lid and not coalesce(is_guest, false);
  update picks set overall = -overall where league_id = lid and year = 2027 and kind = 'draft' and overall is not null;
  update picks p set overall = (p.round - 1) * n + x.pos
    from (select id, row_number() over (partition by round order by -overall) pos from picks
           where league_id = lid and year = 2027 and kind = 'draft' and overall is not null) x
   where p.id = x.id;
end $$;

create or replace function public.league_add_club(p_name text) returns int
language plpgsql security definer set search_path = public as $$
declare lid int := public.current_league(); n int; rounds int; nm text := left(trim(coalesce(p_name, '')), 40); sc text; tid int; k kc_settings;
begin
  if not public.is_commish() then raise exception 'Only the commish can add a club'; end if;
  if lid = 1 then raise exception 'G-Train''s clubs are set'; end if;
  if not public.league_draft_open() then raise exception 'Clubs can only be added before the draft starts'; end if;
  select count(*) into n from teams where league_id = lid and not coalesce(is_guest, false);
  if n >= 16 then raise exception 'A league can have up to 16 clubs'; end if;
  if char_length(nm) < 2 then nm := 'Club ' || (n + 1); end if;
  if exists (select 1 from teams where league_id = lid and lower(name) = lower(nm)) then raise exception 'There''s already a club called %', nm; end if;
  sc := upper(left(regexp_replace(nm, '[^A-Za-z0-9]', '', 'g'), 3));
  if char_length(sc) < 2 or exists (select 1 from teams where league_id = lid and short_code = sc) then sc := 'C' || (n + 1); end if;
  insert into teams (name, coach_name, short_code, joined_season, league_id) values (nm, 'Open', sc, 2027, lid) returning id into tid;
  select * into k from kc_settings where league_id = lid;
  if coalesce(k.start_kt, 0) > 0 then insert into kc_ledger (team_id, delta, reason, league_id) values (tid, k.start_kt, '2027 starting bank', lid); end if;
  select coalesce(max(round), 16) into rounds from picks where league_id = lid and year = 2027 and kind = 'draft';
  insert into picks (year, round, overall, original_team_id, owner_team_id, is_optional, kind, league_id)
    select 2027, r, r * 1000, tid, tid, r = rounds, 'draft', lid from generate_series(1, rounds) r;
  insert into picks (year, round, original_team_id, owner_team_id, is_optional, kind, league_id)
    select 2028, r, tid, tid, r = rounds, 'draft', lid from generate_series(1, rounds) r;
  perform public.league_renumber_picks(lid);
  update leagues set settings = jsonb_set(coalesce(settings, '{}'), '{clubs}', to_jsonb(n + 1)) where id = lid;
  return tid;
end $$;

create or replace function public.league_remove_club(p_team int) returns text
language plpgsql security definer set search_path = public as $$
declare lid int := public.current_league(); n int; nm text;
begin
  if not public.is_commish() then raise exception 'Only the commish can remove a club'; end if;
  if lid = 1 then raise exception 'G-Train''s clubs are set'; end if;
  if not public.league_draft_open() then raise exception 'Clubs can only be removed before the draft starts'; end if;
  select name into nm from teams where id = p_team and league_id = lid and not coalesce(is_guest, false);
  if nm is null then raise exception 'Pick a club in this league'; end if;
  select count(*) into n from teams where league_id = lid and not coalesce(is_guest, false);
  if n <= 4 then raise exception 'A league needs at least 4 clubs'; end if;
  if exists (select 1 from members where team_id = p_team) then raise exception '% has a coach. Only an empty club can be removed', nm; end if;
  if exists (select 1 from squad where team_id = p_team) then raise exception '% has players on its list', nm; end if;
  if exists (select 1 from kc_contracts where team_id = p_team and status in ('active', 'pending')) then raise exception '% has players on contracts', nm; end if;
  if exists (select 1 from picks where league_id = lid and (original_team_id = p_team) <> (owner_team_id = p_team)) then
    raise exception '% has traded picks. Undo those trades first', nm;
  end if;
  update join_requests set team_id = null where team_id = p_team;
  delete from picks where league_id = lid and original_team_id = p_team and owner_team_id = p_team;
  delete from kc_ledger where team_id = p_team;
  delete from squad_setup where team_id = p_team;
  begin
    delete from teams where id = p_team;
  exception when foreign_key_violation then
    raise exception '% has history in the league (trades, games or messages), so it can''t be removed', nm;
  end;
  perform public.league_renumber_picks(lid);
  update leagues set settings = jsonb_set(coalesce(settings, '{}'), '{clubs}', to_jsonb(n - 1)) where id = lid;
  return nm;
end $$;

-- New leagues: draftee salaries $30k / $20k / $10k by round when the wizard doesn't say.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.create_league(text, text, text, jsonb)'::regprocedure);
  d := replace(d, '(p_rules ->> ''draft_r2'')::int, 25)', '(p_rules ->> ''draft_r2'')::int, 20)');
  d := replace(d, '(p_rules ->> ''draft_r3'')::int, 20)', '(p_rules ->> ''draft_r3'')::int, 10)');
  d := replace(d, '(p_rules ->> ''draft_r4'')::int, 15)', '(p_rules ->> ''draft_r4'')::int, 10)');
  execute d;
end $$;

revoke execute on function public.league_draft_open(), public.league_setup_status(), public.league_renumber_picks(int),
  public.league_add_club(text), public.league_remove_club(int) from public, anon;
grant execute on function public.league_setup_status(), public.league_add_club(text), public.league_remove_club(int) to authenticated;

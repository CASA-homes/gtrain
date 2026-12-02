-- Draft day contracts: rookies vs redrafted players, and mid-season free agency for redraft contracts.
--
-- Draft day prices (league settings draft_r*_k): round 1 $30k, round 2 $20k, round 3 onward $10k. Salary is locked
-- for the season.
--   • Rookie contract: players new to an AFL list this year (this year's national draft, SSP and similar signings who
--     have never been listed). Half price ($15k / $10k / $5k), one season, no release clause all year, and they never
--     go to mid-season free agency. Re-sign at market value less the home-grown discount before next deadline day.
--   • Redraft contract: everyone else taken on draft day. Full price, one season, no release clause until the
--     mid-season window. Sign him to a full contract before the window (market value less the home-grown discount,
--     any length, any clause) or he becomes a free agent when it opens.
-- Mid-season free agency (kind 'redraft'): rival clubs offer at least his market value (no discount) to the end of the
-- season or longer, plus KT / picks as sweeteners. His club picks an offer or matches one at its terms. During the
-- window each new offer gives his club 48 hours; if they do nothing the best offer signs him and he moves straight
-- away. After the window he stays a free agent at his club: offers still come in but he only moves at season's end,
-- and his club can sign him (discount, while no offers are on the table) or accept / match until deadline day.
-- Reminders go to the club 7 days, 48 hours and 24 hours before the window opens.

alter table public.kc_contracts add column if not exists redraft boolean not null default false;
alter table public.kc_settings add column if not exists reminders jsonb not null default '{}'::jsonb;
alter table public.kc_free_agents drop constraint if exists kc_free_agents_kind_check;
alter table public.kc_free_agents add constraint kc_free_agents_kind_check check (kind = any (array['open', 'pending', 'offseason', 'redraft']));

alter table public.kc_settings alter column draft_r1_k set default 30;
alter table public.kc_settings alter column draft_r2_k set default 20;
alter table public.kc_settings alter column draft_r3_k set default 10;
alter table public.kc_settings alter column draft_r4_k set default 10;
alter table public.kc_settings alter column draft_rest_k set default 10;
update public.kc_settings set draft_r2_k = 20, draft_r3_k = 10, draft_r4_k = 10, updated_at = now()
 where draft_r1_k = 30 and draft_r2_k = 25 and draft_r3_k = 20 and draft_r4_k = 15 and draft_rest_k = 10;

-- League draft price for a pick: by round only.
create or replace function public.kc_pick_price(p_round integer, p_overall integer, p_league integer) returns numeric
language sql stable security definer set search_path = public as $$
  select case when coalesce(p_round, 3) <= 1 then coalesce(k.draft_r1_k, 30)
              when p_round = 2 then coalesce(k.draft_r2_k, 20)
              when p_round = 3 then coalesce(k.draft_r3_k, 10)
              when p_round = 4 then coalesce(k.draft_r4_k, 10)
              else coalesce(k.draft_rest_k, 10) end::numeric
    from (select 1) x left join kc_settings k on k.league_id = p_league
$$;

-- Draft day salary: the round price, half for rookies. Never under $5k.
create or replace function public.kc_draft_salary(p_overall integer, rnd integer, rookie boolean) returns integer
language sql stable set search_path = public as $$
  select greatest(5, ceil(public.kc_pick_price(rnd, p_overall, public.current_league())
              * case when rookie then coalesce(k.rookie_pct, 50) / 100.0 else 1 end)::int)
  from (select 1) x left join kc_settings k on k.league_id = public.current_league()
$$;

-- Starting value from the AFL draft (for players not taken on the league's draft day): fixed AFL-pick bands, separate
-- from the league's draft day prices. Picks 1-10 $30k, 11-25 $25k, 26-45 $20k, 46-70 $15k, later / rookie list $10k.
create or replace function public.kc_start_price(pid integer, p_league integer) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(10, coalesce(
    public.kc_contract_start_price(pid, p_league),
    (select case when p.draft_pick is null then 10 when p.draft_pick <= 10 then 30 when p.draft_pick <= 25 then 25
                 when p.draft_pick <= 45 then 20 when p.draft_pick <= 70 then 15 else 10 end
       from players p where p.id = pid), 10))
$$;

-- New to an AFL list this year: drafted (or first listed) for this season and no games. Players re-listed after an
-- earlier career keep their original draft year, so they're not rookies.
create or replace function public.kc_is_new_rookie(pid integer, p_season integer) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p.career_games, 0) = 0
     and (p.draft_year >= p_season - 1
          or (p.draft_year is null and p.debut_year is null and coalesce(jsonb_array_length(case when jsonb_typeof(p.hist::jsonb) = 'array' then p.hist::jsonb end), 0) = 0))
    from players p where p.id = pid
$$;

-- Draft day: every drafted player without a contract gets a rookie or redraft contract.
create or replace function public.kc_sign_draftees() returns integer
language plpgsql security definer set search_path = public as $$
declare k kc_settings; n int; nr int;
begin
  if not public.is_commish() and coalesce(current_setting('khq.system', true), '') <> '1' then raise exception 'Only the commish can price the draft'; end if;
  select * into k from kc_settings where league_id = public.current_league();
  insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, rookie, redraft, home_grown, how, draft_review)
  select x.player_id, x.team_id, public.kc_draft_salary(x.overall, x.rnd, x.rk), public.kc_draft_salary(x.overall, x.rnd, x.rk),
         k.season, k.season, 'protected', x.rk, not x.rk, true, 'draft', false
    from (
      select s.player_id, s.team_id, coalesce(public.kc_is_new_rookie(s.player_id, k.season), false) rk,
             coalesce(dp.round, 3) rnd, dp.overall
        from squad s
        left join lateral (select d.round, d.overall from draft_room_picks d
                            where d.year = k.season and d.league_id = public.current_league()
                              and (d.player_key = s.player_id::text or d.player_key = 'p:' || s.player_id or (d.player ->> 'id') = s.player_id::text)
                            order by d.overall limit 1) dp on true
       where s.league_id = public.current_league()
         and not exists (select 1 from kc_contracts c where c.player_id = s.player_id and c.status in ('active', 'pending') and c.league_id = s.league_id)
    ) x;
  get diagnostics n = row_count;
  select count(*) into nr from kc_contracts where league_id = public.current_league() and how = 'draft' and rookie and start_season = k.season;
  perform public.kc_log(null::int, null, null, 'draft', 0, 0, n || ' draftees signed for ' || k.season || ': rookie contracts (no clause all season) and redraft contracts (free agents at the mid-season window unless signed)');
  return n;
end $$;

-- Commish fix: switch a draft day contract between rookie and redraft (re-prices it from his pick).
create or replace function public.kc_set_draft_kind(cid bigint, p_rookie boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare c kc_contracts; k kc_settings; dp record; sal int;
begin
  if not public.is_commish() then raise exception 'Only the commish can change that'; end if;
  select * into k from kc_settings where league_id = public.current_league();
  select * into c from kc_contracts where id = cid and league_id = public.current_league() and how = 'draft' and status = 'active' and start_season = k.season for update;
  if c is null then raise exception 'That isn''t a draft day contract this season'; end if;
  if not c.rookie and not c.redraft then raise exception 'He''s already been signed to a full contract'; end if;
  select d.round, d.overall into dp from draft_room_picks d where d.year = k.season and d.league_id = c.league_id
     and (d.player_key = c.player_id::text or d.player_key = 'p:' || c.player_id or (d.player ->> 'id') = c.player_id::text) order by d.overall limit 1;
  sal := public.kc_draft_salary(dp.overall, coalesce(dp.round, 3), p_rookie);
  update kc_contracts set rookie = p_rookie, redraft = not p_rookie, base_k = sal, salary_k = sal, updated_at = now() where id = c.id;
  if p_rookie then update kc_free_agents set status = 'kept' where player_id = c.player_id and status = 'open' and kind = 'redraft' and league_id = c.league_id; end if;
  perform public.kc_log(c.player_id, c.team_id, c.team_id, 'draft', 0, 0, 'Commish set ' || case when p_rookie then 'a rookie' else 'a redraft' end || ' contract: $' || sal || 'k');
  return sal;
end $$;

-- League milestone dates: the saved rules dates over the site defaults (same defaults as lib/league-rules.ts).
create or replace function public.kc_dates(lid integer) returns jsonb
language sql stable security definer set search_path = public as $$
  select '{"preseason_open":"2026-11-01","preseason_close":"2027-03-03","draft_day":"2027-03-03","mid_open":"2027-06-01","mid_close":"2027-06-14","fa_day":"2027-06-15"}'::jsonb
         || coalesce((select jsonb_strip_nulls(l.settings -> 'rules' -> 'dates') from leagues l where l.id = lid), '{}'::jsonb)
$$;

create or replace function public.kc_mid_open_at(lid integer default null) returns timestamptz
language sql stable security definer set search_path = public as $$
  select case when (d ->> 'mid_open') ~ '^\d{4}-\d{2}-\d{2}$' then ((d ->> 'mid_open')::date)::timestamp at time zone 'Australia/Perth' end
    from (select public.kc_dates(coalesce(lid, public.current_league())) d) x
$$;

-- The mid-season window is live: between the mid-season dates (Perth), or opened by the commish.
create or replace function public.kc_mid_live(lid integer default null) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select k.window_open and k.window_kind = 'midseason' and coalesce(k.window_closes_at > now(), true)
                     from kc_settings k where k.league_id = coalesce(lid, public.current_league())), false)
      or coalesce((select case when (d ->> 'mid_open') ~ '^\d{4}-\d{2}-\d{2}$' and (d ->> 'mid_close') ~ '^\d{4}-\d{2}-\d{2}$'
                               then (now() at time zone 'Australia/Perth')::date between (d ->> 'mid_open')::date and (d ->> 'mid_close')::date end
                     from (select public.kc_dates(coalesce(lid, public.current_league())) d) x), false)
$$;

-- Sign a redraft player to a full contract: market value less the home-grown discount, from this season.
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
  if p_years < 1 or p_years > k.max_years then raise exception 'Contracts run 1 to % years', k.max_years; end if;
  if new_tier not in ('standard', 'high', 'none') then raise exception 'Pick a release clause'; end if;
  base := greatest(5, round(public.kc_rate(c.player_id) * public.kc_length_factor(p_years) * (100 - k.home_grown_pct) / 100.0))::int;
  sal := round(base * public.kc_premium(new_tier))::int;
  if public.kc_salary(c.team_id, k.season) - c.salary_k + sal > k.season_cap_k then
    raise exception 'His $%k would take you over the $%k cap in %', sal, k.season_cap_k, k.season;
  end if;
  update kc_contracts set base_k = base, salary_k = sal, tier = new_tier, end_season = k.season + p_years - 1, redraft = false, home_grown = true,
         clause_kt = case when new_tier = 'none' then null else public.kc_clause_at(c.player_id, new_tier, c.league_id) end, updated_at = now()
   where id = c.id;
  update kc_free_agents set status = 'kept', match_offer = null, match_by = null where player_id = c.player_id and status = 'open' and kind = 'redraft' and league_id = c.league_id;
  perform public.kc_log(c.player_id, c.team_id, c.team_id, 'extension', 0, 0,
    'Signed off his redraft contract: ' || p_years || ' yr' || case when p_years > 1 then 's' else '' end || ' at $' || sal || 'k from ' || k.season || ' (' || case when new_tier = 'none' then 'no clause' else new_tier || ' clause' end || ')');
  return sal;
end $$;

-- Window opens: every unsigned redraft player becomes a free agent at his club.
create or replace function public.kc_redraft_free_agency(lid integer) returns integer
language plpgsql security definer set search_path = public as $$
declare n int; r record;
begin
  with ins as (
    insert into kc_free_agents (league_id, player_id, ex_team, kind)
    select c.league_id, c.player_id, c.team_id, 'redraft' from kc_contracts c
     where c.league_id = lid and c.status = 'active' and c.redraft
       and not exists (select 1 from kc_free_agents f where f.player_id = c.player_id and f.league_id = c.league_id and f.status = 'open')
       and not exists (select 1 from kc_free_agents f where f.player_id = c.player_id and f.league_id = c.league_id and f.kind = 'redraft' and f.opened_at > c.created_at)
    on conflict do nothing
    returning ex_team, player_id)
  select count(*) into n from ins;
  if n > 0 then
    for r in select f.ex_team t, string_agg(public.kc_pname(f.player_id), ', ' order by f.player_id) names, count(*) c
               from kc_free_agents f where f.league_id = lid and f.kind = 'redraft' and f.status = 'open' and f.opened_at > now() - interval '1 minute' group by f.ex_team loop
      perform public.notify_team(r.t, lid, 'Mid-season window open: ' || r.c || ' free agent' || case when r.c > 1 then 's' else '' end,
        r.names || ' left their redraft contract unsigned and can now be poached. You can still match any offer, or sign them while no offers are on the table.',
        '/clubhouse/' || r.t || '?view=contracts', 'redraft-fa');
    end loop;
    perform public.kc_log(null::int, null, null, 'free_agent', 0, 0, 'Mid-season window open: ' || n || ' unsigned redraft player' || case when n = 1 then ' is' else 's are' end || ' now a free agent');
  end if;
  return n;
end $$;

-- Reminders before the window: 7 days, 48 hours, 24 hours. Only the most urgent one due is sent.
create or replace function public.kc_redraft_reminders(lid integer) returns integer
language plpgsql security definer set search_path = public as $$
declare k kc_settings; opens timestamptz := public.kc_mid_open_at(lid); hrs numeric; key text; th int; sent int := 0; r record; label text;
begin
  if opens is null or opens <= now() then return 0; end if;
  select * into k from kc_settings where league_id = lid;
  if k.league_id is null then return 0; end if;
  hrs := extract(epoch from opens - now()) / 3600;
  for th in select unnest(array[24, 48, 168]) loop
    key := k.season || ':' || th;
    if hrs <= th and not (k.reminders ? key) then
      label := case th when 24 then '24 hours' when 48 then '48 hours' else '7 days' end;
      for r in select c.team_id t, string_agg(public.kc_pname(c.player_id), ', ' order by c.salary_k desc) names, count(*) n
                 from kc_contracts c where c.league_id = lid and c.status = 'active' and c.redraft group by c.team_id loop
        perform public.notify_team(r.t, lid, 'Free agency in ' || label || ': ' || r.n || ' redraft player' || case when r.n > 1 then 's' else '' end || ' unsigned',
          r.names || '. Sign them to a full contract (' || k.home_grown_pct || '% home-grown discount) before the mid-season window opens on '
            || to_char(opens at time zone 'Australia/Perth', 'Dy DD Mon') || ', or rival coaches can poach them.',
          '/clubhouse/' || r.t || '?view=contracts', 'redraft-reminder');
        sent := sent + 1;
      end loop;
      -- Mark this one and every earlier (longer) reminder as done so they never arrive late.
      update kc_settings set reminders = reminders || (select jsonb_object_agg(k.season || ':' || x, now()) from unnest(array[24, 48, 168]) x where x >= th)
       where league_id = lid;
      exit;
    end if;
  end loop;
  return sent;
end $$;

-- Table (or raise) an offer for a free agent.
create or replace function public.kc_offer(faid bigint, p_years integer, p_salary integer, new_tier text, sweet integer, picks_in integer[]) returns integer
language plpgsql security definer set search_path = public as $$
declare f kc_free_agents; k kc_settings; me int := public.my_team_id(); minimum int; old kc_offers; sc int; check_season int; live boolean;
begin
  select * into k from kc_settings where league_id = public.current_league();
  if me is null then raise exception 'Sign in as a coach'; end if;
  select * into f from kc_free_agents where id = faid and status = 'open' and league_id = public.current_league();
  if f is null then raise exception 'He''s no longer a free agent'; end if;
  if f.ex_team = me and f.kind in ('pending', 'offseason', 'redraft') then raise exception 'He''s yours. You can''t bid on your own player'; end if;
  if f.closes_at is not null and f.closes_at < now() then raise exception 'Offers for him have closed'; end if;
  if p_years < 1 or p_years > k.max_years then raise exception 'Contracts run 1 to % years', k.max_years; end if;
  if new_tier not in ('standard', 'high', 'none') then raise exception 'Pick a release clause'; end if;
  minimum := greatest(5, round(public.kc_rate(f.player_id) * public.kc_length_factor(p_years)))::int;
  if p_salary < minimum then raise exception 'The minimum for % year% is $%k a year (his market value)', p_years, case when p_years = 1 then '' else 's' end, minimum; end if;
  if sweet < 0 then raise exception 'The fee can''t be negative'; end if;
  if exists (select 1 from unnest(coalesce(picks_in, '{}')) pid where not exists (select 1 from picks where id = pid and owner_team_id = me)) then
    raise exception 'You can only offer picks you own';
  end if;
  live := public.kc_mid_live();
  check_season := k.season;
  if f.kind = 'pending' then check_season := k.season + 1; end if;
  if f.kind = 'redraft' and not live and exists (select 1 from kc_contracts c where c.player_id = f.player_id and c.team_id = f.ex_team and c.status = 'active' and c.league_id = f.league_id) then
    check_season := k.season + 1;
  end if;
  if public.kc_salary(me, check_season) + round(p_salary * public.kc_premium(new_tier)) > k.season_cap_k then
    raise exception 'That salary would take you over the $%k season cap in %', k.season_cap_k, check_season;
  end if;
  sc := public.kc_offer_score(p_years, p_salary, sweet, coalesce(picks_in, '{}'));
  select * into old from kc_offers where fa_id = faid and team_id = me for update;
  if old.id is not null then
    if old.status <> 'tabled' then raise exception 'That offer has already been decided'; end if;
    if sc < old.score then raise exception 'A tabled offer can only go up (yours scores %)', old.score; end if;
    if public.kc_bank(me) < sweet - old.sweet_kt then raise exception 'Not enough tokens'; end if;
    perform public.kc_pay(me, -(sweet - old.sweet_kt), 'Offer held: ' || public.kc_pname(f.player_id));
    update kc_offers set years = p_years, salary_k = p_salary, tier = new_tier, sweet_kt = sweet, pick_ids = coalesce(picks_in, '{}'), score = sc, updated_at = now() where id = old.id;
  else
    if public.kc_bank(me) < sweet then raise exception 'Not enough tokens'; end if;
    perform public.kc_pay(me, -sweet, 'Offer held: ' || public.kc_pname(f.player_id));
    insert into kc_offers (fa_id, player_id, team_id, years, salary_k, tier, sweet_kt, pick_ids, score)
    values (faid, f.player_id, me, p_years, p_salary, new_tier, sweet, coalesce(picks_in, '{}'), sc);
  end if;
  if f.kind = 'redraft' then
    -- During the window every new or raised offer gives his club 48 hours to answer.
    if live then update kc_free_agents set match_by = now() + interval '48 hours' where id = f.id; end if;
    perform public.notify_team(f.ex_team, f.league_id, 'Offer for ' || public.kc_pname(f.player_id),
      (select name from teams where id = me) || ' offered ' || p_years || ' yr' || case when p_years > 1 then 's' else '' end || ' at $' || p_salary || 'k'
        || case when sweet > 0 then ' + ' || sweet || ' KT' else '' end || '. '
        || case when live then 'Accept an offer or match it within 48 hours, or the best offer signs him and he moves straight away.'
                else 'Accept or match before deadline day. He moves at season''s end.' end,
      '/clubhouse/' || f.ex_team || '?view=contracts', 'redraft-offer');
  end if;
  return sc;
end $$;

create or replace function public.kc_offer_match_track() returns trigger
language plpgsql security definer set search_path = public as $$
declare f kc_free_agents; top kc_offers;
begin
  select * into f from kc_free_agents where id = new.fa_id for update;
  if f is null or f.kind not in ('pending', 'redraft') or f.status <> 'open' then return new; end if;
  select * into top from kc_offers where fa_id = f.id and status = 'tabled' order by score desc, created_at limit 1;
  if top.id is null then
    update kc_free_agents set match_offer = null, match_by = case when f.kind = 'redraft' then f.match_by end, match_score = null where id = f.id;
  else
    update kc_free_agents set match_offer = top.id, match_score = top.score,
           match_by = case when f.kind = 'redraft' then f.match_by else coalesce(f.closes_at, now() + interval '7 days') end where id = f.id;
  end if;
  return new;
end $$;

-- His club accepts an offer (or the best offer signs him when time runs out).
create or replace function public.kc_accept_offer(oid bigint) returns text
language plpgsql security definer set search_path = public as $$
declare o kc_offers; f kc_free_agents; k kc_settings; r record; base int; sal int; c kc_contracts; now_move boolean;
begin
  select * into k from kc_settings where league_id = public.current_league();
  select * into o from kc_offers where id = oid and status = 'tabled' and league_id = public.current_league() for update;
  if o is null then raise exception 'That offer isn''t open'; end if;
  select * into f from kc_free_agents where id = o.fa_id and status = 'open' and kind in ('pending', 'offseason', 'redraft') for update;
  if f is null then raise exception 'He''s not taking offers'; end if;
  if f.ex_team is distinct from public.my_team_id() and not public.is_commish() and coalesce(current_setting('khq.system', true), '') <> '1' then
    raise exception 'Only his club can accept';
  end if;
  for r in select * from kc_offers where fa_id = f.id and status = 'tabled' and id <> o.id loop
    perform public.kc_pay(r.team_id, r.sweet_kt, 'Offer refunded: ' || public.kc_pname(f.player_id));
    update kc_offers set status = 'lost', updated_at = now() where id = r.id;
  end loop;
  update kc_offers set status = 'won', updated_at = now() where id = o.id;
  perform public.kc_pay(f.ex_team, o.sweet_kt, 'Transfer fee: ' || public.kc_pname(f.player_id));
  base := o.salary_k;
  sal := round(base * public.kc_premium(o.tier))::int;
  if f.kind = 'redraft' then
    select * into c from kc_contracts where player_id = f.player_id and team_id = f.ex_team and status = 'active' and league_id = f.league_id order by id desc limit 1 for update;
    now_move := public.kc_mid_live() or f.match_by is not null or c.id is null;
    if now_move then
      if c.id is not null then
        update kc_contracts set team_id = o.team_id, how = 'free_agent', redraft = false, rookie = false, home_grown = false, locked_until = null, provisional = false,
               base_k = base, salary_k = sal, start_season = k.season, end_season = k.season + o.years - 1, tier = o.tier,
               clause_kt = case when o.tier = 'none' then null else public.kc_clause_at(f.player_id, o.tier, f.league_id) end, updated_at = now()
         where id = c.id;
      else
        insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, how, status, clause_kt)
        values (f.player_id, o.team_id, base, sal, k.season, k.season + o.years - 1, o.tier, 'free_agent', 'active',
                case when o.tier = 'none' then null else public.kc_clause_at(f.player_id, o.tier, f.league_id) end);
      end if;
      insert into squad (league_id, player_id, team_id, is_keeper, is_rookie_keeper, acquired_how, acquired_season)
      values (f.league_id, f.player_id, o.team_id, false, false, 'Free agency', k.season)
      on conflict (league_id, player_id) do update set team_id = excluded.team_id, is_keeper = false, is_rookie_keeper = false, lineup = null,
             acquired_how = 'Free agency', acquired_season = k.season, updated_at = now();
    else
      update kc_contracts set redraft = false, updated_at = now() where id = c.id;
      insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, how, status)
      values (f.player_id, o.team_id, base, sal, k.season + 1, k.season + o.years, o.tier, 'free_agent', 'pending');
    end if;
    update kc_free_agents set status = 'signed', signed_team = o.team_id, match_offer = null, match_by = null where id = f.id;
    perform public.kc_log(f.player_id, f.ex_team, o.team_id, 'free_agent', o.sweet_kt, 0,
      case when now_move then 'Moved now' else 'Signed for ' || (k.season + 1) || ', moves at season''s end' end || ': ' || o.years || ' yrs at $' || sal || 'k');
    perform public.notify_team(o.team_id, f.league_id, public.kc_pname(f.player_id) || ' is yours',
      'Your offer was accepted: ' || o.years || ' yr' || case when o.years > 1 then 's' else '' end || ' at $' || sal || 'k. '
        || case when now_move then 'He joins you straight away.' else 'He joins you at season''s end.' end, '/clubhouse/' || o.team_id || '?view=contracts', 'redraft-won');
    return 'accepted';
  end if;
  if f.kind = 'offseason' then
    insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, how, status)
    values (f.player_id, o.team_id, base, sal, k.season, k.season + o.years - 1, o.tier, 'free_agent', 'active');
  else
    insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, how, status)
    values (f.player_id, o.team_id, base, sal, k.season + 1, k.season + o.years, o.tier, 'free_agent', 'pending');
  end if;
  update kc_free_agents set status = 'signed', signed_team = o.team_id, match_offer = null, match_by = null where id = f.id;
  perform public.kc_log(f.player_id, f.ex_team, o.team_id, 'free_agent', o.sweet_kt, 0,
    'Agreed: moves on Free Agent Day (' || to_char(public.kc_fa_day(), 'DD Mon YYYY') || '), ' || o.years || ' yrs at $' || sal || 'k'
    || case when array_length(o.pick_ids, 1) > 0 then ' + picks (noted only)' else '' end);
  return 'accepted';
end $$;

-- His club matches a chosen offer (default: the best one) and keeps him on those terms, from this season.
create or replace function public.kc_match_redraft(p_fa bigint, p_offer bigint default null) returns integer
language plpgsql security definer set search_path = public as $$
declare f kc_free_agents; o kc_offers; k kc_settings; r record; c kc_contracts; base int; sal int;
begin
  select * into k from kc_settings where league_id = public.current_league();
  select * into f from kc_free_agents where id = p_fa and status = 'open' and kind = 'redraft' and league_id = public.current_league() for update;
  if f is null then raise exception 'He''s not a free agent waiting on a match'; end if;
  if f.ex_team is distinct from public.my_team_id() and not public.is_commish() then raise exception 'Only his club can match'; end if;
  if f.match_by is not null and f.match_by < now() then raise exception 'The 48 hours to match have passed'; end if;
  select * into o from kc_offers where id = coalesce(p_offer, f.match_offer) and fa_id = f.id and status = 'tabled';
  if o is null then raise exception 'There''s no offer to match'; end if;
  base := o.salary_k;
  sal := round(base * public.kc_premium(o.tier))::int;
  select * into c from kc_contracts where player_id = f.player_id and team_id = f.ex_team and status = 'active' and league_id = f.league_id order by id desc limit 1 for update;
  if public.kc_salary(f.ex_team, k.season) - coalesce(c.salary_k, 0) + sal > k.season_cap_k then
    raise exception 'Matching would take you over the $%k cap in %', k.season_cap_k, k.season;
  end if;
  for r in select * from kc_offers where fa_id = f.id and status = 'tabled' loop
    perform public.kc_pay(r.team_id, r.sweet_kt, 'Offer refunded (matched): ' || public.kc_pname(f.player_id));
    update kc_offers set status = 'lost', updated_at = now() where id = r.id;
  end loop;
  if c.id is not null then
    update kc_contracts set base_k = base, salary_k = sal, tier = o.tier, end_season = k.season + o.years - 1, redraft = false, how = 'match',
           clause_kt = case when o.tier = 'none' then null else public.kc_clause_at(f.player_id, o.tier, f.league_id) end, updated_at = now()
     where id = c.id;
  else
    insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, how, status, clause_kt)
    values (f.player_id, f.ex_team, base, sal, k.season, k.season + o.years - 1, o.tier, 'match', 'active',
            case when o.tier = 'none' then null else public.kc_clause_at(f.player_id, o.tier, f.league_id) end);
  end if;
  update kc_free_agents set status = 'kept', match_offer = null, match_by = null where id = f.id;
  perform public.kc_log(f.player_id, f.ex_team, f.ex_team, 'extension', 0, 0,
    'Matched ' || (select short_code from teams where id = o.team_id) || '''s offer: ' || o.years || ' yrs at $' || sal || 'k from ' || k.season);
  perform public.notify_team(o.team_id, f.league_id, public.kc_pname(f.player_id) || ' stays put',
    (select name from teams where id = f.ex_team) || ' matched your offer. Any KT you put up has been refunded.', '/market', 'redraft-matched');
  return sal;
end $$;

-- Time's up: during the window the best offer signs him 48 hours after the last offer. After the window, open offers
-- are settled on deadline day (the best offer signs him; no offers and no contract left means he's unsigned).
create or replace function public.kc_settle_redraft() returns integer
language plpgsql security definer set search_path = public as $$
declare k kc_settings; r record; n int := 0; top bigint;
begin
  select * into k from kc_settings where league_id = public.current_league();
  if k.league_id is null then return 0; end if;
  perform set_config('khq.system', '1', true);
  for r in select f.id, f.match_offer from kc_free_agents f where f.league_id = k.league_id and f.status = 'open' and f.kind = 'redraft'
             and f.match_by is not null and f.match_by < now() loop
    if r.match_offer is not null then perform public.kc_accept_offer(r.match_offer); n := n + 1;
    else update kc_free_agents set match_by = null where id = r.id; end if;
  end loop;
  if k.setup_until is not null and now() >= k.setup_until then
    for r in select f.* from kc_free_agents f where f.league_id = k.league_id and f.status = 'open' and f.kind = 'redraft'
               and f.match_by is null and k.setup_until > f.opened_at loop
      select o.id into top from kc_offers o where o.fa_id = r.id and o.status = 'tabled' order by o.score desc, o.created_at limit 1;
      if top is not null then perform public.kc_accept_offer(top); n := n + 1;
      elsif not exists (select 1 from kc_contracts c where c.player_id = r.player_id and c.league_id = r.league_id and c.status in ('active', 'pending')) then
        update kc_free_agents set status = 'unsigned' where id = r.id;
      end if;
    end loop;
  end if;
  perform set_config('khq.system', '', true);
  return n;
end $$;

-- Extensions don't apply to redraft contracts (they're signed off the redraft contract instead).
do $$
declare d text;
begin
  d := pg_get_functiondef('public.kc_extend(bigint, integer, text)'::regprocedure);
  if position('redraft contract' in d) = 0 then
    d := replace(d, 'if c.team_id is distinct from public.my_team_id() and not public.is_commish() then raise exception ''Only his club can extend him''; end if;',
                    'if c.team_id is distinct from public.my_team_id() and not public.is_commish() then raise exception ''Only his club can extend him''; end if;
  if c.redraft then raise exception ''He''''s on a redraft contract. Sign him to a full contract instead''; end if;');
    execute d;
  end if;
end $$;

-- Commish opens the mid-season window by hand: redraft free agency starts too.
create or replace function public.kc_window(p_open boolean, p_kind text default 'preseason', p_hours integer default 72) returns void
language plpgsql security definer set search_path = public as $$
declare k kc_settings;
begin
  if not public.is_commish() then raise exception 'Only the commish can open or close windows'; end if;
  if p_kind not in ('preseason', 'midseason') then raise exception 'Window is preseason or midseason'; end if;
  select * into k from kc_settings where league_id = public.current_league();
  if p_open then
    if p_kind = 'midseason' then perform public.kc_close_draft_reviews(); end if;
    update kc_settings set window_open = true, window_kind = p_kind, window_opened_at = now(), window_closes_at = now() + make_interval(hours => greatest(1, p_hours)), updated_at = now()
     where league_id = public.current_league();
    if p_kind = 'midseason' then perform public.kc_redraft_free_agency(public.current_league()); end if;
  else
    update kc_settings set window_open = false, updated_at = now() where league_id = public.current_league();
    if k.window_kind = 'midseason' and k.midseason_at is null then perform public.kc_start_midseason(); end if;
  end if;
end $$;

-- Every 5 minutes: redraft reminders, free agency when the window is live, and settling, alongside the windows.
create or replace function public.kc_schedule_tick() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; today date := (now() at time zone 'Australia/Perth')::date; kind text; opens date; closes date; n int := 0;
begin
  for r in
    select k.league_id, k.window_open, k.window_kind, k.window_opened_at, k.window_closes_at,
           l.settings -> 'rules' -> 'dates' d, coalesce((l.settings -> 'rules' ->> 'mid_window')::boolean, false) mid_on
      from kc_settings k join leagues l on l.id = k.league_id
  loop
    perform set_config('request.headers', json_build_object('x-league-id', r.league_id::text)::text, true);
    begin perform public.kc_deadline_sweep(); exception when others then null; end;
    if exists (select 1 from kc_contracts c where c.league_id = r.league_id and c.redraft and c.status = 'active')
       or exists (select 1 from kc_free_agents f where f.league_id = r.league_id and f.kind = 'redraft' and f.status = 'open') then
      begin perform public.kc_redraft_reminders(r.league_id); exception when others then null; end;
      if public.kc_mid_live(r.league_id) then
        begin perform public.kc_redraft_free_agency(r.league_id); exception when others then null; end;
      end if;
      begin perform public.kc_settle_redraft(); exception when others then null; end;
    end if;
    if r.d is null then continue; end if;
    kind := null; opens := null; closes := null;
    if (r.d ->> 'preseason_open') ~ '^\d{4}-\d{2}-\d{2}$' and (r.d ->> 'preseason_close') ~ '^\d{4}-\d{2}-\d{2}$'
       and today between (r.d ->> 'preseason_open')::date and (r.d ->> 'preseason_close')::date then
      kind := 'preseason'; opens := (r.d ->> 'preseason_open')::date; closes := (r.d ->> 'preseason_close')::date;
    elsif r.mid_on and (r.d ->> 'mid_open') ~ '^\d{4}-\d{2}-\d{2}$' and (r.d ->> 'mid_close') ~ '^\d{4}-\d{2}-\d{2}$'
       and today between (r.d ->> 'mid_open')::date and (r.d ->> 'mid_close')::date then
      kind := 'midseason'; opens := (r.d ->> 'mid_open')::date; closes := (r.d ->> 'mid_close')::date;
    end if;
    if kind is not null then
      if not (r.window_open and r.window_kind = kind and r.window_closes_at = ((closes + 1)::timestamp at time zone 'Australia/Perth')) then
        if kind = 'midseason' and not (r.window_open and r.window_kind = 'midseason') then
          begin perform public.kc_close_draft_reviews(); exception when others then null; end;
        end if;
        update kc_settings set window_open = true, window_kind = kind,
               window_opened_at = case when r.window_open and r.window_kind = kind then r.window_opened_at else now() end,
               window_closes_at = (closes + 1)::timestamp at time zone 'Australia/Perth', updated_at = now()
         where league_id = r.league_id;
        n := n + 1;
      end if;
    elsif r.window_open and r.window_kind in ('preseason', 'midseason') and r.window_closes_at is not null and r.window_closes_at <= now() then
      update kc_settings set window_open = false, updated_at = now() where league_id = r.league_id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

revoke execute on function public.kc_redraft_free_agency(integer), public.kc_redraft_reminders(integer), public.kc_settle_redraft(), public.kc_schedule_tick() from public, anon, authenticated;
revoke execute on function public.kc_redraft_sign(bigint, integer, text), public.kc_match_redraft(bigint, bigint), public.kc_set_draft_kind(bigint, boolean) from public, anon;
grant execute on function public.kc_redraft_sign(bigint, integer, text), public.kc_match_redraft(bigint, bigint), public.kc_set_draft_kind(bigint, boolean) to authenticated;
grant execute on function public.kc_mid_live(integer), public.kc_mid_open_at(integer), public.kc_dates(integer), public.kc_is_new_rookie(integer, integer) to authenticated;

-- Coach-callable functions run as khq_definer like the rest of the contracts code; it can call the notifier.
grant create on schema public to khq_definer;
alter function public.kc_set_draft_kind(bigint, boolean) owner to khq_definer;
alter function public.kc_redraft_sign(bigint, integer, text) owner to khq_definer;
alter function public.kc_match_redraft(bigint, bigint) owner to khq_definer;
alter function public.kc_mid_live(integer) owner to khq_definer;
alter function public.kc_mid_open_at(integer) owner to khq_definer;
alter function public.kc_dates(integer) owner to khq_definer;
alter function public.kc_is_new_rookie(integer, integer) owner to khq_definer;
revoke create on schema public from khq_definer;
grant execute on function public.notify_team(integer, integer, text, text, text, text), public.kc_redraft_free_agency(integer) to khq_definer;

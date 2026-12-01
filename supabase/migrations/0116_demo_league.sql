-- Applied via MCP as demo_league_builder and demo_league_start_bots_sweep, then edited in place (pg_get_functiondef):
--   seasons before ladder; how 'free_agent'; ambiguous columns; where true for safe-update; is_keeper top 17;
--   one clause move per club (300-1300 KT); bank clamps (350-2800); khq.bulk skips rate-cache refresh; unsigned_swept_at set.
-- The database holds the live definitions (demo_build, demo_start, demo_action, demo_claims_bot_trg, demo_sweep);
-- this file is the first draft for reference. Also: kc_over_limit skips this season's draftees and stops once the draft
-- is posted; create_league and join_request refuse anonymous users; cron demo-sweep hourly, kc-expire-claims every minute.
-- Demo leagues: every visitor gets a private copy of a league two seasons in (2025 and 2026 played, 2027 draft posted,
-- preseason window open). Built from the real AFL player pool, priced with the live market values. Expires after 24h.
-- demo_build(user) is internal (postgres-owned, explicit league ids); demo_start() is what the app calls.

create or replace function public.demo_h(x text) returns numeric language sql immutable as
$$ select (abs(hashtext('khq-demo:' || x)) % 10000) / 10000.0 $$;

create or replace function public.demo_build(p_user uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $fn$
declare
  lid int; code text; t_ids int[] := '{}'; tid int; i int; r int;
  names text[] := array['Your Club','Bayside Bandits','Midfield Mafia','Ruck & Roll','Snag City','The Kick Outs','Inside 50 Club','Hitout Heroes','Tackle Box','Torp Squad'];
  codes text[] := array['YOU','BAY','MAF','RNR','SNG','TKO','I50','HIT','TBX','TRP'];
  cols text[]  := array['#0f766e','#1d4ed8','#7c2d12','#6d28d9','#b91c1c','#047857','#ca8a04','#be185d','#334155','#ea580c'];
  coach text[] := array['You','Sam R','Jess T','Marco D','Priya K','Tom W','Ali H','Ben C','Nina L','Josh P'];
  today date := (now() at time zone 'Australia/Perth')::date;
  pre_open date := today - 10; pre_close date := today + 75; draft_day date := today - 3;
  wins25 int[] := array[16,15,14,12,11,10,9,8,6,4]; wins26 int[] := array[17,15,14,12,11,10,9,7,6,4];
  rk25 int[]; rk26 int[]; honour jsonb := '[]'; prem int; runr int; spn int; med text;
  sell kc_contracts; tgt kc_contracts; me_team int; top_total int; top_kept int; bal int; yr int; ladder_ids int[];
begin
  code := 'DEMO-' || (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (floor(random() * 32) + 1)::int, 1), '') from generate_series(1, 5));
  insert into leagues (slug, name, created_by, season, join_code, settings, squads_locked_at)
  values (lower(code), 'Keeper HQ Demo', p_user, 2027, code,
    jsonb_build_object('founded', 2025, 'platform', 'Keeper HQ', 'scoring', 'AFL Fantasy', 'rounds', 21, 'clubs', 10,
      'rules', jsonb_build_object('mid_window', true,
        'dates', jsonb_build_object('preseason_open', pre_open, 'preseason_close', pre_close, 'draft_day', draft_day,
                                    'mid_open', '2027-06-01', 'mid_close', '2027-06-14', 'fa_day', '2027-06-15'))),
    now() - interval '10 days')
  returning id into lid;
  perform set_config('request.headers', json_build_object('x-league-id', lid::text)::text, true);
  update league_plans set plan = 'pro', founding = true, pro_until = '2027-12-31', note = 'Demo league' where league_id = lid;

  for i in 1 .. 10 loop
    insert into teams (name, coach_name, short_code, joined_season, colour, league_id)
    values (names[i], coach[i], codes[i], 2025, cols[i], lid) returning id into tid;
    t_ids := t_ids || tid;
  end loop;
  me_team := t_ids[1];
  insert into members (user_id, email, team_id, is_commish, display_name, league_id) values (p_user, '', me_team, true, 'You', lid);

  -- Contract rules: G-Train's, out of setup, preseason window open.
  insert into kc_settings
  select (jsonb_populate_record(null::kc_settings, to_jsonb(k) || jsonb_build_object(
           'league_id', lid, 'shadow', false, 'setup_until', null, 'seeded_at', now() - interval '700 days',
           'window_open', true, 'window_kind', 'preseason', 'window_opened_at', (pre_open::timestamp at time zone 'Australia/Perth'),
           'window_closes_at', ((pre_close + 1)::timestamp at time zone 'Australia/Perth'), 'midseason_at', null, 'rookie_lock_at', null,
           'unsigned_swept_at', null, 'updated_at', now()))).*
    from kc_settings k where k.league_id = 1;

  -- Market values: the live ones.
  insert into kc_rate_cache (league_id, player_id, rate_k, updated_at)
  select lid, player_id, rate_k, now() from kc_rate_cache where league_id = 1
  on conflict (league_id, player_id) do update set rate_k = excluded.rate_k;

  -- Squads: snake the best players by line so every club is balanced (9 DEF, 12 MID, 3 RUC, 9 FWD).
  create temp table dm_pool on commit drop as
  with base as (
    select p.id, p.name, p.afl_club, p.positions, p.birth_date, p.debut_year, p.career_games,
           case when p.positions[1] in ('DEF','MID','RUC','FWD') then p.positions[1] else 'MID' end line,
           rc.rate_k rate, coalesce(ps.average, 0)::numeric avg26, coalesce(ps.games, 0) g26,
           date_part('year', age(make_date(2027, 3, 1), p.birth_date))::int yrs
      from players p
      join kc_rate_cache rc on rc.league_id = 1 and rc.player_id = p.id
      left join player_seasons ps on ps.player_id = p.id and ps.season = 2026
     where coalesce(p.list_status, '') not in ('Delisted', 'Retired') and coalesce(ps.games, 0) >= 3
  ), ranked as (
    select b.*, row_number() over (partition by line order by rate desc, avg26 desc, id) rn,
           case line when 'DEF' then 9 when 'MID' then 12 when 'RUC' then 3 else 9 end need
      from base b
  )
  select r.*, ((r.rn - 1) / 10)::int rnd, ((r.rn - 1) % 10)::int slot,
         case when ((r.rn - 1) / 10) % 2 = 0 then 10 - ((r.rn - 1) % 10) else ((r.rn - 1) % 10) + 1 end tix
    from ranked r where r.rn <= r.need * 10;
  alter table dm_pool add column team int, add column trk int, add column kept boolean, add column lineup text, add column lpos int;
  update dm_pool set team = t_ids[tix];
  update dm_pool d set trk = x.trk, kept = x.trk <= 18 from (select id, row_number() over (partition by team order by rate desc, avg26 desc) trk from dm_pool) x where x.id = d.id;
  -- Best 18 on the field by last season's average, then one bench player per line.
  update dm_pool d set lineup = x.line, lpos = x.lr from (
    select id, line, row_number() over (partition by team, line order by avg26 desc, rate desc) lr from dm_pool) x
   where x.id = d.id and x.lr <= case x.line when 'DEF' then 5 when 'MID' then 7 when 'RUC' then 1 else 5 end;
  update dm_pool d set lineup = 'BENCH', lpos = x.b - 1 from (
    select id, row_number() over (partition by team order by avg26 desc) b from (
      select id, team, avg26, row_number() over (partition by team, line order by avg26 desc, rate desc) lr from dm_pool where lineup is null) y
     where y.lr = 1) x
   where x.id = d.id and x.b <= 4;

  insert into squad (player_id, team_id, is_keeper, is_rookie_keeper, acquired_how, acquired_season, lineup, lineup_pos, league_id, updated_at)
  select id, team, kept, false, case when kept then 'Keeper' else 'draft' end, case when kept then 2026 else 2027 end, lineup, lpos, lid, now()
    from dm_pool;

  -- 2026 ladder from list strength (with some luck), 2025 a little different.
  select array_agg(team order by sc desc) into rk26 from (
    select team, sum(avg26) filter (where trk <= 22) * (0.92 + demo_h('l26' || team_idx) * 0.16) sc, team_idx
      from (select d.*, array_position(t_ids, d.team) team_idx from dm_pool d) z group by team, team_idx) q;
  select array_agg(team order by sc desc) into rk25 from (
    select team, sum(avg26) filter (where trk <= 22) * (0.85 + demo_h('l25' || team_idx) * 0.30) sc, team_idx
      from (select d.*, array_position(t_ids, d.team) team_idx from dm_pool d) z group by team, team_idx) q;
  for yr in 2025 .. 2026 loop
    ladder_ids := case when yr = 2025 then rk25 else rk26 end;
    for i in 1 .. 10 loop
      insert into ladder (season, team_id, rank, wins, losses, draws, points, pts_for, pts_against, league_id)
      values (yr, ladder_ids[i], i, (case when yr = 2025 then wins25 else wins26 end)[i], 21 - (case when yr = 2025 then wins25 else wins26 end)[i], 0,
              4 * (case when yr = 2025 then wins25 else wins26 end)[i],
              round(21 * 1640 + ((case when yr = 2025 then wins25 else wins26 end)[i] - 10.5) * 820 + (demo_h(yr || 'f' || i) - 0.5) * 1400)::int,
              round(21 * 1640 - ((case when yr = 2025 then wins25 else wins26 end)[i] - 10.5) * 640 + (demo_h(yr || 'a' || i) - 0.5) * 1400)::int, lid);
    end loop;
    prem := ladder_ids[case when demo_h('gf' || yr) < 0.6 then 1 else 2 end];
    runr := ladder_ids[case when prem = ladder_ids[1] then (2 + floor(demo_h('ru' || yr) * 3))::int else 1 end];
    spn := ladder_ids[10];
    select initcap(left(split_part(p.name, ' ', 1), 1)) || '. ' || split_part(p.name, ' ', 2) into med
      from dm_pool d join players p on p.id = d.id
     order by case when yr = 2026 then d.avg26 else coalesce((select (h ->> 2)::numeric from jsonb_array_elements(p.hist) h where (h ->> 0)::int = 2025 limit 1), 0) end desc limit 1;
    insert into seasons (year, premier_id, runner_up_id, spoon_id, medal, gf_winner_score, gf_loser_score, league_id)
    values (yr, prem, runr, spn, med, 1780 + floor(demo_h('gw' || yr) * 160)::int, 1690 + floor(demo_h('gl' || yr) * 80)::int, lid);
    honour := honour || jsonb_build_object('year', yr, 'premier', (select name from teams where id = prem), 'runner_up', (select name from teams where id = runr),
                                           'spoon', (select name from teams where id = spn), 'medal', med);
  end loop;
  update leagues set settings = settings || jsonb_build_object('honour_roll', (select jsonb_agg(e order by (e ->> 'year')::int desc) from jsonb_array_elements(honour) e)) where id = lid;

  -- Picks: the 2027 draft (reverse of the 2026 ladder, 15 rounds, all used) and 2028 (16 rounds, a few traded).
  for r in 1 .. 15 loop
    for i in 1 .. 10 loop
      insert into picks (year, round, overall, original_team_id, owner_team_id, is_optional, kind, league_id)
      values (2027, r, (r - 1) * 10 + i, rk26[11 - i], rk26[11 - i], false, 'draft', lid);
    end loop;
  end loop;
  for r in 1 .. 16 loop
    for i in 1 .. 10 loop
      insert into picks (year, round, original_team_id, owner_team_id, is_optional, kind, league_id)
      values (2028, r, t_ids[i], case when r = 1 and i in (4, 9) then t_ids[case i when 4 then 7 else 3 end] when r = 2 and i = 1 then t_ids[5] else t_ids[i] end, r = 16, 'draft', lid);
    end loop;
  end loop;

  -- Draftees take their club's 2027 picks in order of value.
  create temp table dm_draft on commit drop as
  with d as (select id, team, row_number() over (partition by team order by rate desc) n from dm_pool where not kept),
       p as (select id pick_id, overall, round, owner_team_id team, row_number() over (partition by owner_team_id order by overall) n from picks where league_id = lid and year = 2027)
  select d.id player_id, d.team, p.pick_id, p.overall, p.round from d join p on p.team = d.team and p.n = d.n;
  update draft_room set status = 'posted', starts_at = (draft_day::timestamp at time zone 'Australia/Perth') + interval '19 hours',
         posted_at = (draft_day::timestamp at time zone 'Australia/Perth') + interval '22 hours', posted_by = p_user, bots = false, updated_at = now()
   where league_id = lid and year = 2027;
  insert into draft_room_picks (year, pick_id, overall, round, team_id, player_key, player, how, made_at, league_id)
  select 2027, x.pick_id, x.overall, x.round, x.team, 'p:' || p.id,
         jsonb_build_object('n', p.name, 'key', 'p:' || p.id, 'pos', d.line, 'club', p.afl_club, 'avg', d.avg26, 'games', d.g26, 'age', d.yrs, 'positions', to_jsonb(p.positions)),
         'pick', (draft_day::timestamp at time zone 'Australia/Perth') + interval '19 hours' + x.overall * interval '50 seconds', lid
    from dm_draft x join players p on p.id = x.player_id join dm_pool d on d.id = x.player_id;
  insert into draft_room_feed (year, kind, body, league_id) values (2027, 'info', 'The commish signed off the draft. Every club''s 2027 list is updated.', lid);

  -- Contracts. Keepers: signed in 2025 (seed) or 2026, at today's prices. Draftees: 2027 draft scale.
  insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, rookie, home_grown, how, status, league_id, created_at)
  select id, team, base, round(base * case tier when 'high' then 1.2 when 'none' then 1.4 else 1 end)::int, st, en, tier, rookie, hg, how, 'active', lid,
         make_date(st, 2, 1)::timestamptz
    from (
      select d.*, st, greatest(en, 2027 + case when demo_h('x' || d.id) < 0.45 then 0 else 1 end) en, tier, rookie, hg,
             case when st = 2025 then 'seed' when rookie then 'draft' when demo_h('h' || d.id) < 0.5 then 'extension' else 'fa' end how,
             greatest(5, round(d.rate * kc_length_factor(least(5, greatest(en, 2027) - st + 1)) * case when hg then 0.8 else 1 end))::int base
        from dm_pool d,
        lateral (select coalesce(d.debut_year, 2000) >= 2025 rookie) r1,
        lateral (select case when r1.rookie then 2026 when demo_h('s' || d.id) < 0.55 then 2025 else 2026 end st) s1,
        lateral (select s1.st + case when d.yrs <= 24 then 3 when d.yrs <= 28 then 2 else 1 end en,
                        case when r1.rookie then 'standard' when demo_h('t' || d.id) < 0.62 then 'standard' when demo_h('t' || d.id) < 0.82 then 'high' else 'none' end tier,
                        r1.rookie, r1.rookie hg) z
       where d.kept
    ) k;
  insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, rookie, home_grown, how, status, league_id, created_at)
  select x.player_id, x.team, s.k, s.k, 2027, case when d.yrs <= 21 then 2029 else 2027 + (case when d.yrs <= 25 then 1 else 0 end) end,
         'standard', d.yrs <= 21, true, 'draft', 'active', lid, (draft_day::timestamp at time zone 'Australia/Perth')
    from dm_draft x join dm_pool d on d.id = x.player_id,
    lateral (select kc_draft_salary(x.overall, x.round, d.yrs <= 21) k) s;

  -- History: a handful of 2026 release-clause moves and trades between the other clubs.
  create temp table dm_moves on commit drop as
  select c.id cid, c.player_id, c.team_id to_team, t_ids[2 + ((array_position(t_ids, c.team_id) + 2) % 9)] from_team, c.clause_kt fee,
         row_number() over (order by demo_h('mv' || c.player_id)) n
    from kc_contracts c where c.league_id = lid and c.team_id <> me_team and c.how in ('fa', 'extension') and c.tier <> 'none' and c.clause_kt is not null
   order by demo_h('mv' || c.player_id) limit 6;
  update dm_moves set from_team = case when from_team = to_team or from_team = me_team then t_ids[2 + (array_position(t_ids, to_team) % 9)] else from_team end;
  update kc_contracts c set how = 'clause', start_season = 2026 from dm_moves m where m.cid = c.id;
  insert into kc_transfers (player_id, from_team, to_team, kind, fee_kt, levy_kt, note, created_at, league_id)
  select player_id, from_team, to_team, case when n <= 4 then 'clause' else 'trade' end, case when n <= 4 then fee else 0 end, case when n <= 4 then fee / 10 else 0 end,
         case when n <= 4 then 'Moved now: release clause paid in the preseason window' else 'Traded for a 2027 second-round pick' end,
         make_date(2026, 1 + (n::int * 2) % 11, 3 + n::int * 4)::timestamptz, lid
    from dm_moves;
  insert into kc_transfers (player_id, from_team, to_team, kind, fee_kt, levy_kt, note, created_at, league_id)
  select null, null, null, 'draft', 0, 0, '2027 national draft posted: 150 players signed', (draft_day::timestamp at time zone 'Australia/Perth') + interval '22 hours', lid;

  -- Banks: 2025 starting bank, prize money, clause fees, fines, side bets. Your Club finishes on 1,000 KT.
  insert into kc_ledger (team_id, delta, reason, created_at, league_id) select t, 1000, '2025 starting bank', '2025-02-01', lid from unnest(t_ids) t;
  for yr in 2025 .. 2026 loop
    ladder_ids := case when yr = 2025 then rk25 else rk26 end;
    insert into kc_ledger (team_id, delta, reason, created_at, league_id) values
      ((select premier_id from seasons where league_id = lid and year = yr), 500, yr || ' premiership prize', make_date(yr, 9, 28), lid),
      ((select runner_up_id from seasons where league_id = lid and year = yr), 250, yr || ' runner-up prize', make_date(yr, 9, 28), lid),
      (ladder_ids[1], 150, yr || ' minor premiership', make_date(yr, 8, 20), lid);
  end loop;
  insert into kc_ledger (team_id, delta, reason, created_at, league_id)
  select to_team, -fee, 'Paid release clause: ' || kc_pname(player_id), make_date(2026, 1 + (n::int * 2) % 11, 3 + n::int * 4), lid from dm_moves where n <= 4
  union all
  select from_team, fee - fee / 10, 'Sold on release clause: ' || kc_pname(player_id), make_date(2026, 1 + (n::int * 2) % 11, 3 + n::int * 4), lid from dm_moves where n <= 4
  union all
  select t, -(10 + floor(demo_h('fine' || t) * 50))::int, 'Fine: captain loophole', '2026-05-12', lid from unnest(t_ids[2:10]) t where demo_h('fn' || t) < 0.5
  union all
  select t, (floor(demo_h('bet' || t) * 500) - 200)::int, '2026 KT pots and side bets', '2026-09-01', lid from unnest(t_ids[2:10]) t;

  -- Shares: Your Club holds three, bought back in July; price history to today.
  create temp table dm_shares on commit drop as
  select d.id player_id, me_team team, (1 + floor(demo_h('q' || d.id) * 3))::int qty, d.rate now_px,
         greatest(5, round(d.rate * (0.72 + demo_h('px' || d.id) * 0.4)))::int buy_px
    from dm_pool d where d.team <> me_team and d.kept and d.trk between 2 and 8 order by demo_h('sh' || d.id) limit 3;
  insert into dm_shares select d.id, d.team, 1 + (demo_h('q2' || d.id) * 2)::int, d.rate, greatest(5, round(d.rate * (0.8 + demo_h('p2' || d.id) * 0.35)))::int
    from dm_pool d where d.team <> me_team and d.trk between 3 and 6 and demo_h('bs' || d.id) < 0.3 and d.id not in (select player_id from dm_shares) limit 12;
  insert into kc_shares (league_id, team_id, player_id, qty, cost_kt, updated_at) select lid, team, player_id, qty, qty * buy_px, '2026-07-14' from dm_shares;
  insert into kc_share_trades (league_id, team_id, player_id, side, qty, price_kt, gross_kt, fee_kt, tax_kt, net_kt, basis_kt, created_at)
  select lid, team, player_id, 'buy', qty, buy_px, qty * buy_px, round(qty * buy_px * 0.05)::int, 0, -(qty * buy_px + round(qty * buy_px * 0.05)::int), qty * buy_px, '2026-07-14' from dm_shares;
  insert into kc_ledger (team_id, delta, reason, created_at, league_id)
  select team, -(qty * buy_px + round(qty * buy_px * 0.05)::int), 'Bought ' || qty || ' share' || case when qty > 1 then 's' else '' end || ': ' || kc_pname(player_id), '2026-07-14', lid from dm_shares;
  insert into kc_share_prices (league_id, player_id, day, price)
  select lid, s.player_id, today - g, greatest(3, round(s.buy_px + (s.now_px - s.buy_px) * ((140 - g) / 140.0) + (demo_h(s.player_id || 'w' || g) - 0.5) * s.now_px * 0.08))::int
    from (select distinct on (player_id) * from dm_shares) s, generate_series(0, 139) g
  on conflict do nothing;

  select coalesce(sum(delta), 0) into bal from kc_ledger where league_id = lid and team_id = me_team;
  if bal <> 1000 then
    insert into kc_ledger (team_id, delta, reason, created_at, league_id)
    values (me_team, 1000 - bal, case when 1000 - bal > 0 then '2026 KT pots and side bets' else 'Contract extension fees' end, '2026-09-01', lid);
  end if;

  -- Caps: room for everyone's list, with headroom.
  select max(s) into top_total from (select sum(salary_k) s from kc_contracts where league_id = lid group by team_id) x;
  select max(s) into top_kept from (select sum(salary_k) s from kc_contracts where league_id = lid and not (how = 'draft' and start_season = 2027) group by team_id) x;
  update kc_settings set keeper_cap_k = ceil((top_kept + 60) / 50.0) * 50, season_cap_k = ceil((top_total + 120) / 50.0) * 50,
         tax_line_k = ceil((top_total + 60) / 50.0) * 50
   where league_id = lid;

  -- The tutorial: a rival triggers the clause on one of yours (833 KT, so 750 after the levy), then you buy one of theirs.
  select c.* into sell from kc_contracts c join dm_pool d on d.id = c.player_id
   where c.league_id = lid and c.team_id = me_team and c.tier = 'standard' and not c.rookie and d.trk between 6 and 16 and c.end_season >= 2028
   order by abs(coalesce(c.clause_kt, 0) - 833), c.player_id limit 1;
  if sell.id is not null then update kc_contracts set clause_kt = 833 where id = sell.id; end if;
  select c.* into tgt from kc_contracts c join dm_pool d on d.id = c.player_id
   where c.league_id = lid and c.team_id <> me_team and c.tier = 'standard' and c.clause_kt between 1250 and 1700 and c.end_season >= 2028
     and c.id not in (select cid from dm_moves)
   order by d.avg26 desc, c.player_id limit 1;

  -- A little life: chat, news.
  insert into chat_messages (team_id, body, created_at, league_id) values
    (t_ids[3], 'Who''s got room under the cap for a clause buy this window? Asking for a friend 👀', now() - interval '3 days 4 hours', lid),
    (t_ids[6], 'Draft board was brutal. Took my guy two picks too late.', now() - interval '2 days 20 hours', lid),
    (t_ids[2], 'Shares in my ruckman are up 30% since July. Not selling.', now() - interval '1 day 9 hours', lid),
    (t_ids[9], 'Premiership cup is staying at my place another year. Just saying.', now() - interval '7 hours', lid);
  insert into news (kind, title, details, pinned, created_at, league_id) values
    ('Draft day', '2027 draft posted', 'Every club''s 2027 list is updated. The preseason window is open: release clauses move players straight away until it closes.', true, now() - interval '3 days', lid),
    ('News', (select name from teams where id = (select premier_id from seasons where league_id = lid and year = 2026)) || ' are the 2026 premiers',
     'Back-to-back talk has already started.', false, now() - interval '70 days', lid);

  update leagues set settings = settings || jsonb_build_object('demo', jsonb_build_object(
      'owner', p_user, 'created', now(), 'expires', now() + interval '24 hours', 'bots', to_jsonb(t_ids[2:10]), 'step', 'welcome',
      'sell', case when sell.id is null then null else jsonb_build_object('cid', sell.id, 'pid', sell.player_id, 'price', 833, 'buyer', t_ids[2]) end,
      'target', case when tgt.id is null then null else jsonb_build_object('cid', tgt.id, 'pid', tgt.player_id, 'price', tgt.clause_kt, 'seller', tgt.team_id) end))
   where id = lid;
  update data_version set v = v + 1 where id = 1;
  return jsonb_build_object('league_id', lid, 'team_id', me_team);
end $fn$;
revoke all on function public.demo_build(uuid) from public, anon, authenticated;
revoke all on function public.demo_h(text) from public, anon;

-- Later (MCP): draft_room_picks unique index is now (league_id, year, player_key) — it was (year, player_key) across
-- every league, which blocked a second league drafting the same player. demo_action gains 'seen:<page>' for page tours;
-- demo_build gives Your Club the footy logo (/demo/footy.svg) and one share holding (2 shares in a young star, bought at
-- 68% of today's price).

-- Later (MCP, in place): Your Club is Bodega Boys' list (fixed player ids) plus 2026 draftees Knapp, Caylen Murray and
-- Van Hattum: 14 signed beyond 2027, four in their final year (Bailey Smith the star to extend), three unsigned free
-- agents (Luke Parker the in-form one to sign), 12 draftees (Your Club traded its last three 2027 picks). The rest of
-- the pool is snaked across the nine bot clubs. A Midfield Mafia trade offer sits on the desk, and Your Club's Cup side
-- for round 5 is saved with the Utility spot empty.
-- Later: Your Club now has 13 on deals (10 beyond 2027; Smith, Hewett, Zorko in their final year), three draftees
-- (Knapp, Murray, Van Hattum) and 17 unsigned free agents; kept salary ~$874k against a ~$1,100k hard cap.
-- Later: kc_rate_cache_season skips its full re-price when khq.bulk = '1' (demo builds copy market values), taking a
-- demo build from ~5.7s to ~0.5s; the slow one tripped the 8s API statement timeout under load.

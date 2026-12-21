-- 0124 · League economy: the commish's stock market switch, the season top-up and the end-of-season payout.
--
--   • kc_settings.topup_kt: new KT every club gets at rollover. Default 0, so the league doesn't inflate. Rollover
--     used to hand every club start_kt again; start_kt is now only the bank a club starts the league with.
--   • kc_settings.payout: how the league bank pays out at season end, in % of what's free in the bank (balance less
--     pledged prizes): premier, runner-up, minor premier, an even share for every club, a catch-up share weighted to the
--     bottom of the ladder (last gets n parts, first gets 1), and what stays in the bank. Must add up to 100.
--     Default 30 / 10 / 10 / 50 even / 0 / 0.
--   • kc_payout_preview(): what each club would get today. Every member can see it.
--   • kc_payout_season(premier, runner, minor): the commish pays it out once a season. Each part is a paid bank_prizes
--     row (ref 'payout:<season>:<part>:<team>'), so the league bank's balance and history account for it, and a line
--     on the club's token record.
--   • kc_set_economy(): the commish saves the stock market switch, top-up and payout split (logged).
--   • kc_shares_cash_out(): the commish sells every holding back at market value, no fee or tax. Switching the
--     market off on its own freezes buying; holders can still sell.

alter table public.kc_settings
  add column if not exists topup_kt int not null default 0 check (topup_kt between 0 and 100000),
  add column if not exists payout jsonb not null default '{"premier":30,"runner":10,"minor":10,"even":50,"catchup":0,"keep":0}'::jsonb;

alter table public.kc_share_trades drop constraint if exists kc_share_trades_side_check;
alter table public.kc_share_trades add constraint kc_share_trades_side_check check (side in ('buy', 'sell', 'rewind', 'cashout'));

-- Rollover: the season top-up replaces the fresh starting bank, and nothing is added when it's 0.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.kc_rollover()'::regprocedure);
  if position('topup_kt' in d) = 0 then
    d := replace(d, 'select id, k.start_kt, (k.season + 1) || '' starting bank'' from teams where league_id = public.current_league() and not coalesce(is_guest, false);',
                    'select id, k.topup_kt, (k.season + 1) || '' season top-up'' from teams where league_id = public.current_league() and not coalesce(is_guest, false) and k.topup_kt > 0;');
    if position('topup_kt' in d) = 0 then raise exception 'kc_rollover: top-up patch did not apply'; end if;
    execute d;
  end if;
end $$;

-- The split, checked: whole numbers 0 to 100 that add up to 100.
create or replace function public.kc_payout_ok(p jsonb) returns boolean language sql immutable as $$
  select coalesce((select bool_and(jsonb_typeof(p -> k) = 'number' and (p ->> k)::numeric between 0 and 100 and (p ->> k)::numeric = round((p ->> k)::numeric))
                     from unnest(array['premier', 'runner', 'minor', 'even', 'catchup', 'keep']) k), false)
     and (select sum((p ->> k)::int) from unnest(array['premier', 'runner', 'minor', 'even', 'catchup', 'keep']) k) = 100
$$;

-- What each club gets: one row per club per part. Premier, runner-up and minor premier default to the season's
-- record (seasons.premier_id / runner_up_id, ladder rank 1); the commish can name them instead.
create or replace function public.kc_payout_rows(p_premier int default null, p_runner int default null, p_minor int default null)
returns table (team_id int, part text, kt int)
language plpgsql stable security definer set search_path = public as $$
declare k kc_settings; b json; free int; p jsonb; n int; pr int; ru int; mi int; lad_season int; parts int;
begin
  select * into k from kc_settings where league_id = public.current_league();
  b := public.kc_league_bank();
  free := greatest(0, coalesce((b ->> 'balance')::int, 0) - coalesce((b ->> 'pledged')::int, 0));
  p := k.payout;
  select count(*) into n from teams where league_id = public.current_league() and not coalesce(is_guest, false);
  if n = 0 or free = 0 then return; end if;
  select max(season) into lad_season from ladder where league_id = public.current_league() and season <= k.season;
  pr := coalesce(p_premier, (select premier_id from seasons where league_id = public.current_league() and year = k.season));
  ru := coalesce(p_runner, (select runner_up_id from seasons where league_id = public.current_league() and year = k.season));
  mi := coalesce(p_minor, (select l.team_id from ladder l where l.league_id = public.current_league() and l.season = lad_season order by l.rank limit 1));
  if pr is not null then return query select pr, 'premier'::text, floor(free * (p ->> 'premier')::int / 100.0)::int; end if;
  if ru is not null then return query select ru, 'runner'::text, floor(free * (p ->> 'runner')::int / 100.0)::int; end if;
  if mi is not null then return query select mi, 'minor'::text, floor(free * (p ->> 'minor')::int / 100.0)::int; end if;
  return query select t.id, 'even'::text, floor(free * (p ->> 'even')::int / 100.0 / n)::int
                 from teams t where t.league_id = public.current_league() and not coalesce(t.is_guest, false);
  -- Catch-up: last on the ladder gets n parts, first gets 1. Clubs without a ladder spot count as last.
  select coalesce(sum(coalesce(l.rank, n)), 0) into parts
    from teams t left join ladder l on l.team_id = t.id and l.league_id = t.league_id and l.season = lad_season
   where t.league_id = public.current_league() and not coalesce(t.is_guest, false);
  if parts > 0 then
    return query select t.id, 'catchup'::text, floor(free * (p ->> 'catchup')::int / 100.0 * coalesce(l.rank, n) / parts)::int
                   from teams t left join ladder l on l.team_id = t.id and l.league_id = t.league_id and l.season = lad_season
                  where t.league_id = public.current_league() and not coalesce(t.is_guest, false);
  end if;
end $$;

-- Everything the League economy page shows. Every member can read it.
create or replace function public.kc_economy(p_premier int default null, p_runner int default null, p_minor int default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k kc_settings; b json; lad_season int; done boolean;
begin
  if not public.is_member() then return null; end if;
  select * into k from kc_settings where league_id = public.current_league();
  b := public.kc_league_bank();
  select max(season) into lad_season from ladder where league_id = public.current_league() and season <= k.season;
  done := exists (select 1 from bank_prizes where league_id = public.current_league() and ref like 'payout:' || k.season || ':%');
  return jsonb_build_object(
    'season', k.season, 'topup_kt', k.topup_kt, 'start_kt', k.start_kt, 'payout', k.payout, 'shares_open', k.shares_open, 'paid_out', done,
    'bank', b,
    'free', greatest(0, coalesce((b ->> 'balance')::int, 0) - coalesce((b ->> 'pledged')::int, 0)),
    'shares', (select jsonb_build_object('qty', coalesce(sum(qty), 0), 'clubs', count(distinct team_id), 'cost', coalesce(sum(cost_kt), 0),
                 'value', coalesce(sum(qty * coalesce((select rate_k from kc_rate_cache r where r.league_id = s.league_id and r.player_id = s.player_id), 10)), 0))
                 from kc_shares s where league_id = public.current_league()),
    'clubs', (select jsonb_agg(jsonb_build_object(
                'id', t.id, 'name', t.name, 'rank', l.rank,
                'bank', coalesce((select sum(delta) from kc_ledger g where g.team_id = t.id and g.league_id = t.league_id), 0),
                'parts', coalesce((select jsonb_object_agg(r.part, r.kt) from public.kc_payout_rows(p_premier, p_runner, p_minor) r where r.team_id = t.id), '{}'::jsonb))
                order by coalesce(l.rank, 99), t.name)
              from teams t left join ladder l on l.team_id = t.id and l.league_id = t.league_id and l.season = lad_season
             where t.league_id = public.current_league() and not coalesce(t.is_guest, false)),
    'picks', jsonb_build_object(
      'premier', coalesce(p_premier, (select premier_id from seasons where league_id = public.current_league() and year = k.season)),
      'runner', coalesce(p_runner, (select runner_up_id from seasons where league_id = public.current_league() and year = k.season)),
      'minor', coalesce(p_minor, (select l.team_id from ladder l where l.league_id = public.current_league() and l.season = lad_season order by l.rank limit 1))));
end $$;

-- Commish: save the stock market switch, the season top-up and the payout split.
create or replace function public.kc_set_economy(p_shares_open boolean, p_topup int, p_payout jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare k kc_settings; p jsonb;
begin
  if not public.is_commish() then raise exception 'Only the commish can change the league economy'; end if;
  if p_topup is null or p_topup < 0 or p_topup > 100000 then raise exception 'The top-up is 0 to 100,000 KT'; end if;
  p := jsonb_build_object('premier', p_payout -> 'premier', 'runner', p_payout -> 'runner', 'minor', p_payout -> 'minor',
                          'even', p_payout -> 'even', 'catchup', p_payout -> 'catchup', 'keep', p_payout -> 'keep');
  if not public.kc_payout_ok(p) then raise exception 'The payout split needs whole numbers that add up to 100%%'; end if;
  select * into k from kc_settings where league_id = public.current_league() for update;
  update kc_settings set shares_open = p_shares_open, topup_kt = p_topup, payout = p, updated_at = now() where league_id = public.current_league();
  perform public.kc_log(null::int, null, null, 'seed', 0, 0, 'Commish: league economy saved (stock market '
    || case when p_shares_open then 'on' else 'off' end || ', top-up ' || p_topup || ' KT, payout '
    || (p ->> 'premier') || '/' || (p ->> 'runner') || '/' || (p ->> 'minor') || '/' || (p ->> 'even') || '/' || (p ->> 'catchup') || '/' || (p ->> 'keep') || ')');
  return 'Saved';
end $$;

-- Commish: pay the season out of the league bank. Once a season.
create or replace function public.kc_payout_season(p_premier int, p_runner int, p_minor int) returns int
language plpgsql security definer set search_path = public as $$
declare k kc_settings; r record; total int := 0; lbl text; nm text;
begin
  if not public.is_commish() then raise exception 'Only the commish can pay out the season'; end if;
  select * into k from kc_settings where league_id = public.current_league() for update;
  if exists (select 1 from bank_prizes where league_id = public.current_league() and ref like 'payout:' || k.season || ':%') then
    raise exception 'The % payout has already been made', k.season;
  end if;
  for t in 1..3 loop
    if (array[p_premier, p_runner, p_minor])[t] is not null and not exists (select 1 from teams where id = (array[p_premier, p_runner, p_minor])[t] and league_id = public.current_league() and not coalesce(is_guest, false)) then
      raise exception 'Pick clubs in this league';
    end if;
  end loop;
  for r in select * from public.kc_payout_rows(p_premier, p_runner, p_minor) where kt > 0 loop
    lbl := k.season || ' ' || case r.part when 'premier' then 'premiers' when 'runner' then 'runner-up' when 'minor' then 'minor premiers'
                                         when 'even' then 'even share' else 'catch-up share' end;
    insert into bank_prizes (season, label, kt, status, team_id, paid_at, ref) values (k.season, lbl, r.kt, 'paid', r.team_id, now(), 'payout:' || k.season || ':' || r.part || ':' || r.team_id);
    perform public.kc_pay(r.team_id, r.kt, 'Season payout: ' || lbl);
    total := total + r.kt;
  end loop;
  if total = 0 then raise exception 'There''s nothing in the league bank to pay out'; end if;
  perform public.kc_log(null::int, null, null, 'seed', 0, 0, 'Commish: paid out ' || total || ' KT from the league bank for ' || k.season);
  return total;
end $$;

-- Commish: sell every share back to the league at market value, no fee or tax.
create or replace function public.kc_shares_cash_out() returns int
language plpgsql security definer set search_path = public as $$
declare h record; price int; total int := 0;
begin
  if not public.is_commish() then raise exception 'Only the commish can cash out the stock market'; end if;
  for h in select s.*, coalesce(p.full_name, p.name) nm from kc_shares s join players p on p.id = s.player_id where s.league_id = public.current_league() for update of s loop
    price := coalesce((select rate_k from kc_rate_cache r where r.league_id = public.current_league() and r.player_id = h.player_id), 10);
    perform public.kc_pay(h.team_id, price * h.qty, 'Shares: cashed out ' || h.qty || ' × ' || h.nm || ' at ' || price || ' KT (stock market closed)');
    insert into kc_share_trades (team_id, player_id, side, qty, price_kt, gross_kt, fee_kt, tax_kt, net_kt, basis_kt)
      values (h.team_id, h.player_id, 'cashout', h.qty, price, price * h.qty, 0, 0, price * h.qty, h.cost_kt);
    total := total + price * h.qty;
  end loop;
  delete from kc_shares where league_id = public.current_league();
  update kc_settings set shares_open = false, updated_at = now() where league_id = public.current_league();
  perform public.kc_log(null::int, null, null, 'seed', 0, 0, 'Commish: stock market closed and cashed out (' || total || ' KT)');
  return total;
end $$;

revoke execute on function public.kc_payout_rows(int, int, int), public.kc_economy(int, int, int),
  public.kc_set_economy(boolean, int, jsonb), public.kc_payout_season(int, int, int), public.kc_shares_cash_out() from public, anon;
grant execute on function public.kc_economy(int, int, int), public.kc_set_economy(boolean, int, jsonb),
  public.kc_payout_season(int, int, int), public.kc_shares_cash_out() to authenticated;
grant create on schema public to khq_definer;
alter function public.kc_payout_rows(int, int, int) owner to khq_definer;
alter function public.kc_economy(int, int, int) owner to khq_definer;
alter function public.kc_set_economy(boolean, int, jsonb) owner to khq_definer;
alter function public.kc_payout_season(int, int, int) owner to khq_definer;
alter function public.kc_shares_cash_out() owner to khq_definer;
revoke create on schema public from khq_definer;

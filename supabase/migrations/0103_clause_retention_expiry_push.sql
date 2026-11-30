-- Release clauses: retention fee, automatic completion after 48 hours, and push notifications.
--
-- 1. Retention fee. To keep a player whose clause was paid, the owner now pays retain_pct% of the clause (league
--    setting, 0-100, default 50) into the league bank, plus the buyer's salary terms as before. The buyer is refunded in
--    full. 0 = no KT needed, 100 = the old full match.
-- 2. Expiry. Every 5 minutes pg_cron completes any clause whose 48 hours are up, exactly as if the owner had let him
--    go: he moves now if a transfer window is open, otherwise he signs for next season and plays out this one.
-- 3. Push. Phones subscribe (push_subscriptions); events queue messages (push_outbox) for every coach of a club; the
--    push-send edge function delivers them. Clause paid, matched, completed and expired all notify.

-- 1. Retention fee ---------------------------------------------------------------------------------------------------
alter table kc_settings add column if not exists retain_pct int not null default 50 check (retain_pct between 0 and 100);

create or replace function public.kc_match(claim_id bigint)
returns text language plpgsql security definer set search_path to 'public' as $$
declare cl kc_claims; c kc_contracts; k kc_settings; win boolean; yrs int; sal int; fee int;
begin
  select * into k from kc_settings where league_id = public.current_league();
  select * into cl from kc_claims where id = claim_id and status = 'pending' and league_id = public.current_league() for update;
  if cl is null then raise exception 'That clause isn''t waiting on you'; end if;
  if cl.seller_team is distinct from public.my_team_id() and not public.is_commish() then raise exception 'Only his club can keep him'; end if;
  if cl.expires_at < now() then raise exception 'The 48 hours are up'; end if;
  if exists (select 1 from kc_claims where player_id = cl.player_id and status = 'matched' and season = cl.season and league_id = public.current_league()) then
    raise exception 'You''ve already kept him once this season';
  end if;
  fee := cl.price_kt * coalesce(k.retain_pct, 50) / 100;
  if fee > 0 and public.kc_bank(cl.seller_team) < fee then raise exception 'You need % KT to keep him and have %', fee, public.kc_bank(cl.seller_team); end if;
  select * into c from kc_contracts where id = cl.contract_id for update;
  yrs := coalesce(cl.offer_years, greatest(1, c.end_season - k.season + 1));
  sal := coalesce(cl.offer_salary_k, c.salary_k);
  win := k.window_open and coalesce(k.window_closes_at > now(), true);
  if public.kc_salary(cl.seller_team, case when win then k.season else k.season + 1 end) - c.salary_k + sal > k.season_cap_k then
    raise exception 'Keeping him on $%k would take you over the $%k cap', sal, k.season_cap_k;
  end if;
  perform public.kc_pay(cl.seller_team, -fee, 'Retention fee: ' || public.kc_pname(cl.player_id));
  perform public.kc_pay(cl.buyer_team, cl.price_kt, 'Clause refunded, player kept: ' || public.kc_pname(cl.player_id));
  if win then
    update kc_contracts set base_k = sal, salary_k = sal, start_season = k.season, end_season = k.season + yrs - 1,
           clause_kt = case when tier in ('standard', 'high') then public.kc_clause_at(player_id, tier, league_id) else null end, updated_at = now()
     where id = c.id;
  else
    update kc_contracts set status = 'voided', updated_at = now()
     where player_id = c.player_id and status = 'pending' and team_id = cl.seller_team and league_id = c.league_id;
    update kc_contracts set end_season = k.season, updated_at = now() where id = c.id;
    insert into kc_contracts (player_id, team_id, base_k, salary_k, start_season, end_season, tier, how, status, home_grown, clause_kt)
    values (c.player_id, cl.seller_team, sal, sal, k.season + 1, k.season + yrs, c.tier, 'match', 'pending', c.home_grown,
            case when c.tier in ('standard', 'high') then public.kc_clause_at(c.player_id, c.tier, c.league_id) else null end);
  end if;
  update kc_claims set status = 'matched' where id = cl.id;
  perform public.kc_log(cl.player_id, cl.buyer_team, cl.seller_team, 'match', cl.price_kt, fee,
    'Kept: retention fee ' || fee || ' KT, stays on $' || sal || 'k to ' || (case when win then k.season else k.season + 1 end + yrs - 1));
  return 'matched';
end $$;

-- League bank counts retention fees as income.
create or replace function public.kc_league_bank()
returns json language sql stable security definer set search_path to 'public' as $$
  with lg as (select l.id, l.created_at born, coalesce((l.settings -> 'rules' ->> 'bank_start_kt')::int, 100) start_kt
                from leagues l where l.id = public.current_league()),
  fees as (
    select 'start' src, lg.start_kt kt, lg.born at from lg where lg.start_kt > 0
    union all
    select case
             when reason like 'Deficit fee%' then 'deficit'
             when reason like 'Extension fee%' then 'extension'
             when reason like 'Release fee%' then 'release'
             when reason like 'Matched clause (burned)%' then 'burned'
             when reason like 'Retention fee%' then 'retain'
           end src, -delta kt, created_at at
      from kc_ledger, lg where league_id = lg.id and delta < 0
    union all
    select 'levy', levy_kt, created_at from kc_transfers, lg where league_id = lg.id and levy_kt > 0 and kind <> 'match'
    union all
    select 'games', cut_kt, coalesce(settled_at, created_at) from kt_pots, lg where league_id = lg.id and status = 'paid' and cut_kt > 0
    union all
    select 'shares', fee_kt + tax_kt, created_at from kc_share_trades, lg where league_id = lg.id and side in ('buy', 'sell') and fee_kt + tax_kt > 0
  ),
  flows as (
    select at, kt from fees where src is not null
    union all
    select coalesce(paid_at, created_at), -kt from bank_prizes, lg where league_id = lg.id and status = 'paid'
  ),
  daily as (select (at at time zone 'Australia/Perth')::date d, sum(kt)::int kt from flows group by 1),
  hist as (select d, sum(kt) over (order by d)::int bal from daily),
  inflow as (select src, sum(kt)::int kt from fees where src is not null group by src),
  paid as (select coalesce(sum(kt), 0)::int kt from bank_prizes, lg where league_id = lg.id and status = 'paid'),
  pledged as (select coalesce(sum(kt), 0)::int kt from bank_prizes, lg where league_id = lg.id and status = 'pledged')
  select json_build_object(
    'sources', coalesce((select json_object_agg(src, kt) from inflow), '{}'::json),
    'collected', coalesce((select sum(kt) from inflow where src <> 'start'), 0),
    'start', coalesce((select kt from inflow where src = 'start'), 0),
    'paid', (select kt from paid),
    'pledged', (select kt from pledged),
    'balance', coalesce((select sum(kt) from inflow), 0) - (select kt from paid),
    'history', coalesce((select json_agg(json_build_array(d, bal) order by d) from hist), '[]'::json))
  where public.is_member()
$$;

-- 3. Push (tables first: the expiry job and triggers queue into them) ------------------------------------------------
create table if not exists push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
alter table push_subscriptions enable row level security;
drop policy if exists "own subscriptions" on push_subscriptions;
create policy "own subscriptions" on push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists push_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  league_id int,
  title text not null,
  body text not null,
  url text,
  tag text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  result text
);
alter table push_outbox enable row level security;  -- no policies: only the sender (service role) reads it
create index if not exists push_outbox_unsent on push_outbox (created_at) where sent_at is null;

create extension if not exists pg_net with schema extensions;

-- Ask the push-send edge function to deliver whatever is queued. Fire and forget; the 5-minute job retries.
create or replace function public.push_kick() returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from push_outbox o join push_subscriptions s on s.user_id = o.user_id where o.sent_at is null) then
    perform net.http_post(url := 'https://lodkrficvsrdxgeajcdq.supabase.co/functions/v1/push-send',
                          body := '{}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  end if;
end $$;

create or replace function public.push_outbox_kick_trg() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin perform public.push_kick(); return null; end $$;
drop trigger if exists push_outbox_kick on push_outbox;
create trigger push_outbox_kick after insert on push_outbox for each statement execute function public.push_outbox_kick_trg();

-- Queue a message for every signed-in coach of a club.
create or replace function public.notify_team(t int, lg int, title text, body text, url text, tag text default null)
returns void language sql security definer set search_path to 'public' as $$
  insert into push_outbox (user_id, league_id, title, body, url, tag)
  select distinct m.user_id, lg, title, body, url, tag from members m where m.team_id = t and m.league_id = lg and m.user_id is not null;
$$;

-- "Send me a test": queues one message for the signed-in user.
create or replace function public.push_test() returns int language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select count(*) into n from push_subscriptions where user_id = auth.uid();
  if n = 0 then raise exception 'Turn on notifications on this device first'; end if;
  insert into push_outbox (user_id, league_id, title, body, url, tag)
  values (auth.uid(), public.current_league(), 'Keeper HQ test', 'Notifications are working on this device.', '/clubhouse', 'test');
  return n;
end $$;
revoke all on function public.push_test() from public, anon;
grant execute on function public.push_test() to authenticated;

-- Clause notifications.
create or replace function public.kc_claims_notify_trg() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare pn text := public.kc_pname(new.player_id); buyer text; seller text; win boolean; k kc_settings; fee int;
begin
  select coalesce(short_code, name) into buyer from teams where id = new.buyer_team;
  select coalesce(short_code, name) into seller from teams where id = new.seller_team;
  select * into k from kc_settings where league_id = new.league_id;
  win := k.window_open and coalesce(k.window_closes_at > now(), true);
  if tg_op = 'INSERT' and new.status = 'pending' then
    fee := new.price_kt * coalesce(k.retain_pct, 50) / 100;
    perform public.notify_team(new.seller_team, new.league_id, buyer || ' paid ' || pn || '''s release clause',
      'You have 48 hours to keep him' || case when fee > 0 then ' (' || fee || ' KT retention fee)' else '' end || ' or he leaves.',
      '/clubhouse/' || new.seller_team || '?view=contracts', 'clause-' || new.id);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status <> old.status then
    if new.status = 'matched' then
      perform public.notify_team(new.buyer_team, new.league_id, seller || ' kept ' || pn,
        'Your ' || new.price_kt || ' KT has been refunded.', '/clubhouse/' || new.buyer_team || '?view=contracts', 'clause-' || new.id);
    elsif new.status = 'completed' then
      perform public.notify_team(new.buyer_team, new.league_id, pn || ' is yours',
        case when win then 'He joins your club now.' else 'He signs for next season and joins you at the end of this one.' end,
        '/clubhouse/' || new.buyer_team || '?view=contracts', 'clause-' || new.id);
      perform public.notify_team(new.seller_team, new.league_id, pn || ' has gone to ' || buyer,
        case when win then 'He leaves now. ' else 'He plays out the season with you, then leaves. ' end || 'The fee is in your bank, less the levy.',
        '/clubhouse/' || new.seller_team || '?view=contracts', 'clause-' || new.id);
    elsif new.status = 'cancelled' then
      perform public.notify_team(new.buyer_team, new.league_id, 'Clause for ' || pn || ' fell through',
        'Your ' || new.price_kt || ' KT has been refunded.', '/clubhouse/' || new.buyer_team || '?view=contracts', 'clause-' || new.id);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists kc_claims_notify on kc_claims;
create trigger kc_claims_notify after insert or update of status on kc_claims for each row execute function public.kc_claims_notify_trg();

-- 2. Expiry -----------------------------------------------------------------------------------------------------------
-- Completes every clause whose 48 hours are up, in its own league. Run by pg_cron; returns how many it finished.
create or replace function public.kc_expire_claims() returns int language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0;
begin
  for r in select id, league_id from kc_claims where status = 'pending' and expires_at <= now() order by expires_at loop
    begin
      -- Run as that league: every insert inside defaults its league_id from this header.
      perform set_config('request.headers', json_build_object('x-league-id', r.league_id::text)::text, true);
      perform public.kc_complete_claim(r.id);
      n := n + 1;
    exception when others then
      raise warning 'kc_expire_claims: claim % failed: %', r.id, sqlerrm;
    end;
  end loop;
  perform set_config('request.headers', '', true);
  return n;
end $$;
revoke all on function public.kc_expire_claims() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname in ('kc-expire-claims', 'push-sweep');
select cron.schedule('kc-expire-claims', '*/5 * * * *', 'select public.kc_expire_claims()');
select cron.schedule('push-sweep', '*/5 * * * *', 'select public.push_kick()');

-- Keeping a player outside a window writes a 'match' contract for next season: allow it (this was missing before).
alter table kc_contracts drop constraint if exists kc_contracts_how_check;
alter table kc_contracts add constraint kc_contracts_how_check check (how = any (array['seed','rookie','draft','extension','free_agent','clause','auction','trade','match']));

-- Push signing keys live in Supabase Vault (vapid_private, vapid_public; created by hand, never in git). Only the
-- push-send edge function (service role) can read them.
create or replace function public.push_vapid() returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object('private', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private'),
                           'public', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public'));
$$;
revoke all on function public.push_vapid() from public, anon, authenticated;
grant execute on function public.push_vapid() to service_role;

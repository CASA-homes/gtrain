-- Demos ready to hand out. Building one takes ~6s of database time, so a few visitors at once all timed out. Now a job
-- keeps finished demo leagues waiting (nobody's a member yet) and demo_start gives the next one away in milliseconds.
alter table public.desks alter column created_by drop not null;   -- a waiting demo's trade desk has no owner yet

do $$
declare d text := pg_get_functiondef('public.demo_build(uuid)'::regprocedure);
  a text := 'insert into members (user_id, email, team_id, is_commish, display_name, league_id) values (p_user, '''', me_team, true, ''You'', lid);';
begin
  if position(a in d) = 0 then raise exception 'demo_build has changed'; end if;
  execute replace(d, a, 'if p_user is not null then ' || a || ' end if;');
end $$;

/* A waiting demo: a demo league whose owner is null. Built in the last 12 hours, so its dates are still fresh. */
create or replace function public.demo_claim(p_user uuid) returns jsonb
 language plpgsql security definer set search_path to 'public' as $$
declare lid int; tid int;
begin
  select id into lid from leagues
   where settings ? 'demo' and created_by is null and created_at > now() - interval '12 hours'
   order by id limit 1 for update skip locked;
  if lid is null then return null; end if;
  perform set_config('request.headers', json_build_object('x-league-id', lid::text)::text, true);
  select min(id) into tid from teams where league_id = lid;
  update leagues set created_by = p_user, settings = settings || jsonb_build_object('demo', (settings -> 'demo') ||
         jsonb_build_object('owner', p_user, 'created', now(), 'expires', now() + interval '24 hours')) where id = lid;
  insert into members (user_id, email, team_id, is_commish, display_name, league_id) values (p_user, '', tid, true, 'You', lid);
  update desks set created_by = p_user where league_id = lid;
  update draft_room set posted_by = p_user where league_id = lid;
  return jsonb_build_object('league_id', lid, 'team_id', tid);
end $$;
revoke all on function public.demo_claim(uuid) from public, anon, authenticated;

create or replace function public.demo_start() returns jsonb
 language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); r record; got jsonb;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select l.id, m.team_id into r from members m join leagues l on l.id = m.league_id
   where m.user_id = me and l.settings ? 'demo' and (l.settings -> 'demo' ->> 'expires')::timestamptz > now()
   order by l.id desc limit 1;
  if found then return jsonb_build_object('league_id', r.id, 'team_id', r.team_id, 'existing', true); end if;
  got := public.demo_claim(me);
  if got is not null then return got; end if;
  -- None waiting: build one here, but only one at a time.
  if not pg_try_advisory_xact_lock(7311) then raise exception 'The demo is busy right now. Try again in a minute.'; end if;
  return public.demo_build(me);
end $$;

/* Runs every minute: builds at most one, so it never crowds out people using the site. */
create or replace function public.demo_refill(p_keep int default 12) returns text
 language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if not pg_try_advisory_xact_lock(7311) then return 'busy'; end if;
  -- Too old to hand out: mark it finished and the hourly sweep removes it.
  update leagues set settings = jsonb_set(settings, '{demo,expires}', to_jsonb(now() - interval '1 minute'))
   where settings ? 'demo' and created_by is null and created_at < now() - interval '12 hours' and (settings -> 'demo' ->> 'expires')::timestamptz > now();
  select count(*) into n from leagues where settings ? 'demo' and created_by is null and created_at > now() - interval '12 hours';
  if n >= p_keep then return 'full'; end if;
  perform public.demo_build(null);
  return 'built';
end $$;
revoke all on function public.demo_refill(int) from public, anon, authenticated;
select cron.schedule('demo-refill', '* * * * *', 'select public.demo_refill()');

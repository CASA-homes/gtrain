-- One data stamp per league. Before this, any change to any league's lists or picks bumped a single shared stamp, so every
-- league threw away its cached data and reloaded it, and a demo league being built held a lock on that one row throughout.
-- Players and their stats are shared by all leagues, so those tables still bump the global stamp (data_version).
create table if not exists public.league_version (league_id int primary key, v bigint not null default 1, updated_at timestamptz not null default now());
alter table public.league_version enable row level security;
revoke all on public.league_version from anon, authenticated;

create or replace function public.bump_league_version(p_league int) returns void
 language sql security definer set search_path to 'public' as $$
  insert into league_version as x (league_id) values (p_league)
  on conflict (league_id) do update set v = x.v + 1, updated_at = now();
$$;
revoke all on function public.bump_league_version(int) from public, anon, authenticated;
grant execute on function public.bump_league_version(int) to khq_definer;

-- Statement triggers: one bump per league touched. A bulk build (khq.bulk = 1) skips them and bumps once at the end.
create or replace function public.bump_league_version_trg() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
begin
  if current_setting('khq.bulk', true) = '1' then return null; end if;
  if tg_op = 'INSERT' then
    perform bump_league_version(l) from (select distinct league_id l from new_rows order by 1) q;
  elsif tg_op = 'UPDATE' then
    perform bump_league_version(l) from (select league_id l from new_rows union select league_id from old_rows order by 1) q;
  else
    -- Deleting a whole league removes its rows too: only bump leagues that still exist.
    perform bump_league_version(l) from (select distinct o.league_id l from old_rows o join leagues g on g.id = o.league_id order by 1) q;
  end if;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['teams','squad','seasons','ladder','picks'] loop
    execute format('drop trigger if exists bump_data_version on public.%I', t);
    execute format('create trigger bump_data_version after truncate on public.%I for each statement execute function public.bump_data_version()', t);
    execute format('create trigger bump_league_ins after insert on public.%I referencing new table as new_rows for each statement execute function public.bump_league_version_trg()', t);
    execute format('create trigger bump_league_upd after update on public.%I referencing new table as new_rows old table as old_rows for each statement execute function public.bump_league_version_trg()', t);
    execute format('create trigger bump_league_del after delete on public.%I referencing old table as old_rows for each statement execute function public.bump_league_version_trg()', t);
  end loop;
end $$;

-- Both parts only ever go up, so the sum changes whenever either does.
create or replace function public.data_stamp() returns bigint
 language sql stable security definer set search_path to 'public' as $$
  select case when public.is_member() then
    (select v from data_version where id = 1) + coalesce((select v from league_version where league_id = public.current_league()), 0) end
$$;

create or replace function public.league_version_gone() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
begin delete from league_version where league_id = old.id; return null; end $$;
drop trigger if exists league_version_gone on public.leagues;
create trigger league_version_gone after delete on public.leagues for each row execute function public.league_version_gone();

-- The demo builder bumps its own new league, not everybody.
do $$
declare d text := pg_get_functiondef('public.demo_build(uuid)'::regprocedure); a text := 'update data_version set v = v + 1 where id = 1;';
begin
  if position(a in d) = 0 then raise exception 'demo_build has changed'; end if;
  execute replace(d, a, 'perform public.bump_league_version(lid);');
end $$;

-- Holographic cards: each AFL club's top fantasy scorer in the last completed round goes holo for the next round.
-- A round is complete once all 18 clubs have played it, or the next round has started (bye rounds).
-- p_round forces a round (a preview between seasons).
create or replace function public.holo_week(p_season int, p_round int default null)
returns table (season int, round int, player_id int, full_name text, afl_club text, score numeric)
language sql stable security definer set search_path = public as $$
  with logs as (
    select (g->>0)::int rnd, (g->>1)::numeric sc, p.id pid, p.full_name, p.afl_club
    from player_seasons ps join players p on p.id = ps.player_id, jsonb_array_elements(ps.games_log) g
    where ps.season = p_season and g->>1 is not null and coalesce((g->>2)::numeric, 100) >= 50
      and coalesce(p.list_status, '') not in ('Delisted', 'Retired')),
  rounds as (select rnd, count(distinct afl_club) clubs from logs group by rnd),
  done as (
    select coalesce(p_round, (select max(r.rnd) from rounds r where r.clubs >= 18 or exists (select 1 from rounds n where n.rnd > r.rnd))) rnd),
  ranked as (select l.*, rank() over (partition by l.afl_club order by l.sc desc) rk from logs l join done d on d.rnd = l.rnd)
  select p_season, rnd, pid, full_name, afl_club, sc from ranked where rk = 1;
$$;
grant execute on function public.holo_week(int, int) to authenticated;

-- Per-coach add-ons (Crystal Ball). Free in 2027: a coach turns it on for themselves; price comes later.
create table if not exists public.coach_addons (
  user_id uuid not null references auth.users(id) on delete cascade,
  addon text not null check (addon in ('crystal_ball')),
  started_at timestamptz not null default now(),
  paid_until timestamptz,
  source text not null default 'free_2027',
  primary key (user_id, addon)
);
alter table public.coach_addons enable row level security;
drop policy if exists coach_addons_own on public.coach_addons;
create policy coach_addons_own on public.coach_addons for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.addon_on(p_addon text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_addon not in ('crystal_ball') then raise exception 'Unknown add-on'; end if;
  insert into coach_addons (user_id, addon) values (auth.uid(), p_addon) on conflict do nothing;
end $$;
grant execute on function public.addon_on(text) to authenticated;

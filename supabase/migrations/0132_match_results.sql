-- Final scores of each league match, written when the commish locks a round. The draw itself is worked out in code
-- (lib/season.ts) from the clubs and leagues.settings.rules.season, so only results need storing.
create table if not exists public.match_results (
  league_id int not null default public.current_league() references public.leagues(id) on delete cascade,
  season int not null, round int not null,
  home_team int not null, away_team int not null,
  home_score int not null, away_score int not null,
  stage text not null default 'home_away' check (stage in ('home_away','elimination','quarter','semi','grand_final')),
  updated_at timestamptz not null default now(),
  primary key (league_id, season, round, home_team)
);
alter table public.match_results enable row level security;
revoke all on public.match_results from anon;
create policy "league scope" on public.match_results as restrictive for all using (league_id = (select current_league())) with check (league_id = (select current_league()));
create policy "match_results: members read" on public.match_results for select using ((select is_member()));
create policy "match_results: commish writes" on public.match_results for all using ((select is_commish())) with check ((select is_commish()));
create policy "definer access" on public.match_results for all to khq_definer using (true) with check (true);
grant select, insert, update, delete on public.match_results to authenticated, khq_definer;

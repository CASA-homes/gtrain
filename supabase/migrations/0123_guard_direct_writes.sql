-- Applied to the live database 17 Dec 2026.
-- Coaches write to some league tables straight from the site, and the row policies only checked whose row it was, not
-- what changed. This guard limits a coach's direct writes to what the site does. The commissioner and the database's own
-- functions (which run as their owner, not as the signed-in user) are unaffected.
create or replace function public.guard_direct_write() returns trigger language plpgsql set search_path = public as $$
declare
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  me int; ph text; pk int; held int;
begin
  if current_user not in ('authenticated', 'anon') then return coalesce(new, old); end if;

  -- Trade desks: agreement only ever comes from both clubs accepting, so this applies to the commissioner too.
  if tg_table_name = 'desks' then
    if tg_op = 'INSERT' then
      if n ->> 'status' <> 'open' or n ->> 'decided_at' is not null then raise exception 'A new trade starts open'; end if;
    elsif n - 'status' is distinct from o - 'status'
       or (n ->> 'status' is distinct from o ->> 'status' and not (n ->> 'status' = 'closed' and o ->> 'status' in ('open', 'agreed'))) then
      raise exception 'You can only close a trade here';
    end if;
    return new;
  elsif tg_table_name = 'desk_teams' then
    if n - '{accepted,accepted_at}'::text[] is distinct from o - '{accepted,accepted_at}'::text[] then raise exception 'You can only accept or un-accept here'; end if;
    return new;
  end if;

  if public.is_commish() then return coalesce(new, old); end if;
  me := public.my_team_id();

  if tg_table_name = 'squad' then
    if n - '{lineup,lineup_pos,is_keeper,is_rookie_keeper,updated_at}'::text[] is distinct from o - '{lineup,lineup_pos,is_keeper,is_rookie_keeper,updated_at}'::text[] then
      raise exception 'You can only change lineups and keepers here';
    end if;

  elsif tg_table_name = 'trades' then
    if n ->> 'status' <> 'proposed' or n ->> 'decided_by' is not null or n ->> 'decided_at' is not null then raise exception 'Only the commissioner can approve a trade'; end if;

  elsif tg_table_name = 'msd_drops' then
    select phase into ph from msd_state where season = coalesce((n ->> 'season')::int, (o ->> 'season')::int);
    if ph is distinct from 'drops' then raise exception 'Drops are closed'; end if;
    if tg_op = 'INSERT' then
      if not exists (select 1 from squad where player_id = (n ->> 'player_id')::int and team_id = me) then raise exception 'You can only drop your own players'; end if;
      select count(*) into held from msd_drops where season = (n ->> 'season')::int and team_id = me;
      if held >= 3 then raise exception 'That’s 3 drops already'; end if;
    end if;

  elsif tg_table_name = 'msd_selections' then
    select phase into ph from msd_state where season = (n ->> 'season')::int;
    if ph is distinct from 'drafting' then raise exception 'The draft isn’t live'; end if;
    select p.id into pk from picks p
     where p.year = (n ->> 'season')::int and p.kind = 'msd' and p.overall is not null
       and not exists (select 1 from msd_selections s where s.season = p.year and s.pick_id = p.id)
     order by p.overall limit 1;
    if pk is distinct from (n ->> 'pick_id')::int or not exists (select 1 from picks where id = pk and owner_team_id = me) then raise exception 'You’re not on the clock'; end if;
    if (n ->> 'applied')::boolean then raise exception 'Only the commissioner can finish the draft'; end if;
    if exists (select 1 from msd_selections where season = (n ->> 'season')::int and player_id = (n ->> 'player_id')::int) then raise exception 'He’s already gone'; end if;
    if exists (select 1 from squad s where s.player_id = (n ->> 'player_id')::int
                 and (s.team_id = me or not exists (select 1 from msd_drops d where d.season = (n ->> 'season')::int and d.player_id = s.player_id))) then
      raise exception 'Only free agents and this draft’s drops can be picked';
    end if;
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists a_guard_direct_write on public.desks;
create trigger a_guard_direct_write before insert or update on public.desks for each row execute function public.guard_direct_write();
drop trigger if exists a_guard_direct_write on public.desk_teams;
create trigger a_guard_direct_write before update on public.desk_teams for each row execute function public.guard_direct_write();
drop trigger if exists a_guard_direct_write on public.squad;
create trigger a_guard_direct_write before update on public.squad for each row execute function public.guard_direct_write();
drop trigger if exists a_guard_direct_write on public.trades;
create trigger a_guard_direct_write before insert on public.trades for each row execute function public.guard_direct_write();
drop trigger if exists a_guard_direct_write on public.msd_drops;
create trigger a_guard_direct_write before insert or delete on public.msd_drops for each row execute function public.guard_direct_write();
drop trigger if exists a_guard_direct_write on public.msd_selections;
create trigger a_guard_direct_write before insert on public.msd_selections for each row execute function public.guard_direct_write();

-- The site never edits a mini game after making it (the database's own functions do), so coaches don't need to either.
drop policy if exists "mini_games: owner or commish changes" on public.mini_games;

-- The commissioner creates and orders mid-season draft picks and hands over picks won in comps from the site, but nothing
-- let him write to picks.
drop policy if exists "picks: commish adds" on public.picks;
create policy "picks: commish adds" on public.picks for insert to authenticated with check ((select public.is_commish()));
drop policy if exists "picks: commish changes" on public.picks;
create policy "picks: commish changes" on public.picks for update to authenticated using ((select public.is_commish())) with check ((select public.is_commish()));
-- Same again for marking mid-season selections as applied when the commissioner finishes the draft.
drop policy if exists "msd_selections: commish marks applied" on public.msd_selections;
create policy "msd_selections: commish marks applied" on public.msd_selections for update to authenticated using ((select public.is_commish())) with check ((select public.is_commish()));

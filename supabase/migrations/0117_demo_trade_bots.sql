-- APPLIED via MCP as demo_trade_desk_bots. desk_propose was also reordered (acceptances cleared before the proposal is logged) so a bot's instant acceptance sticks.
-- 5% more market value than they give (players at market value, picks at draft-scale price, 25 KT = $1k), otherwise
-- they comment with what's missing and leave the desk open.
create or replace function public.demo_desk_bot_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
declare lid int; bots int[]; b int; recv numeric; give numeric;
begin
  if new.kind not in ('proposed', 'countered') then return null; end if;
  select d.league_id into lid from desks d where d.id = new.desk_id;
  select array(select jsonb_array_elements_text(settings -> 'demo' -> 'bots')::int) into bots from leagues where id = lid and settings ? 'demo';
  if bots is null or cardinality(bots) = 0 or new.team_id = any (bots) then return null; end if;
  for b in select team_id from desk_teams where desk_id = new.desk_id and team_id = any (bots) and not accepted loop
    select coalesce(sum(v) filter (where to_team_id = b), 0), coalesce(sum(v) filter (where from_team_id = b), 0) into recv, give
      from (select i.to_team_id, i.from_team_id,
                   case when i.player_id is not null then coalesce((select rate_k from kc_rate_cache r where r.league_id = lid and r.player_id = i.player_id), 10)
                        when i.pick_id is not null then (select kc_pick_price(p.round, p.overall, lid) from picks p where p.id = i.pick_id)
                        else coalesce(i.kt, 0) / 25.0 end v
              from desk_items i where i.desk_id = new.desk_id) x;
    if recv > 0 and recv >= give * 1.05 then
      update desk_teams set accepted = true, accepted_at = now() where desk_id = new.desk_id and team_id = b;
      insert into desk_events (desk_id, team_id, kind, note, league_id) values (new.desk_id, b, 'accepted', 'Deal. Commish, push it through.', lid);
    else
      insert into desk_comments (desk_id, team_id, body, league_id)
      values (new.desk_id, b, 'Not enough for us. Add about $' || greatest(2, ceil(give * 1.05 - recv))::int || 'k of value (a player, a pick, or ' ||
              greatest(50, ceil((give * 1.05 - recv) * 25 / 10) * 10)::int || ' KT) and we''ll do it.', lid);
    end if;
  end loop;
  return null;
end $fn$;
create trigger demo_desk_bot after insert on public.desk_events for each row execute function public.demo_desk_bot_trg();
revoke all on function public.demo_desk_bot_trg() from public, anon, authenticated;

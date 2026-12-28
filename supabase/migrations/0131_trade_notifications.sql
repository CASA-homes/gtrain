-- Trades tell people. Every offer, counter, answer and message on a trade queues a push for the other clubs on it, a deal
-- both clubs accept goes to the commish, and the clubs hear when it's approved or vetoed. Demo leagues are skipped.
create or replace function public.trade_notify_trg() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
declare d desks; who text; t int; ttl text; msg text; gets text; gives text; link text;
begin
  if tg_table_name = 'desks' then d := new; else select * into d from desks where id = new.desk_id; end if;
  if d.id is null or exists (select 1 from leagues where id = d.league_id and settings ? 'demo') then return null; end if;
  link := '/go?l=' || d.league_id || '&to=/market/desk/' || d.id;

  if tg_table_name = 'desks' then
    if new.status = 'agreed' then
      perform notify_commish(d.league_id, 'A trade needs your approval', 'Both clubs have accepted. Approve it or veto it.', link, 'desk-' || d.id);
    else
      for t in select team_id from desk_teams where desk_id = d.id loop
        perform notify_team(t, d.league_id, case when new.status = 'done' then 'Your trade went through' else 'Your trade was vetoed' end,
          case when new.status = 'done' then 'The commish approved it. Your list is updated.' else 'The commish knocked it back.' end, link, 'desk-' || d.id);
      end loop;
    end if;
    return null;
  end if;

  select name into who from teams where id = new.team_id;
  who := coalesce(who, 'A club');
  for t in select team_id from desk_teams where desk_id = d.id and team_id is distinct from new.team_id loop
    if tg_table_name = 'desk_comments' then
      ttl := who || ' sent you a message'; msg := left(new.body, 140);
    elsif new.kind in ('proposed', 'countered') then
      ttl := who || case when new.kind = 'countered' then ' countered your trade' else ' offered you a trade' end;
      select string_agg(x.label, ', ') filter (where x.dst = t), string_agg(x.label, ', ') filter (where x.src = t) into gets, gives
        from (select (i ->> 'to')::int dst, (i ->> 'from')::int src,
                     coalesce((select p.name from players p where p.id = (i ->> 'player')::int),
                              (select k.year || ' round ' || k.round || ' pick' from picks k where k.id = (i ->> 'pick')::int),
                              (i ->> 'kt') || ' KT') label
                from jsonb_array_elements(coalesce(new.items, '[]'::jsonb)) i) x;
      msg := left('You get ' || coalesce(gets, 'nothing') || '. You give ' || coalesce(gives, 'nothing') || '.', 200);
    elsif new.kind = 'accepted' then ttl := who || ' accepted your trade'; msg := 'Once every club accepts, it goes to the commish.';
    elsif new.kind = 'withdrawn' then ttl := who || ' withdrew their offer'; msg := 'That trade is off the table.';
    else ttl := who || ' declined your trade'; msg := coalesce(new.note, 'That trade is off the table.'); end if;
    perform notify_team(t, d.league_id, ttl, msg, link, 'desk-' || d.id);
  end loop;
  return null;
end $$;
revoke all on function public.trade_notify_trg() from public, anon, authenticated;

create trigger trade_notify_event after insert on public.desk_events for each row execute function public.trade_notify_trg();
create trigger trade_notify_comment after insert on public.desk_comments for each row execute function public.trade_notify_trg();
create trigger trade_notify_status after update of status on public.desks for each row
  when (new.status is distinct from old.status and new.status in ('agreed', 'done', 'vetoed')) execute function public.trade_notify_trg();

-- Applied via MCP as fix_kc_rate_cache_pick_player_key and fix_draft_room_post_squad_conflict.
-- Found by the scripted live-draft test (Big Test League, run in a rolled-back transaction).

-- 1. Draft room player keys look like 'p:123' or 'dr:name'. The market-value trigger read the key as an integer in its
--    DECLARE section (outside its exception handler), so every live pick failed.
create or replace function public.kc_rate_cache_pick()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare pid int;
begin
  pid := case
    when new.player_key ~ '^p:[0-9]+$' then substring(new.player_key from 3)::int
    when new.player_key ~ '^[0-9]+$' then new.player_key::int
    when (new.player ->> 'id') ~ '^[0-9]+$' then (new.player ->> 'id')::int
  end;
  if pid is not null and exists (select 1 from kc_contracts c where c.player_id = pid and c.league_id = new.league_id and c.how in ('draft', 'rookie')) then
    perform public.kc_refresh_rates(new.league_id, pid);
  end if;
  return null;
exception when others then
  return null;  -- a market-value refresh must never block a draft pick
end $function$;

-- 2. squad's key is (league_id, player_id); posting the draft still said on conflict (player_id).
do $$
declare src text;
begin
  src := pg_get_functiondef('public.draft_room_post(integer,jsonb,text,text)'::regprocedure);
  src := replace(src, 'on conflict (player_id)', 'on conflict (league_id, player_id)');
  execute src;
end $$;
alter function public.draft_room_post(integer,jsonb,text,text) owner to khq_definer;

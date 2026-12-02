-- The pre-season window closes on the contract deadline (kc_settings.setup_until) when one is set, whatever close
-- date is saved in the league's rules.
do $$ declare d text; begin
  d := pg_get_functiondef('public.kc_schedule_tick()'::regprocedure);
  d := replace(d, 'select k.league_id, k.window_open, k.window_kind, k.window_opened_at, k.window_closes_at,',
                  'select k.league_id, k.window_open, k.window_kind, k.window_opened_at, k.window_closes_at, k.setup_until,');
  d := replace(d, $q$       and today between (r.d ->> 'preseason_open')::date and (r.d ->> 'preseason_close')::date then
      kind := 'preseason'; opens := (r.d ->> 'preseason_open')::date; closes := (r.d ->> 'preseason_close')::date;$q$,
                  $q$       and today >= (r.d ->> 'preseason_open')::date
       and (case when r.setup_until is not null then now() < r.setup_until else today <= (r.d ->> 'preseason_close')::date end) then
      kind := 'preseason'; opens := (r.d ->> 'preseason_open')::date;
      closes := case when r.setup_until is not null then (r.setup_until at time zone 'Australia/Perth')::date - 1 else (r.d ->> 'preseason_close')::date end;$q$);
  -- Window closes exactly at the deadline when there is one.
  d := replace(d, $q$      if not (r.window_open and r.window_kind = kind and r.window_closes_at = ((closes + 1)::timestamp at time zone 'Australia/Perth')) then$q$,
                  $q$      if not (r.window_open and r.window_kind = kind and r.window_closes_at = (case when kind = 'preseason' and r.setup_until is not null then r.setup_until else (closes + 1)::timestamp at time zone 'Australia/Perth' end)) then$q$);
  d := replace(d, $q$               window_closes_at = (closes + 1)::timestamp at time zone 'Australia/Perth', updated_at = now()$q$,
                  $q$               window_closes_at = case when kind = 'preseason' and r.setup_until is not null then r.setup_until else (closes + 1)::timestamp at time zone 'Australia/Perth' end, updated_at = now()$q$);
  execute d;
end $$;

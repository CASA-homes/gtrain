-- The rookie slot locks with the contract deadline (kc_settings.setup_until), not a separate drop day.
do $$ declare d text; begin
  d := pg_get_functiondef('public.kc_set_rookie_slot(integer,integer,boolean)'::regprocedure);
  d := replace(d, 'if k.rookie_lock_at is not null and now() >= k.rookie_lock_at and not public.is_commish() then
    raise exception ''Rookie slots locked on player drop day (%)'', to_char(k.rookie_lock_at at time zone ''Australia/Perth'', ''DD Mon'');',
  'if coalesce(k.setup_until, k.rookie_lock_at) is not null and now() >= coalesce(k.setup_until, k.rookie_lock_at) and not public.is_commish() then
    raise exception ''Rookie slots locked at the contract deadline (%)'', to_char(coalesce(k.setup_until, k.rookie_lock_at) at time zone ''Australia/Perth'', ''DD Mon'');');
  execute d;
end $$;

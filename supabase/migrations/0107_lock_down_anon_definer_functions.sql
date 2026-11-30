-- Applied via MCP as lock_down_anon_definer_functions.
-- Signed-out visitors (anon) may only call the SECURITY DEFINER functions the public pages and RLS policies need.
-- Everyone who had access before keeps it: authenticated, service_role and khq_definer get explicit grants first.
do $$
declare r record; keep text[] := array['email_is_allowed','join_lookup','current_league','is_commish','is_member','my_team_id','data_stamp','league_name'];
begin
  for r in
    select p.oid, p.oid::regprocedure::text sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef
       and has_function_privilege('anon', p.oid, 'EXECUTE') and not (p.proname = any(keep))
  loop
    if has_function_privilege('authenticated', r.oid, 'EXECUTE') then execute format('grant execute on function %s to authenticated', r.sig); end if;
    execute format('grant execute on function %s to service_role', r.sig);
    if exists (select 1 from pg_roles where rolname = 'khq_definer') and has_function_privilege('khq_definer', r.oid, 'EXECUTE') then
      execute format('grant execute on function %s to khq_definer', r.sig);
    end if;
    execute format('revoke execute on function %s from public, anon', r.sig);
  end loop;
end $$;
alter default privileges in schema public revoke execute on functions from anon;

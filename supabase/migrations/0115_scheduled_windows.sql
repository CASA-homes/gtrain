-- Applied via MCP as scheduled_windows_and_deadline.
-- kc_schedule_tick(): every 5 minutes (cron 'kc-schedule'), per league with saved rules.dates:
--   runs kc_deadline_sweep; opens the preseason window between preseason_open and preseason_close,
--   and the mid-season window between mid_open and mid_close only when rules.mid_window = true
--   (opening mid-season also closes draft reviews). window_closes_at = close day + 1 at Perth midnight.
--   Scheduled windows close once past, so clause / FA moves switch from immediate to season's end.
-- Leagues without saved dates are skipped (windows stay manual). Mid-season free agency stays a commish action.
-- Body lives in the database (postgres-owned, explicit league filters, revoked from public/anon/authenticated).
select cron.schedule('kc-schedule', '*/5 * * * *', 'select public.kc_schedule_tick()');

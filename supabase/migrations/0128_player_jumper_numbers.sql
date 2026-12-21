alter table public.players add column if not exists jumper smallint check (jumper between 0 and 99);

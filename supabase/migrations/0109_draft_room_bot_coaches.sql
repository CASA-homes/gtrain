-- Applied via MCP as draft_room_bot_coaches. Bot coaches for rehearsal leagues (draft_room.bots, on for league 8 only):
-- clubs with no coach pick the best available 2026 average ~3 seconds after coming on the clock (max two ruckmen).
-- Adds draft_room.bots, how='bot', draft_room_bot_teams(), draft_room_bot_choice(); draft_room_tick checks bots first;
-- draft_room_record feed wording; draft_room_state returns bot_teams. See the MCP migration for the full bodies.
alter table draft_room add column if not exists bots boolean not null default false;
update draft_room set bots = true where league_id = 8;

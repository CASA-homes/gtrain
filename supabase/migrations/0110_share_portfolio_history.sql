-- Applied via MCP as share_portfolio_history. Portfolio profit over time:
-- kc_share_prices (daily price snapshot of every held player, cron 'kc-share-prices' at 23:55 Perth),
-- kc_share_history(team) -> per day: value of shares held, cost of what's held (with buy fees), profit banked from sales.
-- Days before the first snapshot are priced from share trade prices. See the MCP migration for the full bodies.
create table if not exists kc_share_prices (league_id int not null, player_id int not null, day date not null, price int not null, primary key (league_id, player_id, day));

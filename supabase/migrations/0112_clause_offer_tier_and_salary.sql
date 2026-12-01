-- Applied via MCP as clause_offer_tier_and_salary. When paying a release clause the buyer chooses the new contract's
-- clause (standard / high / none, usual salary premiums) and can offer up to 50% above the minimum salary.
-- kc_claims gains offer_base_k and offer_tier; new kc_buy_offer(cid, years, base, tier); kc_buy(cid, years) calls it
-- with the minimum and a standard clause; kc_complete_claim gives him the chosen base, salary and clause.
alter table kc_claims add column if not exists offer_base_k int, add column if not exists offer_tier text;

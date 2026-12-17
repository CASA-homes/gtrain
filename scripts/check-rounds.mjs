// Runs before every build: do the finals names in lib/afl-seasons.json fit the games in lib/player-games.json?
// Fails if a finals week has more clubs than it should (e.g. four clubs in a "grand final"), or a round isn't in the
// season's format. Fewer clubs is fine: the round may still be under way.
import { readFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../lib/${f}`, import.meta.url), 'utf8'));
const { playerGamesSeason: year, seasons } = read(process.argv[2] ?? 'afl-seasons.json');
const { players } = read('player-games.json');
const s = seasons[year];
const errors = [];
if (!s) errors.push(`${year} isn't set up`);
else {
  const clubs = new Map();
  for (const p of Object.values(players)) for (const [r, opp] of p.g) if (r != null && opp) clubs.set(r, (clubs.get(r) ?? new Set()).add(opp));
  for (const [r, set] of [...clubs].sort((a, b) => a[0] - b[0])) {
    const final = s.finals[r - s.lastHomeAndAway - 1];
    if (r < s.firstRound || (r > s.lastHomeAndAway && !final)) errors.push(`round ${r} isn't in the ${year} format`);
    else if (final && set.size > final.clubs) errors.push(`round ${r} is labelled ${final.label} (${final.clubs} clubs) but ${set.size} clubs played: ${[...set].sort().join(', ')}`);
  }
}
if (errors.length) {
  console.error(`AFL round check failed. Fix lib/afl-seasons.json:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`AFL round check: ${year} finals labels match the games.`);

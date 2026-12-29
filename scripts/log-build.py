"""Match by match stats for every player from 2024 on (Matches tab on the profile): writes lib/player-log.json.
Reads the DFS player summaries in the cache dir (see dfs-pull.py / fa-pull.py). Stops if any score doesn't equal the sum of its parts.
Usage: python3 scripts/log-build.py <cache_dir>"""
import glob, json, os, sys
YEARS = ('2024', '2025', '2026', '2027')
K = ['kicks', 'handballs', 'marks', 'tackles', 'hitouts', 'freesFor', 'freesAgainst', 'goals', 'behinds']
W = [3, 2, 3, 4, 1, 1, -3, 6, 1]
def n(x):
    try: return round(float(x))
    except (TypeError, ValueError): return 0
out, bad = {}, []
for f in sorted(glob.glob(os.path.join(sys.argv[1], 'CD_I*.json'))):
    rows = [[int(g['year']), n(g['round']), g.get('opponentAbbr'), g.get('venueAbbr'), n(g['FP']), n(g.get('timeOnGroundPercentage'))] + [n(g.get(k)) for k in K] + [n(g.get(f'dt_{q}')) for q in (1, 2, 3, 4)]
            for g in json.load(open(f)).get('combinedGames') or [] if g.get('league') == 'AFL' and g.get('year') in YEARS and g.get('FP') not in (None, '')]
    bad += [(os.path.basename(f), r) for r in rows if sum(a * b for a, b in zip(r[6:15], W)) != r[4]]
    if rows: out[os.path.basename(f)[:-5]] = rows
if bad: sys.exit(f'{len(bad)} games do not add up: {bad[:5]}')
json.dump({'cols': ['year', 'round', 'opp', 'venue', 'fp', 'tog', 'k', 'h', 'm', 't', 'ho', 'ff', 'fa', 'g', 'b', 'q1', 'q2', 'q3', 'q4'], 'players': out}, open('lib/player-log.json', 'w'), separators=(',', ':'))
print(len(out), 'players')

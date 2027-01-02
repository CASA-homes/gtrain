"""Clubs played for, kick accuracy and confirmed left footers (Career and Attributes tabs): writes lib/player-extra.json.
Usage: python3 scripts/extra-build.py <games.json> <kicks.json> <left-footers.txt> <out.json>
 games.json  {CD_I…: [name, [[year, round, club, points], …]]} from the DFS player summaries' combinedGames (AFL only)
 kicks.json  {CD_I…: [kick efficiency %, kicks this season]} from the AFL stats centre"""
import json, sys
g, ke = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
left = {l.strip() for l in open(sys.argv[3]) if l.strip() and l[0] != '#'}
out, used = {}, set()
for i in sorted(set(g) | set(ke)):
    name, rows = g.get(i) or [None, []]
    spells = []
    for y, r, club, fp in sorted(rows, key=lambda x: (x[0], x[1])):
        if not spells or spells[-1][0] != club: spells.append([club, []])
        spells[-1][1].append((y, fp))
    c = []
    for club, xs in spells:
        by = {}
        for y, fp in xs: by.setdefault(y, []).append(fp)
        best = max(by, key=lambda y: (len(by[y]) >= 5, sum(by[y]) / len(by[y])))
        c.append([club, xs[0][0], xs[-1][0], len(xs), round(sum(f for _, f in xs) / len(xs), 1), best, round(sum(by[best]) / len(by[best]), 1)])
    e = {}
    if c: e['c'] = c
    if i in ke and ke[i][1] >= 30: e['ke'] = ke[i][0]
    if name in left: e['f'] = 'L'; used.add(name)
    if e: out[i] = e
json.dump({'players': out}, open(sys.argv[4], 'w'), separators=(',', ':'))
print(len(out), 'players;', 'not matched:', sorted(left - used), 'clubs:', sorted({s[0] for e in out.values() for s in e.get('c', [])}))

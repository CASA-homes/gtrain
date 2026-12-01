// Short stories on G-Train-rostered players with big recent news. Newest first.
// Updated by a daily scheduled news run: new stories go on top with a `date` (YYYY-MM-DD), the list is capped at 18.
// `player` matches players.name; the photo and G-Train owner are looked up from it.
export interface PlayerStory { player: string; tag: 'Trade' | 'Off-field' | 'Injury' | 'Retired' | 'Role'; title: string; body: string; date?: string }

export const PLAYER_NEWS: PlayerStory[] = [
  {
    player: 'Z. Butters', tag: 'Injury', date: '2026-12-01', title: 'Butters back under the knife',
    body: 'The Bulldogs’ mega-recruit had more surgery on his ankle last week after ongoing complications from the syndesmosis injury that ended his 2026 at Port in round 18. The club will build up his running after Christmas before he gets into a block of football training. Ram Dawgs’ 104-average keeper is losing a big chunk of his first summer at Whitten Oval, so round 1 isn’t a lock yet.',
  },
  {
    player: 'H. Reid', tag: 'Injury', date: '2026-12-01', title: 'Reid working through shoulder contact',
    body: 'West Coast say Reid is working through contact progressions on his shoulder and will be back at full training after Christmas. Nothing too alarming for Ram Dawgs, who kept him after a 78 average across all 23 games in 2026.',
  },
  {
    player: 'L. Baker', tag: 'Injury', date: '2026-12-01', title: 'Baker slowed by low-grade hamstring',
    body: 'The Eagles co-captain has a low-grade hamstring strain and will be on a modified program until Christmas, with the club playing it safe and targeting full training in the new year. Released by A Brayshaw Thing after a 59 average, he’s only a late draft punt.',
  },
  {
    player: 'S. Marshall', tag: 'Trade', date: '2026-12-01', title: 'Marshall chasing more footy at St Kilda',
    body: 'The ex-Lion says he left Brisbane for St Kilda to get more opportunity after just two games in 2026, and he finished fifth in the Saints’ time trial. He reckons he can play wing, half-back or half-forward. Fo’ Sheezel my Neezel kept him as a stash, and a regular spot would finally make him playable.',
  },
  {
    player: 'K. Coleman', tag: 'Role', date: '2026-11-29', title: 'Coleman takes Long’s No.13 at Essendon',
    body: 'The ex-Lion has Michael Long’s No.13 at the Bombers after being traded in on a four-year deal, and has been training since the early group returned this month. Essendon are keeping a close eye on a body that’s had an ACL, scopes, a hamstring and a concussion over three years. Bodega Boys kept him on a 66 average, so they need a clean run at half-back.',
  },
  {
    player: 'S. Cumming', tag: 'Role', date: '2026-11-27', title: 'Cumming handed Cotchin’s No.9',
    body: 'Richmond have pulled Trent Cotchin’s No.9 back out of the cupboard for Sam Cumming, who swaps from No.22 after a 14-game debut year interrupted by shoulder trouble. Cotchin gave it his blessing. A jumper doesn’t score points, but it shows where the Tigers rate him, and Ram Dawgs will hope a clean summer lifts that 59 average.',
  },
  {
    player: 'S. Draper', tag: 'Injury', date: '2026-11-26', title: 'Sid Draper’s pre-season delayed by surgery',
    body: 'Adelaide’s young on-baller has had surgery to decompress the arteries behind his knees after soreness while running, and won’t be back running until the end of January. It’s another interrupted summer for the 2024 pick four, who didn’t play a senior game in 2026. Pato’s Fantasy Team shouldn’t bank on much from him early in 2027.',
  },
  {
    player: 'L. Duggan', tag: 'Injury', date: '2026-11-25', title: 'Duggan sidelined after knee scope',
    body: 'West Coast’s co-captain had an arthroscope on his knee over the off-season and will spend some time on the sidelines, with the Eagles still working through his timeline. Released by Bito’s Boys after averaging 75 in 2026, he’s a draft option to treat with caution until there’s a return date.',
  },
  {
    player: 'C. Nash', tag: 'Injury', date: '2026-11-25', title: 'Nash nearly cleared after neck surgery',
    body: 'Nash is back training with the Hawks and doing everything bar full contact after the neck surgery that ended his 2026 in August. He’s on track to be cleared for full training before Christmas. A Brayshaw Thing let him go, so a clean summer makes him a handy late midfield pick.',
  },
  {
    player: 'J. Waterman', tag: 'Injury', date: '2026-11-25', title: 'Waterman eased in on load management',
    body: 'The Eagles have Waterman on a managed load as he works back into the program, with full training hoped for later this week. Nothing alarming yet for a forward who played all 23 games in 2026 at a 72 average.',
  },
  {
    player: 'N. Wanganeen-Milera', tag: 'Injury', date: '2026-11-24', title: 'Nasiah back in full training early',
    body: 'Wanganeen-Milera is already doing full pre-season work at St Kilda after the hamstring strain that finished his 2026 in round 22. A clean summer is exactly what Pato’s Fantasy Team want from a keeper who averaged 105 last year.',
  },
  {
    player: 'J. Sinclair', tag: 'Injury', date: '2026-11-24', title: 'Sinclair over his calf tear',
    body: 'Sinclair has rejoined full training this week after a torn calf cost him the last eight games of 2026. He was still averaging 99 before it went, so Such Is Fyfe’s keeper looks set for a normal run at round 1.',
  },
  {
    player: 'T. De Koning', tag: 'Injury', date: '2026-11-24', title: 'De Koning modified after shoulder surgery',
    body: 'The Saints have De Koning on a modified program while he rehabs off-season shoulder surgery, with the club expecting him to be training properly after Christmas. His average slid from 85 to 64 in 2026, so NSW-ACT Academy will want a full January out of him.',
  },
  {
    player: 'D. Wilson', tag: 'Role', date: '2026-11-24', title: 'Wilson wins fourth straight Saints time trial',
    body: 'Wilson took out St Kilda’s time trial at Moorabbin again on Tuesday, making it four from four since he was drafted. Fresh off an 83 average in 2026, his tank is in great shape heading into a big summer for the Bodega Boys keeper.',
  },
  {
    player: 'C. Warner', tag: 'Trade', date: '2026-11-21', title: 'Eagles bank extra first for Warner tilt',
    body: 'West Coast swapped pick 23 for North’s 2027 first-rounder, giving them two firsts next year, and it’s being read as ammo for a bid on Warner, who is a restricted free agent at the end of 2027. The Eagles wouldn’t talk specifics and no offer has been reported, with Tasmania also keen. Nothing changes for 2027 scoring, but keepers holding him should watch where he lands for 2028.',
  },
  {
    player: 'S. Robey', tag: 'Injury', date: '2026-11-19', title: 'Robey to rejoin main group after Christmas',
    body: 'Mark McVeigh says Robey’s knee surgery for the partial medial ligament tear he copped in round 20 went really well, and he should be running in the next few weeks. The plan is to integrate him with the main group after Christmas. A bit of pre-season lost, but Bito’s Boys’ young keeper looks on track for an early-season start.',
  },
  {
    player: 'S. Darcy', tag: 'Injury', date: '2026-11-19', title: 'Darcy rehabbing in the US',
    body: 'Darcy has headed to the United States to keep working on the ACL he ruptured in round 6. Bontempelli says he looks really good and the Dogs are optimistic about an early-season return, though no date has been set. Only six games in 2026, so NSW-ACT Academy will be watching his summer closely before banking on round 1 tons.',
  },
  {
    player: 'S. Pendlebury', tag: 'Role', date: '2026-11-18', title: 'Pendlebury expects midfield minutes at Gold Coast',
    body: 'Pendlebury says Collingwood wanted him to stay in 2027 and move into coaching, but he picked the Suns’ deal of two playing years then two coaching under Damien Hardwick. Roles haven’t been locked in yet, though he expects to spend most of his time in the middle. Not kept by his G-Train side, so he’s a cheap draft punt if that midfield time is real.',
  },
];

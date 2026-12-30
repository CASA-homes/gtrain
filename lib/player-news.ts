// Short stories on G-Train-rostered players with big recent news. Newest first.
// Updated by a daily scheduled news run: new stories go on top with a `date` (YYYY-MM-DD), the list is capped at 18.
// `player` matches players.name; the photo and G-Train owner are looked up from it.
export interface PlayerStory { player: string; tag: 'Trade' | 'Off-field' | 'Injury' | 'Retired' | 'Role'; title: string; body: string; date?: string }

export const PLAYER_NEWS: PlayerStory[] = [
  {
    player: 'J. Impey', tag: 'Off-field', date: '2026-12-30', title: 'Vale Jarman Impey',
    body: 'The Hawthorn defender died after a boating accident on the Murray River near Moama on Monday evening, aged 31, with his body recovered on Tuesday. He played 244 games for Port Adelaide and Hawthorn and was an All-Australian, and tributes have poured in from both clubs and across the AFL. Serong So’Right had kept him off an 86 average, but footy is a long way second this week.',
  },
  {
    player: 'N. Wanganeen-Milera', tag: 'Role', date: '2026-12-25', title: 'Crows join the Nas chase',
    body: 'Adelaide are now reported to see the South Aussie as a possible priority target ahead of 2027, pitching their new $100 million Thebarton headquarters as a lure, though there’s no formal approach on record. That adds to Tasmania’s reported mega-offer and interest from Geelong and Port. Pato’s Fantasy Team kept him off a 105.4 average, and none of it changes his 2027 at St Kilda.',
  },
  {
    player: "N. O'Driscoll", tag: 'Trade', date: '2026-12-24', title: 'O’Driscoll explains quick Tigers switch',
    body: 'The ex-Docker says Richmond only came in late and the move was sorted within three days, after Fremantle let him explore options despite a three-year offer on the table. He wanted a fresh start in Melbourne and a clearer role, having felt in and out of the Freo side. Ram Dawgs let him go after a 64.1 average, so he’s a late flier if the Tigers give him real midfield minutes.',
  },
  {
    player: 'S. Pendlebury', tag: 'Role', date: '2026-12-24', title: 'Pendles tutoring the young Suns',
    body: 'John Noble says Pendlebury has been coaching Gold Coast’s kids on positioning at training, with the 38-year-old expected to float between half-back, the midfield, the wing and up forward under Damien Hardwick. A Brayshaw Thing released him after a 79.2 average, and a roaming role at a new club makes him a cheap late-round punt rather than a lock.',
  },
  {
    player: 'R. Marshall', tag: 'Off-field', date: '2026-12-23', title: 'Marshall picks up school coaching gig',
    body: 'The Geelong recruit is one of five new names helping run Geelong College’s senior football program in 2027, alongside ex-Blue Ed Curnow, who takes over the First XVIII. Nothing reported suggests it eats into his own prep at the Cats. Such Is Fyfe kept him off an 83.3 average, so the real watch is how he splits the ruck work in his first summer at Kardinia Park.',
  },
  {
    player: 'L. Neale', tag: 'Trade', date: '2026-12-22', title: 'Neale lifts lid on free agency',
    body: 'The Collingwood recruit says six clubs came knocking, but Fremantle’s interest fizzled out fast given their stacked midfield, and his dinner with Ross Lyon went so badly the Saints pulled out the next day. He says knocking back West Coast was the hardest call, with his kids living in WA. Bito’s Boys kept him off a 102.2 average, so watch how his centre-bounce share settles next to Nick Daicos at the Pies.',
  },
  {
    player: 'A. Roberts', tag: 'Injury', date: '2026-12-19', title: 'Roberts set for full training in January',
    body: 'Roberts had shoulder surgery after the injury that ended his 2026 and has been easing back into the Bombers’ summer program in a green non-contact cap. He says he’ll be straight into full training, no restrictions, when Essendon return from the Christmas break on 9 January. Good news for Muzza’s Murabito’s, who kept him off a 94.7 average.',
  },
  {
    player: 'D. Annable', tag: 'Role', date: '2026-12-17', title: 'Annable impressing at Lions training',
    body: 'The young Brisbane midfielder impressed in a long, hot session before the Lions split for Christmas. It’s his second pre-season, and the first under new coach Cam Bruce. He’s Ram Dawgs’ rookie keeper after just three games in 2026, so he’s still a patience play, but the signs are good.',
  },
  {
    player: 'I. Heeney', tag: 'Off-field', date: '2026-12-16', title: 'Heeney, Warner facing civil claims',
    body: 'Two women are reported to be suing Heeney, Chad Warner and the Swans for a combined $1 million over the Pullman Hotel incident in August. Police closed the matter last month without charges, the players have denied wrongdoing and nothing has been tested in court. Both are back at pre-season training, so there’s no reported change to availability for Muzza’s Murabito’s (Heeney, 106.4) or Such Is Fyfe (Warner, 92.6).',
  },
  {
    player: 'C. Duff-Tytler', tag: 'Role', date: '2026-12-16', title: 'Duff-Tytler learning from Harry Taylor',
    body: 'The young Eagles tall says Geelong great Harry Taylor, now a part-time consultant at West Coast, has been a big help with his game. He’s been working on his fitness and skills, and going head to head with Reuben Ginbey at training. Ram Dawgs kept him off a 44 average, so he’s still a slow burn with handy RUC/FWD status.',
  },
  {
    player: 'N. Daicos', tag: 'Role', date: '2026-12-15', title: 'Daicos favourite for Pies captaincy',
    body: 'Darcy Moore has handed back the Collingwood captaincy to focus on getting his body right, and Daicos is widely expected to take over, with fellow vice-captain Brayden Maynard also in the mix. Kane Cornes reckons the call could come this week, but the club hasn’t confirmed a date. Muzza’s Murabito’s kept him off a 116.6 average, and he’s a top-shelf premium with or without the armband.',
  },
  {
    player: 'M. Holmes', tag: 'Injury', date: '2026-12-15', title: 'Holmes says ankle is behind him',
    body: 'Holmes broke his ankle in July and reckons he was only about 80 per cent when he came back for Geelong’s finals, but he’s training with the Cats and says there are no lingering issues. He’s also raved about new teammates Jordan Ridley and Toby Greene. Ram Dawgs kept him off a 97 average, and a proper summer is just what they’d want to see.',
  },
  {
    player: 'J. Weddle', tag: 'Role', date: '2026-12-12', title: 'Weddle flying and trained up forward',
    body: 'Fresh off a four-year extension to the end of 2030, Weddle won Hawthorn’s six-minute run ahead of Josh Ward and Dylan Moore, and has been spotted inside 50 alongside Ben King at training. He says the contract talks took up a lot of mental space after a tough 2026 that included a positional shift and a three-game ban. Ram Dawgs let him go after a 65 average, so keep an eye on where the Hawks settle him before spending a pick.',
  },
  {
    player: 'T. Nankervis', tag: 'Role', date: '2026-12-11', title: 'Nankervis hands back Tigers captaincy',
    body: 'Nankervis has stepped down as Richmond captain after five seasons, saying the timing was right for him, the club and his family, but he’s committed to playing on in 2027. Tim Taranto is the front-runner to take the job. Bodega Boys released Nanks after an 81.8 average across 12 games, so he’s still a mid-round ruck option in the draft.',
  },
  {
    player: 'W. Powell', tag: 'Role', date: '2026-12-10', title: 'Powell locks in at Suns to 2031',
    body: 'Gold Coast have added two years to Powell’s deal, tying him to the club until the end of 2031 after a breakout 10th season that also earned him a spot in WA’s AFL Origin side. Muzza’s Murabito’s let him go after a 74.5 average across 20 games, so with DEF/MID status he’s a handy mid-round pick in the draft.',
  },
  {
    player: 'L. Duggan', tag: 'Injury', date: '2026-12-08', title: 'Duggan out for all of 2027',
    body: 'The knee scope has turned into a PCL reconstruction, and West Coast confirmed Duggan will miss the whole 2027 season. He’s also stepped down as co-captain, saying he’d planned to hand it over anyway. Released by Bito’s Boys after a 75 average, he’s now one to leave off the draft board entirely.',
  },
  {
    player: 'T. Green', tag: 'Role', date: '2026-12-08', title: 'Green named Giants co-captain',
    body: 'GWS have handed Green the captaincy alongside Connor Idun to replace the departed Toby Greene, even though he missed all of 2026 with a ruptured ACL. He comes in at a discounted $725,000 in AFL Fantasy. NSW-ACT Academy kept him, and a clean summer leading the Giants’ midfield would make that price a steal.',
  },
  {
    player: 'M. Murdock', tag: 'Role', date: '2026-12-07', title: 'Murdock tipped for bigger forward role',
    body: 'West Coast are backing the second-year small forward to play deeper and carry real load in 2027, with the Eagles light on proven smalls and Jamie Cripps retiring. Murdock says he’s been picking Cripps’ brain on the craft after averaging 16 disposals, four tackles and a goal across 20 games. NSW-ACT Academy let him go after a 70 average, so he’s a handy late draft option if the role sticks.',
  },
];

/** The news is written for G-Train, so its lines name G-Train clubs. Every other league gets it without those sentences. */
const GTRAIN = /Murabito|Such Is Fyfe|Bodega|Serong So|Brayshaw Thing|Sheezel my|Bito.s Boys|Ram Dawgs|Pato.s|NSW-ACT Academy|G-Train/;
export const newsFor = (legacy: boolean) => legacy ? PLAYER_NEWS : PLAYER_NEWS
  .filter((n) => !GTRAIN.test(n.title))
  .map((n) => ({ ...n, body: n.body.split(/(?<=[.!?])\s+(?=[A-Z‘“])/).filter((x) => !GTRAIN.test(x)).join(' ') }))
  .filter((n) => n.body);

# Shasan: Rise of Empires

A turn-based strategy game of medieval Indian kingdoms, played in the browser on phones, tablets and laptops. Take forts, raise regiments, send spies, sign treaties and keep your people loyal while rival empires march against you.

No build step, no dependencies: plain HTML, CSS and JavaScript.

## Campaigns

| Map | Era | You play | Rivals |
|---|---|---|---|
| **Swarajya: Rise of the Marathas** | Deccan, from 1650 | Swarajya, from Torna and Pune | Bijapur, the Mughals, the Siddis of Janjira, the English at Bombay, local deshmukhs |
| **Mewar: The Unbowed Rana** | Rajasthan, from 1572 | Mewar, from Kumbhalgarh | The Mughal Empire, the Kachwahas of Amber, Rajput thakurs and Bhil chiefs |
| **Cholas: Lords of the Eastern Sea** | South India and the Bay of Bengal, from 1012 | The Chola empire, from Thanjavur | Western Chalukyas, Pandyas, Srivijaya, local kings of Lanka and the Malay coast |

Places and powers are historical; the campaign itself is open, so your choices write the story.

## How it plays

- **Tutorial:** new players start with a guided first season that highlights each feature as they use it: forts, recruiting, building, governing, the tech tree, diplomacy, spies, attacking and sabotage. It can be skipped at any step and replayed from the Menu.
- **Setup:** four difficulty levels (Easy, Normal, Hard, Brutal) and four modes: *Conquest* (reach the map's goal), *Limited seasons* (best score after N seasons), *Score race* and *Endless*.
- **Map:** forts linked by roads and sea lanes. Drag to pan; pinch, scroll or use + and − to zoom. Tap a fort and its command card opens beside it (a bottom sheet on phones).
- **Units:** infantry, archers, cavalry, war elephants and cannon, each with different field, assault and defence strength. Each map renames them (Mavle infantry, Bhil archers, Kaikkolar infantry...).
- **Real-world mechanics:**
  - Each regiment acts once a season. Cavalry can ride **two roads** in one season through friendly forts.
  - **Health:** battles kill and wound. Wounded troops fight weaker and heal while resting (faster with Field hospitals).
  - **Fatigue:** marching, sailing and fighting tire troops; tired armies fight weaker. Resting in your own fort recovers them. Enemy armies tire too and stop to rest.
  - **Cannon** bombard a neighbouring fort or army from range, and can breach walls.
  - **Sieges** starve a garrison season by season while your troops hold the lines.
  - **Sea lanes** need warships: one per 15 men carried.
  - **Supply:** troops far from your forts suffer attrition.
  - **Monsoon:** slower marches and weaker assaults.
  - **Terrain:** hill forts, narrow passes and walls multiply defence; the map's hill troops get a bonus storming hill forts.
- **Fort morale:** every fort you hold has its own morale. Conquered forts resent you. Below 40 a fort yields half its income; below 25 its people may overthrow your governor unless a strong garrison holds them. Festivals, patrols and tax remission help.
- **Battle scenes:** every assault, and every attack on your forts, plays a short animated battle drawn from the real armies (archers' volleys, swordsmen, cavalry charges, elephants, cannon) with the fallen in proportion to the real losses. Tap to skip; switch off in the Menu.
- **Powers:** each rival has an anger meter, and shared borders slowly raise it. Past the first threshold it sends armies to counter-attack; past the second it is all-out war (Easy 65/85, Normal 50/70, Hard 40/60, Brutal 30/50).
- **Balance of power:** if a rival grows past 30% of the map's military strength (or leads an alliance against you), you can ally with a threatened neighbour, which then sends its own armies against the common enemy. Grow past 45% yourself and a grand coalition forms against you. Rivals can ally against you. A power that loses its capital splinters; one that loses its last fort is **destroyed** and leaves the map.
- **Diplomacy:** envoys calm anger; peace treaties and military access let you cross a neighbour's forts. Breaking a treaty shames you before every court.
- **Spies:** named agents with loyalty and skill. Inside an enemy fort they can sabotage walls, burn stores, bribe deserters, steal war plans or sow discord. A captured agent with low loyalty may confess who sent him.
- **Intelligence:** fog of war, watchtowers, threat warnings with arrival times, and a Threats panel that compares each incoming army with your defence.
- **Tech tree:** 19 techs in five branches (Military, Economy, Administration, Intelligence, Navy), three tiers each.
- **A ruler's dilemmas:** justice, social, economic, military and diplomatic events with lasting trade-offs (loans, land grants, debasing the coinage...).

## Accounts and premium

- **Sign in with Google**, then create a short profile: ruler name, emblem, favourite realm and age band. Players under 18 need a parent or guardian to confirm with their own Google account before anything is saved.
- **Cloud saves:** campaigns follow you across devices; existing browser saves upload on first sign-in.
- **Free plan:** one new campaign a day on any map (continuing is always allowed), with non-personalised ads once ads are configured.
- **Premium:** ₹9 for a year via Razorpay, verified by a server function. Unlimited campaigns, no ads.
- Accounts switch on only on the hosts listed in `js/config.js`; anywhere else the game runs locally. Test the whole flow without Firebase by adding `?mock=1` to a localhost URL.
- One-time setup steps are in **[SETUP.md](SETUP.md)**.

## Play it

- **Online:** enable GitHub Pages for this repository (see below) and open the Pages URL.
- **Locally:** open `index.html` in a browser, or serve the folder:
  ```bash
  python3 -m http.server 8000
  # then open http://localhost:8000
  ```
- **On a phone as an app:** open the Pages URL in Chrome or Safari and choose *Add to Home screen* / *Install app*. It then works offline.

Progress saves automatically in the browser (one campaign per map).

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository.
2. Go to **Settings → Pages**.
3. Under *Build and deployment*, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute the game is live at `https://<your-user>.github.io/<repo-name>/`.

When you change files, bump `VERSION` in `sw.js` so installed copies pick up the update.

## Project structure

```
index.html              page shell
css/style.css           all styles, including phone layout
js/engine.js            rules: state, units, combat, economy, AI, spies, diplomacy, tech
js/events.js            random events and dilemmas
js/battle.js            animated battle scenes
js/ui.js                map rendering, pan and zoom, command cards, menus, dialogs
js/tutorial.js          guided first-season tutorial
js/config.js            Firebase config, price, ad settings
js/account.js           sign-in, profile, consent, daily limit, premium, cloud saves, ads
js/backend-firebase.js  Firebase implementation (loaded only on the live site)
js/backend-mock.js      stand-in backend for testing (?mock=1)
js/main.js              home screen, campaign setup, season flow, victory and defeat
js/scenarios/*.js       one file per map
manifest.webmanifest    installable app metadata
sw.js                   offline cache
icons/                  app icons
firestore.rules         database security rules
functions/              server functions: Razorpay order and payment verification
```

## Adding a scenario

Create `js/scenarios/<id>.js` and add a `<script>` tag for it in `index.html` (before `engine.js`), plus the path in `sw.js`. The file assigns `SCEN.<id> = { ... }` with:

| Field | Meaning |
|---|---|
| `id`, `title`, `era`, `year`, `blurb`, `intro` | Names and text |
| `view` | SVG viewBox `[x, y, width, height]` for the map |
| `land`, `sea`, `bg` | Colours and background SVG (coastlines, rivers, labels). Use classes `land`, `sea`, `river`, `ridge`, `coast`, `rl` (region label), `sl` (sea label) |
| `fac` | Factions: `S` is the player, `N` local rulers, plus any of `A` and `M` (land powers), `D` (sea power), `E` (trading power). Each is `[short name, colour, full name]` |
| `landPowers`, `seaPower`, `tradePower`, `rivals`, `capitals` | Roles of the factions |
| `army`, `mix`, `fm`, `anger` | Army base size and growth per season, unit mix, strength multiplier, starting anger |
| `coalitions` | Alliances that form against you: `{ n, a, b, at: [angerA, angerB], d }` |
| `units`, `techNames`, `hillUnit` | Renamed units and techs; which unit gets the hill-assault bonus |
| `ruler`, `goal` | Title and conquest goal: `{ forts, keys: [fort ids], crown, win }` |
| `nodes` | Forts: `{ n, x, y, t, coast, i }` where `t` is `c` (town), `s` (sea fort), `p` (pass) or empty (hill fort) |
| `roads`, `seaLanes` | Pairs of fort ids |
| `init` | Starting owner, garrison and wall level per fort: `id: [owner, garrison, walls]` |
| `start`, `startBuild`, `gold` | Your starting troops, buildings and treasury |

Event text can use `{A}`, `{M}`, `{D}`, `{E}`, `{L}` and `{ruler}`, which are replaced by each map's names.

Ideas for next maps: the Delhi Sultanate, Vijayanagara, the Ahoms, Ranjit Singh's Punjab.

## Map, forts and economy (v3.6)
- **Shaded relief map:** mountain ranges rise along each scenario's ridges, rivers cut green valleys, and forests grow around timber forts. The relief is generated once per map in the browser.
- **Close-up fort views:** zoom in (or tap **View** on a fort) and each fort is drawn from its real state: walls and towers by level, keep or palace, market, barracks, watchtower, fields, stud farm, quarry, mine, saltpetre works, dockyard, garrison at the gate, siege camps, unrest smoke and scaffolding on whatever was built this season. Zoom out and the plain markers return.
- **Resources and market:** wood, stone, iron, horses and saltpetre beside hon and grain. Producer buildings (stud farm, quarry, iron mine, saltpetre works) can be built anywhere and work 2 to 3 times better in the right region. Morale and techs scale output. The Market trades with powers you are not at war with; prices follow supply and demand, with standing limit orders.

## Game types (v3.7)
- **Historical storyline:** real starting forts and armies, rivals slow to anger (war at anger 60, a second army at 80 on Normal), goals of Conquest, Limited seasons or Score race, and a comparison with real history at the end.
- **Open world:** endless play from a fair start. Every power, the player included, gets its capital plus the same number of nearby forts and equal garrisons; the rest go to local chiefs. Each power's armies grow with the forts it holds, so taking its forts weakens it. Rivals anger faster (war at 50 on Normal).

## v4: bigger maps, any side, living rivals, legal pages
- **New maps:** India 1707 (provinces), Asia 1526 (kingdoms) and World 1750 (empires and colonies), built with `tools/genmap.py` from the specs in `tools/maps/`. Edit a spec and run `python3 tools/genmap.py tools/maps/<map>.py` to regenerate; the script checks spacing, offshore points and connectivity.
- **Play as any power:** every map offers each rival with a capital as a playable side, with its own ruler, opening, goal and a "What really happened" note on the end screen (`js/perspective.js`).
- **Rival powers act on their own:** they expand into chiefs' lands, fight and make peace with each other, and form pacts against a dominant power (`js/rivals.js`). The Diplomacy panel lists their wars and pacts.
- **Legal pages:** `legal/privacy.html`, `terms.html`, `refund.html`, `contact.html`, linked from the home page, the profile form and the premium offer. Fill in the highlighted placeholders before going live.

## v5: edge layout, locked tutorial, balance and caps
- **Layout:** the map fills the screen. Date and goal top left, resources top right, the menu rail on the left (a bottom bar on phones), a Details panel on the right whose sections fold one at a time (a slide-up sheet on phones), the key bottom left, zoom and End season bottom right. Menus open as drawers with collapsible sections. Maps sit in a framed border.
- **Tutorial:** 41 steps covering resources, producer buildings, fort close-ups, the Res view, the Details panel, the market, rival wars and the game types. While it runs, only the highlighted control works.
- **Balance:** `tools/bots.js` (passive, aggressive and smart bots) and `tools/balance.py` run every map, difficulty and game type; latest results in `tools/balance-latest.txt`. Strong neighbours now pressure weak passive players on higher difficulties after a grace period.
- **Capped losses:** spy sabotage, bombardment, siege starvation, unrest and hunger take a percentage of a force but never more than a fixed number of men.

## Online multiplayer (v6)
- **Rooms:** create a room on any map, pick your side, and share its 6-letter code or link. Friends join with the code; the host starts when ready. Empty sides stay with the computer; the host can also add bot players.
- **Random players:** adults (18+) can join an open room or start one. Players under 18 can play only in invite-code rooms; the Firestore rules enforce this.
- **Pace:** live (60 to 180 seconds a turn) or take turns any time (12 to 48 hours a turn). Turns go one after another, like Catan.
- **Bots:** a player who leaves is replaced by the smart bot (`js/bots.js`). In live games a player who misses two turns is replaced too; in either pace, a bot plays any turn whose time runs out. A player can take their seat back.
- **Messages:** a fixed set of phrases (`MP.PRESETS` in `js/mp.js`), stored as numbers; the rules reject anything else.
- **How it works:** the shared world is stored once per room in the map's own faction letters; each player sees it from their side through the same swap used for single player. The season is split into your realm, the AI against you, and the world (run once per round). See `js/mp.js`.
- **Known limits:** the game trusts each player's browser to report its own turn honestly, so a determined cheater could edit their turn. Fine among friends; for ranked play with strangers, turns would need checking on a server. There is no friends list (invites go by code or link) and no push notification when it is your turn, unless the game is open in a browser tab.

## v6.2: choosing sides online
- Everyone entering a room picks their own side; a side someone has picked is locked for everyone else, and two players grabbing the same side at once can't both get it.
- Fixed: while it wasn't your turn, the menu (Leave, Main menu, Profile) did nothing.
- Fixed: a joining player could take a bot's side.
- Room errors now say what went wrong (for example, Firestore rules not yet published).
- `tools/sim_online.py` runs the full online flow; see SETUP.md.

## v6.3: game types kept apart
- Fixed: in an online room where every rival side was a human player, any order showed the single-player "Sole master of the map" screen. Single-player end checks and end screens no longer run in online games; online games end only by the room's rules (last realm standing, goal claimed, season limit).
- Online: battle scenes from your season now play for you, as in single player, and are no longer stored in the shared game. A bot turn played on your device leaves no pop-ups or battle scenes behind. A player knocked out is told once and can keep watching. No ad breaks in live online games (turn clock); turn-based online games keep them for free players.
- `tools/sim_modes.py` checks each game type's own rules and pop-ups (storyline goals, open world, online), and that moving between single-player and online games leaves nothing behind.

## v6.4: fewer database operations, online fixes
- Firestore use cut by about 80% (measured with `tools/meter_online.py`, 3 players, 20 s a turn): from about 56 reads and 18 writes a minute to about 13 and 3. A full 16-season, 3-player game now costs about 210 reads and 50 writes.
  - No more presence pings every 15 seconds; the turn clock hands a missed turn to a bot.
  - The game is stored inside the room document: one write per turn, one read per player.
  - One device plays bot turns and timeouts (the first human in turn order); others step in after 20 s only if that device is gone.
  - Single-player cloud saves go up once a season and when the page is closed, not after every order.
- Fixed (online): another player's fort offered you "March / attack" from it, and their soldiers counted toward your upkeep, sight and score.
- Your troop badges are in your own realm's colour; other players' troops, where your scouts see them, are in theirs.
- Fixed (online): a turn arriving while your device was sending could leave your screen out of date; a failed send could count income twice on retry; during a bot's send your screen showed the bot's realm.
- `tools/sim_sync.py` checks those sync cases.

## v6.5: counter-espionage
- Computer rivals now slip spies into your forts, more often when they are angry (from season 4, never during the tutorial, at most 3 at a time). A hidden spy burns grain, weakens walls, stirs rumours or steals from the treasury, and each of those shows as **unusual activity**: a pink eye on the fort, a log line, and a report under Spies → Counter-espionage. A watchtower helps notice a quiet spy.
- Open the fort (Orders or Govern) and **deploy a counter-spy**: 15 hon and one idle agent, searching at once and each season for 3 seasons (a gold eye shows him). Catch chances rise with his skill, a watchtower, the Spy network tech and a fresh report.
- A caught spy is yours to decide on your turn: **interrogate** (he may name his master and their army plans, or die silent), **turn** him (double agent: their next army is delayed and you see their plans, or he escapes), **ransom** him back for gold, or **execute** him (+2 loyalty).
- Online, another player's agent in your fort shows the same signs and can be caught the same way; his master learns his fate on their turn (and pays any ransom). A turned agent's missions quietly come to nothing.
- Fixed (online): selecting an enemy fort offered "Attack / Cavalry ride / Bombard from" forts held by other players; the game now refuses such orders too.
- Balance re-checked with rival spies in play (`tools/balance-latest.txt`): win rates moved only within trial noise. `tools/sim_spies.py` tests the feature.

## v6.6: "NaN men" fix
- Fixed: on India 1707, Asia 1526 and World 1750 no power had a fighting-strength multiplier, so every computer army's strength was NaN (not a number). Its attacks always failed and cut the defending garrison by a NaN share, leaving forts such as Agra showing "NaN men" that no spy could read. A power without its own multiplier now fights at normal strength.
- Saves and online games carrying a broken number are repaired when loaded (`repairState`).
- `tools/check_numbers.py` plays every map, side, game type and difficulty and stops at the first unreadable number.
- Known: with armies fighting properly, the big maps are now easy for skilled play (smart bot 75–100% on most levels) and hard for careless play; they need re-tuning (see `tools/balance-latest.txt`).

## v6.7: big maps rebalanced
- India 1707, Asia 1526 and World 1750 now play at the same difficulty as the original three maps. Each map can adjust every difficulty level per game type (`js/scenarios/tuning.js`: rival army size, pressure from stronger neighbours, how fast rivals anger, and the anger needed for war).
- Smart-bot win rate, averaged over the maps (storyline Easy/Normal/Hard/Brutal; open world the same):
  - original maps: 75/58/33/8 and 100/92/67/17
  - big maps before tuning: 100/100/50/33 and 100/100/100/75
  - big maps now: 100/83/33/0 and 100/100/50/17
- Weaker bots (passive, aggressive) lose about as often as on the original maps. Single maps vary from run to run, as they do on the originals.
- `tools/tune.py` runs quick trials with trial adjustments for one map.

## v7.0: painted look
- The map is painted in the manner of a Mughal or Rajput miniature: sage, ochre and sienna land with watercolour washes, ink stippling and paper grain; craggy tiered rocks; trees; lapis seas with ripples; inked rivers and coasts; soft washes of each realm's colour; and an ornamental maroon-and-gold border with corner rosettes and a title cartouche.
- Forts close up are Indian forts: red sandstone (cities), basalt and laterite (hill forts on painted scarps), weathered laterite (sea forts); round bastions with rounded battlements, domed pavilions on high walls, pointed-arch gates, a palace with an onion dome and minarets in cities. Zoomed out, forts are gold-rimmed enamel medallions.
- The map's rocks, trees and waves are drawn as one vector picture, so panning stays smooth on phones.
- Armies on the map fly war banners in their realm's colour with crossed spears and a gold-edged count. Battle scenes are painted as miniature battlefields: a gold sky, hills and trees, an Indian fort, banners over each host, soldiers in turbans with round shields.

## v7.1: music and sound
- Music and effects are synthesised live with Web Audio (`js/audio.js`), nothing downloaded: a tanpura drone, tabla and dhol rhythms, and shehnai-like phrases from a raga in a reverberant hall. The mood follows the game: solemn on menus (raga Bhairav), calm in peace (Yaman), faster drums when enemies march on you (Marwa), war drums and horns in battle.
- Effects: taps, opening a fort, coins, building, recruiting (horn), marching drums, spy, sword clashes, arrows, cannon, alarm, the season gong, victory and defeat.
- Menu → Sound on/off, music and effects volume (kept in this browser). Audio starts on the first tap, as browsers require.

## v7.2: story intro
- A new campaign opens with a painted story intro (`js/intro.js`): the age (a historical opening for each map), the rival powers' banners, your banner raised over your seat with your side's own words, and your goal with its key forts glowing on the painted map. Narration fades in word by word over a slow pan, with the solemn theme and a gong. Tap or Next to go on, Skip to end; Menu → Story intro turns it off. Not shown online or when continuing a save.


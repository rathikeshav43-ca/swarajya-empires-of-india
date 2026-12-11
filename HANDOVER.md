# Handover: Shasan: Rise of Empires

Everything needed to carry on developing the game from another account or a new chat. Written 11 December 2026.

## Where things are

| What | Where |
|---|---|
| Code (with full history) | GitHub `rathikeshav43-ca/swarajya-empires-of-india`, branch `main` (also in this zip, and as `shasan.bundle`) |
| Live game | https://rathikeshav43-ca.github.io/swarajya-empires-of-india/ (GitHub Pages, deploys on every push to `main`) |
| Firebase project | `swarajya-empires` (Blaze plan), Firestore in `asia-south1`, Cloud Functions v2 in `asia-south1` |
| Setup steps for Firebase, payments, ads | `SETUP.md` |
| What changed in each version | `README.md` (v3.6 to v7.2) |

Deleting the chat this was built in does not touch the repository, the live site or Firebase.

## Restore from this zip

The folder `swarajya-empires-of-india/` is a complete git checkout. To use it without GitHub: `git clone shasan.bundle swarajya-empires-of-india`. To keep pushing to GitHub, run `git remote -v` inside the folder: the remote is already set to the repository.

## What the game is

A turn-based strategy game about medieval and early-modern India, plain HTML, CSS and JavaScript (no build step), playable on phones and laptops.

- **Maps:** Marathas 1650, Mewar 1572, Cholas 1012 (regional), India 1707, Asia 1526, World 1750 (big maps, made by `tools/genmap.py` from `tools/maps/*.py`).
- **Game types:** historical storyline (historical start, goals, the original anger thresholds) and open world (equal start for all, endless).
- **Play as any power** on any map, with a "What really happened" note at the end.
- **Systems:** forts with buildings and walls, troops (infantry, archers, cavalry, elephants, guns), fatigue and health, sieges and bombardment, a five-goods economy with an open market, tech tree, diplomacy, spies and counter-espionage, rival powers that fight each other, random events, a locked 41-step tutorial.
- **Accounts (Firebase):** Google sign-in, profiles, age bands, parent consent for under-18s, cloud saves, one free campaign a day, ₹9 a year premium via Razorpay, non-personalised ads for free players.
- **Online multiplayer:** rooms with 6-letter codes, live or turn-based pace, turns one after another, side picking, random matchmaking for adults only (under-18s join by code only), preset messages only, a bot takes the seat of anyone who leaves or times out.
- **Look and sound:** painted in the style of Mughal and Rajput miniatures; music and effects synthesised live with Web Audio; a painted story intro before each new campaign.

## Code map

| File | What it does |
|---|---|
| `js/engine.js` | Game state, rules, seasons (`endTurn` in phases), combat, AI turn, saves, `repairState` |
| `js/ui.js` | Map rendering, fort cards, drawers, menus, frame and realm washes |
| `js/main.js` | Home screen, new campaign dialog, seasons, end screens |
| `js/terrain.js` | Painted relief (height map, colours, rocks, trees, waves) |
| `js/fortview.js` | Fort close-ups |
| `js/battle.js` | Battle scenes |
| `js/economy.js` | Goods, producers, market |
| `js/rivals.js` | Rival powers acting on their own |
| `js/perspective.js` | Playing as any power |
| `js/counterspy.js` | Enemy spies in your forts, counter-spies, captives |
| `js/audio.js` | Music and sound effects |
| `js/intro.js` | Story intro |
| `js/tutorial.js` | The locked tutorial |
| `js/bots.js` | Bot players (passive, aggressive, smart) used by tests and online bot seats |
| `js/mp.js` | Online multiplayer |
| `js/account.js`, `js/backend-firebase.js`, `js/backend-mock.js` | Accounts and storage (live Firebase, and a local test backend via `?mock=1&u=name`) |
| `js/config.js` | Firebase web config (public by design), price, ads settings |
| `js/scenarios/*.js`, `js/scenarios/tuning.js` | Maps, and per-map difficulty tuning |
| `firestore.rules`, `functions/` | Database rules and the payment functions |
| `legal/` | Privacy, terms, refund and contact pages (with placeholders to fill) |
| `sw.js` | Offline cache; bump `VERSION` on every release |

## Testing

Run a local server in the project folder: `python3 -m http.server 8766`. Tests use Playwright (`pip install playwright` then `playwright install chromium`).

| Test | Checks |
|---|---|
| `tools/sim_online.py fire` / `mock` | Full online flow against a stand-in Firestore that copies the rules (`tools/fakefire/`), or the test backend |
| `tools/sim_sync.py` | Online sync: slow sends, bot turns, failed sends |
| `tools/sim_modes.py` | Each game type keeps its own rules; nothing leaks between single player and online |
| `tools/sim_spies.py` | Counter-espionage, single player and online |
| `tools/check_numbers.py` | No NaN or Infinity anywhere, every map, side, game type and difficulty |
| `tools/balance.py 60 4` | Win and loss rates by map, game type, difficulty and bot (results in `tools/balance-latest.txt`) |
| `tools/tune.py` | Quick difficulty trials for one map |
| `tools/meter_online.py` | Firestore reads and writes for an online game |

## Still to do (your steps in Firebase and elsewhere)

1. **Publish `firestore.rules`** (Firestore → Rules → paste the whole file → Publish). Needed for online rooms in their current form.
2. **Authorized domain:** add `rathikeshav43-ca.github.io` (and later your own domain) under Authentication → Settings.
3. **TTL policy** on the `expireAt` field of the `rooms` collection, so old rooms delete themselves (see SETUP.md, Online play).
4. **Analytics:** make sure it is unlinked (Project settings → Integrations). The game never loads it, because tracking children is not allowed under India's DPDP Act.
5. **Payments:** deploy the functions and put the Razorpay keys into Secret Manager (`firebase functions:secrets:set`), test keys first, live keys after KYC. Never paste the secret key anywhere else.
6. **Legal pages:** fill the highlighted placeholders in `legal/` (owner name, address, email, phone, city) and have a lawyer check them, especially parent consent under the DPDP Rules.
7. **Domain and ads:** custom domain, then AdSense and H5 Games Ads; put the publisher ID in `js/config.js`.

## Decisions made

- Name: **Shasan: Rise of Empires** (renamed from Swarajya: The Empires of India).
- Online: free for now. **Open question:** keep it free, count it as the daily free campaign, or make it premium?
- Online safety: random matchmaking for adults only, preset messages only, under-18s join friends by code.
- Ads are always non-personalised; no Analytics.
- Cloud setup preference: keyless auth (Workload Identity Federation) over service-account key files; scripts are downloaded, reviewed and then run, never piped from the internet into a shell; scripts never prompt for secrets (secrets go into Secret Manager by hand).
- Art is drawn in code (owned outright); music is synthesised live. A possible upgrade is licensed recorded music fitted to the same moods (menu, calm, war, battle).

## Difficulty targets

The smart bot's win rate on the original maps sets the target for every map. Averaged over maps (storyline Easy/Normal/Hard/Brutal, then open world): original maps 75/58/33/8 and 100/92/67/17; big maps after tuning 100/83/33/0 and 100/100/50/17. Asia 1526 swings most and deserves a human test.

## Ideas not yet done

- A human playtest of Asia 1526 on Normal, and of the new look and sound on a real phone.
- Licensed recorded music.
- Tutorial steps for counter-espionage.

## Starting a new chat

Attach this zip (or give the new chat access to the GitHub repository) and say something like:

> I'm continuing development of my browser strategy game Shasan: Rise of Empires. The code is in the attached zip (or GitHub `rathikeshav43-ca/swarajya-empires-of-india`). Read HANDOVER.md first, then README.md and SETUP.md. Run the tests in `tools/` before and after any change.

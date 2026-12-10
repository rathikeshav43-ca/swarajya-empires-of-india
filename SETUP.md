# Setting up accounts, cloud saves and premium

The game code is ready. These one-time steps connect it to your Firebase project (`swarajya-empires`) and Razorpay. Do them in order.

## 1. Firebase console (10 minutes, no billing needed)

1. **Turn off Analytics:** Project settings → **Integrations** → Google Analytics → **Unlink/disable**. The game never loads Analytics: tracking children's behaviour is not allowed under India's DPDP Act.
2. **Google sign-in:** Build → **Authentication** → Get started → Sign-in method → **Google** → Enable → Save.
3. **Authorized domains:** Authentication → **Settings** → Authorized domains → **Add domain** → `rathikeshav43-ca.github.io`. Later, add your custom domain too.
4. **Database:** Build → **Firestore Database** → Create database → location **asia-south1 (Mumbai)** → start in **production mode**.
5. **Security rules:** Firestore → **Rules** tab → replace everything with the contents of [`firestore.rules`](firestore.rules) → **Publish**.

After these five steps, sign-in, profiles, parent consent, cloud saves and the one-campaign-a-day limit all work on the live site. Only the ₹9 payment needs the next part.

## 2. Payments (needs the Blaze plan)

Firebase server functions only run on the pay-as-you-go **Blaze** plan. It includes a large free allowance, so a small game should cost close to nothing, but it needs a billing account.

1. Firebase console → **Upgrade** → Blaze. Then set a **budget alert** (e.g. ₹100) under Usage and billing.
2. On your computer, install Node.js 22, then in a terminal:
   ```bash
   npm install -g firebase-tools
   firebase login
   git clone https://github.com/rathikeshav43-ca/swarajya-empires-of-india
   cd swarajya-empires-of-india
   cd functions && npm install && cd ..
   firebase functions:secrets:set RAZORPAY_KEY_ID       # paste your Razorpay TEST key id
   firebase functions:secrets:set RAZORPAY_KEY_SECRET   # paste your Razorpay TEST key secret
   firebase deploy --only functions,firestore:rules
   ```
   The secret key goes only into Secret Manager, never into the website or this repository.
3. **Test it:** on the live site, use up the day's free campaign, press **Go Premium**, and pay with a Razorpay **test card or test UPI ID** (listed in Razorpay's docs under *Test cards*). Premium should switch on immediately.
4. **Going live:** complete Razorpay KYC, generate **live** keys, run the two `secrets:set` commands again with the live keys, then `firebase deploy --only functions`.

## 3. Ads (after you have a domain)

1. Get the custom domain working (see the README), then apply for AdSense and for H5 Games Ads.
2. Once approved, put your publisher ID (`ca-pub-…`) in `js/config.js` → `ads.client`, and set `ads.test` to `false` when you are ready for real ads.

Ads show only to free players, at most once every 6 seasons, and are always **non-personalised**.

## What is stored

| Where | What |
|---|---|
| Firebase Authentication | The Google account used to sign in (managed by Google) |
| `users/{uid}` | Ruler name, emblem, favourite realm, age band, parent consent record (parent's account ID and time), tutorial done, day of last free campaign, premium end date |
| `users/{uid}/saves/{map}` | One campaign save per map |
| `payments/{id}` | Payment ID, amount and time (written only by the server) |

Players can delete their profile and saves from **Profile → Delete my data**.

## Known limits (worth knowing before launch)

- **The code is public.** Anyone can download this repository and play offline without limits. Premium is a convenience (cloud saves, play anywhere, supporting the game), not a lock. If that matters, make the repository private and host elsewhere.
- **Parent consent** uses a separate Google account. A determined child could use a second account of their own. Have a lawyer confirm this meets the DPDP Rules' "verifiable consent" standard, or switch to a stronger method (e.g. DigiLocker-based) before a wide launch.
- **The daily limit** is enforced by the database rules for signed-in play.

## December 2026 rules update (optional but recommended)
`firestore.rules` now also checks that each save is named after a map (short lowercase id) and that its season number is a whole number. Paste the new file into Firebase console → Firestore Database → Rules and press Publish. Nothing else in Firebase needs changing for the new maps, sides, market or tutorial.

## Online play (rooms)
Online games use the same Firebase project: no new services or keys.
1. **Rules:** paste the updated `firestore.rules` into Firestore Database → Rules and press Publish. They add the `rooms` collection: anyone signed in can open a room by its code, only adults can create or join random-player rooms, only members can read a game's state, and messages must be one of the preset phrases.
2. **Clean-up of old rooms:** in Google Cloud console → Firestore → TTL policies, add a policy on collection group `rooms`, field `expireAt`. Rooms then delete themselves 14 days after they are created. (The state and message sub-collections of a deleted room can be removed with the same TTL policy on collection groups `state` and `msgs` if you add an `expireAt` there later; they are small.)
3. **Indexes:** none needed. If the browser console ever shows a Firestore link asking for an index, open it and press Create.
4. **Cost:** a live 4-player game writes roughly one document per turn plus one presence update per player every 15 seconds: a few hundred writes per game, well inside the free quota for small numbers of games.
5. **Testing without Firebase:** open two tabs with `?mock=1&u=alice` and `?mock=1&u=bob` on the local server, sign in on both, and play against yourself.

### Rules update, 10 December 2026 (side picking)

Publish `firestore.rules` again after this update. Each player now picks their own side when entering a room. The new rules check that someone joining a room adds exactly one free side, that the side holds their own account, and that no other player's side is touched. Without this update, joining a room fails with a permission error.

To test the online code without Firebase: `python3 tools/sim_online.py fire` runs the live site's Firebase code against a stand-in Firestore (`tools/fakefire/`) that copies these rules; `python3 tools/sim_online.py mock` uses the built-in test backend. Both play eight stages: creating a room, choosing sides, two players grabbing one side at once, starting, rounds, leaving with a bot taking over, random adult players with the under-18 block, and a turn-based game timing out.

### Rules update, 10 December 2026 (game stored in the room)

Publish `firestore.rules` again. Online games now keep the game inside the room document (field `s`) to save database operations; the new rule lets room members write it and caps its size. Rooms started before this update will not load after it: finish or abandon them first, or start new rooms.

To measure database use yourself: `python3 tools/meter_online.py [rounds] [seconds per turn]`. Note that browsing the Data tab in the Firebase console also counts as reads.


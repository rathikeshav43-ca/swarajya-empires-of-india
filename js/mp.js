/* Online multiplayer: rooms with 6-letter invite codes, random matchmaking for adults, live or
   asynchronous games with turns one after another (like Catan), preset messages, and a bot that
   takes over a seat whose player leaves or runs out of time.

   The shared world is kept in the map's own faction letters ("canonical"). Each player sees it from
   their own side through the same letter swap that single player uses (perspective.js): their
   faction becomes "S", and the other players are kept out of the AI's hands (MPH in engine.js).
   Each player has a realm of their own (treasury, goods, techs, spies, relations); the map, armies
   and the rival powers' wars are shared. */
'use strict';
const MP = (() => {
  const PRESETS = ['Hello!', 'Good luck!', 'Alliance against the strongest?', 'Peace between us?', 'No deal.', 'Watch your borders!', 'Well fought.', 'Thinking…', 'Your move.', 'Thanks!', 'Sorry!', 'Good game!'];
  const SHARED = ['sc', 'cfg', 'turn', 'nodes', 'armies', 'dead', 'war', 'pact', 'rcd', 'press', 'mref', 'lastPrice', 'aid', 'ops'];
  const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const LIVE_SEC = [60, 90, 120, 180], ASYNC_H = [12, 24, 48];
  const clone = o => JSON.parse(JSON.stringify(o));
  const be = () => Account.be, uid = () => Account.user && Account.user.uid;
  let room = null, rid = null, me = null, C = null, ver = -1, unsub = [], iv = null, hb = null, msgs = [], busy = false, inGame = false, lastMsgSeen = 0, viewVer = -1;

  /* ---------- letters: the involution that turns the world to face one player ---------- */
  const sw = (c, X) => c === X ? 'S' : c === 'S' ? X : c;
  function swapState(st, X) {
    if (X === 'S') return st;
    const s1 = c => sw(c, X);
    const keys = o => { const r = {}; for (const [k, v] of Object.entries(o)) r[k.length === 3 && k.startsWith('al') ? 'al' + s1(k[2]) : s1(k)] = v; return r; };
    const pair = k => { const a = s1(k[0]), b = s1(k[1]); return a < b ? a + b : b + a; };
    if (st.nodes) for (const n of Object.values(st.nodes)) n.o = s1(n.o);
    if (st.armies) for (const a of st.armies) { a.f = s1(a.f); if (a.vs) a.vs = s1(a.vs); if (a.tgt) a.tgt = s1(a.tgt); if (a.ally) a.ally = s1(a.ally); }
    for (const k of ['dead', 'rcd', 'anger', 'treaty', 'plans', 'cd']) if (st[k]) st[k] = keys(st[k]);
    if (st.allies) { const r = {}; for (const [k, v] of Object.entries(st.allies)) r[s1(k)] = s1(v); st.allies = r; }
    if (st.war) { const r = {}; for (const [k, v] of Object.entries(st.war)) r[pair(k)] = v; st.war = r; }
    if (st.pact) { const r = {}; for (const [k, v] of Object.entries(st.pact)) r[pair(k)] = s1(v); st.pact = r; }
    if (st.battleQ) st.battleQ.forEach(b => { b.fA = s1(b.fA); b.fD = s1(b.fD); });
    if (st.moles) st.moles.forEach(m => { m.f = s1(m.f); });
    if (st.captives) st.captives.forEach(c => { c.f = s1(c.f); });
    if (st.ops) st.ops.forEach(o => { o.by = s1(o.by); if (o.caught) o.caught = s1(o.caught); if (o.fate && o.fate.by) o.fate.by = s1(o.fate.by); });
    return st;
  }
  /* the world as player X sees it */
  function view(X) {
    loadScenario(C.sc, X);
    const st = clone(Object.assign({}, ...SHARED.map(k => ({ [k]: C[k] })), C.realms[X]));
    swapState(st, X);
    MPH = new Set(room.order.filter(y => y !== X && !(room.seats[y] || {}).out).map(y => sw(y, X)));
    st.mp = { room: rid, me: X };
    return st;
  }
  /* write player X's view back into the shared world */
  function absorb(st, X) {
    const s2 = clone(st); delete s2.mp; s2.sel = null; swapState(s2, X);
    const realm = {}; for (const [k, v] of Object.entries(s2)) if (!SHARED.includes(k)) realm[k] = v;
    for (const k of SHARED) C[k] = s2[k];
    C.realms[X] = realm;
  }

  /* ---------- starting world ---------- */
  function buildWorld(cfg, seats) {
    const base = SCEN[cfg.map], fair = cfg.start === 'fair';
    MPH = new Set(); newState(cfg.map, { ...cfg, as: 'S' }); const W = clone(S);
    const caps = { S: base.heroCap || Object.keys(base.init).find(k => base.init[k][0] === 'S'), ...(base.capitals || {}) };
    const realms = {}; let heroAI = null;
    for (const X of seats) {
      MPH = new Set(); newState(cfg.map, { ...cfg, as: X }); const v = swapState(clone(S), X);
      const realm = {}; for (const [k, val] of Object.entries(v)) if (!SHARED.includes(k)) realm[k] = val;
      realms[X] = realm;
      if (!fair && X !== 'S') { for (const [id, n] of Object.entries(v.nodes)) if (n.o === X) W.nodes[id] = n; if (!heroAI) heroAI = v.nodes; }
    }
    for (const [id, n] of Object.entries(W.nodes)) {
      if (fair) {
        if (seats.includes(n.o) && n.o !== 'S' && sumU(n.u) === 0) { const c = caps[n.o] === id; n.u = Z(); Object.assign(n.u, c ? FAIR.cap : FAIR.fort); n.g = 0; n.cap = 0; }
        if (n.o === 'S' && !seats.includes('S')) { n.g = Math.max(15, tot(n)); n.cap = Math.round(n.g * 1.3); n.u = Z(); n.t = Z(); }
      } else if (n.o === 'S' && !seats.includes('S') && heroAI) W.nodes[id] = heroAI[id];
    }
    const world = {}; for (const k of SHARED) world[k] = W[k];
    world.realms = realms; world.v = 1;
    return world;
  }

  /* ---------- turn order and outcomes ---------- */
  const live = s => s && !s.out;
  function nextIdx() { const o = room.order; let i = room.turnIdx; for (let k = 0; k < o.length; k++) { i = (i + 1) % o.length; if (live(room.seats[o[i]])) return i; } return room.turnIdx; }
  const lastInRound = () => nextIdx() <= room.turnIdx;
  const deadline = () => Date.now() + (room.pace === 'live' ? room.turnSec * 1000 : room.turnHours * 3600e3);
  function scores() { const out = {}; for (const X of room.order) { S = view(X); out[X] = score(); } S = view(me || room.order[0]); return out; }
  function advance(patch) {
    for (const X of room.order) { const s = room.seats[X]; if (!s.out && !Object.values(C.nodes).some(n => n.o === X)) { patch[`seats.${X}.out`] = true; s.out = true; } }
    const alive = room.order.filter(X => !room.seats[X].out);
    if (alive.length <= 1) { patch.status = 'over'; patch.winner = alive[0] || null; patch.reason = 'last'; return patch; }
    if (C.turn > room.seasons) { const sc = scores(); const w = alive.sort((a, b) => sc[b] - sc[a])[0]; patch.status = 'over'; patch.winner = w; patch.reason = 'seasons'; patch.scores = sc; return patch; }
    const i = nextIdx(); patch.turnIdx = i; patch.turnOf = room.order[i]; patch.deadline = deadline(); patch.round = C.turn;
    return patch;
  }
  async function commit(v0, patch) { await be().commitTurn(rid, v0, JSON.stringify(C), patch); }

  /* your turn ends */
  async function endMyTurn() {
    if (!myTurn() || busy) return; busy = true;
    const before = clone(S); let sent = false, cBefore = null, v00 = ver;
    try {
      const v0 = ver, last = lastInRound();
      if (typeof SND !== 'undefined') SND.play('gong');
      const k = endTurn({ player: true, ai: true, world: last }); const q = (S.battleQ || []).splice(0); render(); toast(k);
      cBefore = JSON.stringify(C); absorb(S, me); await commit(v0, advance({ [`seats.${me}.miss`]: 0 })); viewVer = v0 + 1; sent = true;
      if (q.length) { S.battleQ = q; await playQueuedBattles(); }
      if (room && room.pace !== 'live') await Account.maybeAd(C.turn); // a live game has a turn clock, so no ad breaks there
    } catch (e) {
      console.warn(e);
      if (!sent) { // the season was not sent: put your realm back as it was, so trying again cannot count income twice
        if (cBefore && ver === v00) C = JSON.parse(cBefore); // the shared game on this device goes back too, unless a newer one already arrived
        S = before; viewVer = /stale/.test(String(e && (e.message || e))) ? -1 : viewVer; render();
        toastMsg(/stale/.test(String(e && (e.message || e))) ? 'The game moved on before your turn was sent (your time ran out). Showing the latest position.' : 'Could not send your turn. Check your connection and press End season again.');
      }
    }
    finally { busy = false; catchUp(); }
  }
  /* a bot plays seat X: the player left, or ran out of time */
  async function botTurn(X, timedOut) {
    busy = true; const v0 = ver, pend = PEND.slice();
    try {
      S = view(X); repairState(S); VIS = visMap(); window.BOTS.smart();
      endTurn({ player: true, ai: true, world: lastInRound() }); S.battleQ = []; absorb(S, X);
      S = view(me || room.order.find(y => y !== X) || X); VIS = visMap(); viewVer = -1; // your own screen is back before waiting on the network
      const patch = {};
      if (timedOut) { const miss = (room.seats[X].miss || 0) + 1; patch[`seats.${X}.miss`] = miss; if (room.pace === 'live' && miss >= 2) patch[`seats.${X}.bot`] = true; }
      await commit(v0, advance(patch));
    } catch (e) { if (!/stale/.test(String(e))) console.warn(e); }
    finally { PEND = pend; busy = false; viewVer = -1; if (C && room && inGame) applyView(); }
  }
  /* bot turns and timeouts are played by one device: the first human in turn order other than the seat itself.
     Others step in only if that device seems gone, so the server is not asked to do the same turn several times. */
  const turnLen = () => room.pace === 'live' ? room.turnSec * 1000 : room.turnHours * 3600e3;
  async function tick() {
    if (!room || room.status !== 'playing' || !C || busy) return;
    drawBar();
    const X = room.turnOf, s = room.seats[X]; if (!s) return;
    const now = Date.now(), mine = s.uid === uid() && !s.bot;
    if (mine) { if (now > room.deadline) endMyTurn(); return; }
    const driver = room.order.find(Y => { const t = room.seats[Y]; return Y !== X && t && t.uid && !t.bot && !t.out && !t.left; });
    const grace = me && me === driver ? 0 : 20000, start = room.deadline - turnLen();
    if ((s.bot && now > start + 800 + grace) || (!s.bot && now > room.deadline + 5000 + grace)) { if (room.turnOf === X && room.ver === ver && !busy) botTurn(X, !s.bot); }
  }
  const myTurn = () => !!(room && room.status === 'playing' && me && room.turnOf === me && room.seats[me] && !room.seats[me].bot && ver === room.ver);

  /* ---------- connecting to a room ---------- */
  function stop() { unsub.forEach(f => f && f()); unsub = []; clearInterval(iv); clearInterval(hb); iv = hb = null; }
  async function open(id) {
    stop(); rid = id; room = null; C = null; ver = -1; viewVer = -1; inGame = false; msgs = [];
    remember(id);
    unsub.push(be().watchRoom(id, r => onRoom(r)));
    unsub.push(be().watchState(id, s => onState(s)));
    unsub.push(be().watchMsgs(id, l => onMsgs(l)));
    iv = setInterval(tick, 1500);
  }
  function onRoom(r) {
    if (!r) { stop(); toastMsg('This room no longer exists.'); leaveView(); return; }
    const was = room; room = r;
    me = Object.keys(r.seats).find(k => r.seats[k] && r.seats[k].uid === uid()) || null;
    if (r.status === 'lobby') { lobby(); return; }
    if (r.status === 'playing' && me && r.seats[me].out && !(was && was.seats[me] && was.seats[me].out) && inGame)
      modal('<h2>Your realm has fallen</h2><p>Your last fort is lost. You are out of this game, but you can keep watching how it ends.</p>', [['Keep watching', closeM, 'pri'], ['Main menu', () => { closeM(); goHome(); }]]);
    if (r.status === 'playing' && C && ver === r.ver) { drawBar(); return; }
    if (r.status === 'over' && C) showOver();
    if (was && was.status === 'lobby' && r.status === 'playing') closeM();
  }
  function onState(s) {
    if (!s || !room) return;
    C = JSON.parse(s.s); ver = s.ver;
    if (busy) return; // applied as soon as this device finishes sending (see catchUp)
    applyView();
  }
  /* show the latest shared game; a repeat of the version already on screen keeps your unsent orders */
  function applyView() {
    if (!C || !room) return;
    if (ver === viewVer && inGame) { drawBar(); return; }
    if (!me) { toastMsg('You are watching: your seat is held by a bot.'); }
    S = view(me || room.order[0]); repairState(S); viewVer = ver;
    if (!inGame) { inGame = true; closeM(); enterGame(); MP.ui(true); } else render();
    drawBar();
    if (room.status === 'over') showOver();
    else if (myTurn()) notify();
  }
  function catchUp() { if (C && room && inGame && ver !== viewVer) applyView(); }
  function onMsgs(l) { msgs = l || []; drawMsgs(); }
  function remember(id) { try { const k = 'mp-rooms-' + uid(), l = JSON.parse(localStorage.getItem(k) || '[]').filter(x => x !== id); l.unshift(id); localStorage.setItem(k, JSON.stringify(l.slice(0, 8))); } catch (e) { } }
  function myRooms() { try { return JSON.parse(localStorage.getItem('mp-rooms-' + uid()) || '[]'); } catch (e) { return []; } }

  /* ---------- creating, joining and matchmaking ---------- */
  function explain(e, what) {
    const c = (e && (e.code || e.message)) || String(e);
    console.warn(what, e);
    if (/permission/i.test(c)) modal(`<h2>The server refused to ${what}</h2><p>Online play needs the latest Firestore rules. In the Firebase console open Firestore Database → Rules, paste the contents of <b>firestore.rules</b> from the game’s repository and press Publish, then try again.</p><p class="inc">Error: ${esc(c)}</p>`, [['OK', closeM]]);
    else if (/unavailable|network|offline/i.test(c)) modal(`<h2>No connection</h2><p>Could not reach the server to ${what}. Check your internet connection and try again.</p><p class="inc">Error: ${esc(c)}</p>`, [['OK', closeM]]);
    else modal(`<h2>Could not ${what}</h2><p class="inc">Error: ${esc(c)}</p>`, [['OK', closeM]]);
  }
  const code = () => Array.from({ length: 6 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join('');
  const adult = () => Account.profile && Account.profile.ageBand === '18+';
  const meSeat = () => ({ uid: uid(), name: (Account.profile && Account.profile.name) || 'Player', emblem: (Account.profile && Account.profile.emblem) || 'flag', bot: false, lastSeen: Date.now() });
  function ready() {
    if (!Account.cloud()) { modal('<h2>Online play needs the live site</h2><p>Open the game on its website to play online. Saved single-player campaigns still work here.</p>', [['OK', closeM]]); return false; }
    if (!Account.user || !Account.profile) { modal('<h2>Sign in to play online</h2><p>Online games are tied to your account so you can come back to them on any device.</p>', [['Sign in with Google', () => { closeM(); Account.signIn(); }, 'pri'], ['Cancel', closeM]]); return false; }
    return true;
  }
  async function create(opts) {
    const room0 = { code: '', host: uid(), map: opts.map, pace: opts.pace, diff: opts.diff, world: opts.world, seasons: opts.seasons, turnSec: opts.turnSec, turnHours: opts.turnHours,
      open: !!opts.open && adult(), status: 'lobby', seats: { [opts.side]: meSeat() }, members: [uid()], order: [], turnIdx: 0, turnOf: null, deadline: 0, round: 1 };
    for (let tries = 0; tries < 5; tries++) { const c = code(); try { room0.code = c; await be().createRoom(c, room0); await open(c); return c; } catch (e) { if (!/taken/.test(String(e))) throw e; } }
    throw new Error('Could not create a room');
  }
  async function join(c, side) {
    c = (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    let r; try { r = await be().getRoom(c); } catch (e) { explain(e, 'open that room'); return false; }
    if (!r) { modal('<h2>No room with that code</h2><p>Check the six letters and try again. Codes use capital letters and numbers.</p>', [['OK', closeM]]); return false; }
    if (r.members.includes(uid()) && Object.values(r.seats).some(s => s && s.uid === uid())) { await open(c); return true; }
    if (r.status !== 'lobby') { modal('<h2>That game has already started</h2><p>Ask the host to create a new room, or wait for this game to finish.</p>', [['OK', closeM]]); return false; }
    if (r.open && !adult() && r.host !== uid()) { modal('<h2>This room is for adults</h2><p>Random-player rooms are for players 18 and over. Ask a friend to create a private room and share its code.</p>', [['OK', closeM]]); return false; }
    if (!side) { pickSide(r); return true; }
    try { await be().joinRoom(c, side, meSeat()); }
    catch (e) { if (/seat|taken/i.test(String(e && (e.message || e)))) { toastMsg('Someone took that side first. Pick another.'); const r2 = await be().getRoom(c); if (r2) pickSide(r2); return false; } explain(e, 'join the room'); return false; }
    await open(c); return true;
  }
  /* each joiner picks a side; sides already taken are shown but cannot be chosen */
  function pickSide(r) {
    const sc = SCEN[r.map];
    const rows = playableSides(sc).map(([k, v, t]) => { const s = r.seats[k], taken = s && (s.uid || s.bot);
      return `<div class="dr ${taken ? 'taken' : ''}"><span><b><i class="swatch" style="background:${v[1]}"></i>${v[0]}</b><br><small>${t}</small></span>${taken ? `<span class="inc">${s.bot ? 'Bot player' : 'Taken by ' + esc(s.name)}</span>` : `<button class="btn sm pri" data-pick="${k}">Choose</button>`}</div>`; }).join('');
    modal(`<p class="kick">Room ${r.code} · ${sc.title}</p><h2>Choose your side</h2><p class="inc">A side taken by another player is locked. Sides nobody takes stay with the computer.</p>${rows}`, [['Cancel', closeM]]);
    $$('[data-pick]').forEach(b => b.onclick = async () => { $$('[data-pick]').forEach(x => x.disabled = true); closeM(); await join(r.code, b.dataset.pick); });
  }
  async function random(pace) {
    if (!adult()) { modal('<h2>Random players are for adults</h2><p>Players under 18 can play online with friends using an invite code. Ask a friend to create a room and share its code with you.</p>', [['OK', closeM]]); return; }
    let list = []; try { list = (await be().openRooms(pace)).filter(r => !r.members.includes(uid()) && sidesOf(r).some(k => !r.seats[k] || (!r.seats[k].uid && !r.seats[k].bot))); } catch (e) { explain(e, 'look for open rooms'); return; }
    if (list.length) { await join(list[0].code); return; }
    const maps = Object.keys(SCEN), map = maps[Math.floor(Math.random() * maps.length)];
    try { await create({ map, side: 'S', pace, diff: 1, world: 'open', seasons: pace === 'live' ? 24 : 40, turnSec: 120, turnHours: 24, open: true }); } catch (e) { explain(e, 'create a room'); }
  }
  const sidesOf = r => playableSides(SCEN[r.map]).map(x => x[0]);
  async function start(withBots) {
    if (!room || room.host !== uid()) return;
    const taken = sidesOf(room).filter(k => room.seats[k] && (room.seats[k].uid || room.seats[k].bot));
    if (taken.length < 2 && !withBots) { toastMsg('Wait for another player, or add a bot player.'); return; }
    const cfg = { map: room.map, diff: room.diff, world: room.world, mode: 'endless', start: room.world === 'open' ? 'fair' : 'hist', limit: room.seasons, target: 1500 };
    C = buildWorld(cfg, taken);
    const patch = { status: 'playing', order: taken, turnIdx: 0, turnOf: taken[0], deadline: Date.now() + (room.pace === 'live' ? room.turnSec * 1000 : room.turnHours * 3600e3), round: 1 };
    await be().commitTurn(rid, room.ver, JSON.stringify(C), patch);
  }
  async function addBot() { const k = sidesOf(room).find(x => !room.seats[x]); if (!k) return; try { await be().updateRoom(rid, { [`seats.${k}`]: { uid: null, name: 'Bot', emblem: 'swords', bot: true } }); } catch (e) { explain(e, 'add a bot'); } }
  async function changeSeat(k) { if (!room || room.status !== 'lobby' || (room.seats[k] && (room.seats[k].uid || room.seats[k].bot))) return; try { await be().moveSeat(rid, me, k, meSeat()); } catch (e) { if (/seat|taken/i.test(String(e && (e.message || e)))) toastMsg('Someone took that side first.'); else explain(e, 'change side'); } }
  async function leave() {
    if (!room) { leaveView(); return; }
    if (room.status === 'lobby') { const p = {}; if (me) p[`seats.${me}`] = undefined; await be().updateRoom(rid, p).catch(() => { }); }
    else if (room.status === 'playing' && me) { await be().updateRoom(rid, { [`seats.${me}.bot`]: true, [`seats.${me}.left`]: true }).catch(() => { }); }
    stop(); leaveView();
  }
  async function rejoin() { if (room && me) await be().updateRoom(rid, { [`seats.${me}.bot`]: false, [`seats.${me}.left`]: false, [`seats.${me}.miss`]: 0, [`seats.${me}.lastSeen`]: Date.now() }); }
  async function claim() {
    if (!myTurn() || !goalMet()) return;
    absorb(S, me); await commit(ver, { status: 'over', winner: me, reason: 'goal' });
  }
  async function say(i) { if (!room || !me) return; const now = Date.now(); if (now - lastMsgSeen < 3000) return; lastMsgSeen = now; await be().sendMsg(rid, i, me).catch(() => { }); }
  function leaveView() { room = null; rid = null; C = null; viewVer = -1; inGame = false; MPH = new Set(); MP.ui(false); if (S && S.mp) S = null; if (!$('#game').hidden) goHome(); }

  /* ---------- screens ---------- */
  const fac = (X, map) => (SCEN[map || (room && room.map)].fac[X] || ['?', '#999'])[0];
  const col = (X, map) => (SCEN[map || (room && room.map)].fac[X] || ['?', '#999'])[1];
  function menu() {
    if (!ready()) return;
    const mine = myRooms();
    modal(`<p class="kick">Play online</p><h2>Rooms, friends and random players</h2>
      <p class="inc">Players take turns one after another. If someone leaves, a bot takes their seat. Messages are a fixed set of phrases, so games are safe for every age.</p>
      <div class="opt"><label><input type="radio" name="mpk" value="create" checked><span><b>Create a room</b><small>Pick a map and your side, then share the invite code or link with friends.</small></span></label>
      <label><input type="radio" name="mpk" value="join"><span><b>Join with a code</b><small>Enter the 6-letter code a friend sent you.</small> <input class="txt" id="mpCode" maxlength="6" placeholder="ABC123" style="text-transform:uppercase;width:120px"></span></label>
      <label><input type="radio" name="mpk" value="random" ${adult() ? '' : 'disabled'}><span><b>Play with random players</b><small>${adult() ? 'Join an open room or start one; live games are about 30 to 60 minutes.' : 'For players 18 and over. Under 18, play with friends using an invite code.'}</small>
        <span class="seg" style="margin-top:4px"><button class="btn sm on" data-mpp="live">Live</button><button class="btn sm" data-mpp="async">Take turns any time</button></span></span></label></div>
      ${mine.length ? `<p class="inc">Your rooms: ${mine.map(c => `<button class="btn sm" data-mpr="${c}">${c}</button>`).join(' ')}</p>` : ''}`,
      [['Continue', async () => { const k = document.querySelector('[name=mpk]:checked').value; if (k === 'create') createDialog(); else if (k === 'join') { const c = $('#mpCode').value; closeM(); await join(c); } else { closeM(); await random(MP._pace || 'live'); } }, 'pri'], ['Cancel', closeM]]);
    MP._pace = 'live';
    $$('[data-mpp]').forEach(b => b.onclick = e => { e.preventDefault(); MP._pace = b.dataset.mpp; $$('[data-mpp]').forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-mpr]').forEach(b => b.onclick = async () => { closeM(); await join(b.dataset.mpr); });
    const ci = $('#mpCode'); if (ci) ci.onfocus = () => { document.querySelector('[name=mpk][value=join]').checked = true; };
  }
  function createDialog() {
    const maps = Object.values(SCEN);
    const sideOpts = m => playableSides(SCEN[m]).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('');
    modal(`<p class="kick">Create a room</p><h2>Set up an online game</h2>
      <p class="inc">Map</p><select id="mpMap" class="txt">${maps.map(s => `<option value="${s.id}">${s.title}</option>`).join('')}</select>
      <p class="inc">Your side</p><select id="mpSide" class="txt">${sideOpts(maps[0].id)}</select>
      <p class="inc">Pace</p><div class="opt"><label><input type="radio" name="mpPace" value="live" checked><span><b>Live</b><small>Everyone plays now. Turn time: <select id="mpSec">${LIVE_SEC.map(s => `<option value="${s}" ${s === 120 ? 'selected' : ''}>${s / 60 >= 1 && s % 60 === 0 ? s / 60 + ' min' : s + ' s'}</option>`).join('')}</select></small></span></label>
      <label><input type="radio" name="mpPace" value="async"><span><b>Take turns any time</b><small>Each player has <select id="mpHrs">${ASYNC_H.map(h => `<option value="${h}" ${h === 24 ? 'selected' : ''}>${h} hours</option>`).join('')}</select> for a turn; a bot plays if time runs out.</small></span></label></div>
      <p class="inc">Game</p><div class="opt"><label><input type="radio" name="mpWorld" value="open" checked><span><b>Open world</b><small>Fair start for every player.</small></span></label><label><input type="radio" name="mpWorld" value="story"><span><b>Historical start</b><small>Sides start as history had them: some much stronger than others.</small></span></label></div>
      <p class="inc">Difficulty of the computer powers <select id="mpDiff">${DIFF.map((d, i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>${d.n}</option>`).join('')}</select> · Length <select id="mpSeasons"><option value="16">16 seasons</option><option value="24" selected>24 seasons</option><option value="40">40 seasons</option></select></p>
      ${adult() ? '<div class="opt"><label><input type="checkbox" id="mpOpen"><span><b>Let random players join</b><small>Adults only. Leave unticked for friends with the code.</small></span></label></div>' : '<p class="inc">Your room is private: only people with the code can join.</p>'}`,
      [['Create room', async () => { const g = s => $(s) && $(s).value; const pace = document.querySelector('[name=mpPace]:checked').value;
        const o = { map: g('#mpMap'), side: g('#mpSide'), pace, diff: +g('#mpDiff'), world: document.querySelector('[name=mpWorld]:checked').value, seasons: +g('#mpSeasons'), turnSec: +g('#mpSec') || 120, turnHours: +g('#mpHrs') || 24, open: !!($('#mpOpen') && $('#mpOpen').checked) }; closeM();
        try { await create(o); } catch (e) { explain(e, 'create the room'); } }, 'pri'], ['Back', menu]]);
    $('#mpMap').onchange = () => { $('#mpSide').innerHTML = sideOpts($('#mpMap').value); };
  }
  function lobby() {
    const r = room, sc = SCEN[r.map], host = r.host === uid(), link = `${location.origin}${location.pathname}?room=${r.code}`;
    const seats = playableSides(sc).map(([k, v, t]) => { const s = r.seats[k]; const who = s ? (s.bot ? 'Bot player' : `${emblemSvg(s.emblem, 22)} ${esc(s.name)}${s.uid === r.host ? ' (host)' : ''}`) : '<span class="inc">Open</span>';
      return `<div class="dr"><span><b><i class="swatch" style="background:${v[1]}"></i>${v[0]}</b><br><small>${t}</small></span><span style="display:flex;gap:6px;align-items:center">${who}${!s ? `<button class="btn sm" data-seat="${k}">Sit here</button>` : ''}</span></div>`; }).join('');
    modal(`<p class="kick">Room ${r.code} · ${r.pace === 'live' ? `live, ${r.turnSec} s a turn` : `turns any time, ${r.turnHours} h each`} · ${r.open ? 'open to random adults' : 'private'}</p><h2>${sc.title}</h2>
      <div class="dr"><span>Invite code <b style="font-size:22px;letter-spacing:3px">${r.code}</b><br><small>Friends can enter it under Play online, or open the link.</small></span><span><button class="btn sm" data-share>Share link</button></span></div>
      ${seats}<p class="inc">${host ? 'Start when your friends have joined. Empty sides stay with the computer; you can also add bot players.' : 'Waiting for the host to start the game.'}</p>`,
      host ? [['Start game', () => start(false).catch(e => explain(e, 'start the game')), 'pri'], ['Add a bot player', addBot], ['Leave', () => { closeM(); leave(); }]] : [['Leave', () => { closeM(); leave(); }]]);
    $$('[data-seat]').forEach(b => b.onclick = () => changeSeat(b.dataset.seat));
    const sh = $('[data-share]'); if (sh) sh.onclick = async () => { const text = `Join my Shasan game: room ${r.code}`; try { if (navigator.share) await navigator.share({ title: 'Shasan: Rise of Empires', text, url: link }); else { await navigator.clipboard.writeText(`${text} ${link}`); toastMsg('Invite link copied.'); } } catch (e) { } };
  }
  function showOver() {
    if (!room || room.status !== 'over' || MP._shown === rid + room.ver) return; MP._shown = rid + room.ver;
    const w = room.winner, s = w && room.seats[w], mineWin = w && w === me;
    const why = { goal: 'reached their goal and claimed victory', last: 'is the last realm standing', seasons: 'had the highest score when the seasons ran out' }[room.reason] || 'won';
    modal(`<p class="kick">Room ${room.code} · game over</p><h2>${mineWin ? 'Victory!' : w ? `${fac(w)} wins` : 'Game over'}</h2><p>${w ? `${s && !s.bot ? esc(s.name) : 'A bot'} (${fac(w)}) ${why}.` : ''}</p>
      ${room.scores ? `<table class="bk">${Object.entries(room.scores).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td><i class="swatch" style="background:${col(k)}"></i>${fac(k)} · ${room.seats[k].bot ? 'bot' : esc(room.seats[k].name)}</td><td>${v}</td></tr>`).join('')}</table>` : ''}`,
      [['Main menu', () => { closeM(); stop(); leaveView(); }, 'pri']]);
  }
  /* the bar along the top of the map in an online game */
  function drawBar() {
    const b = $('#mpBar'); if (!b || !room || !inGame) return;
    const X = room.turnOf, s = room.seats[X] || {}, left = Math.max(0, room.deadline - Date.now());
    const t = room.pace === 'live' ? `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : left > 3600e3 ? `${Math.ceil(left / 3600e3)} h left` : `${Math.ceil(left / 60000)} min left`;
    const mineT = myTurn();
    b.innerHTML = `<span class="mpturn" style="border-color:${col(X)}"><i class="swatch" style="background:${col(X)}"></i>${room.status === 'over' ? 'Game over' : mineT ? '<b>Your turn</b>' : `${fac(X)}: ${s.bot ? 'bot playing' : esc(s.name || '')} thinking`} · ${t}</span>
      <button class="btn sm" data-mpsay>Say…</button><button class="btn sm" data-mpwho>Players</button>${me && room.seats[me] && room.seats[me].bot ? '<button class="btn sm pri" data-mprejoin>Take back my seat</button>' : ''}`;
    b.querySelector('[data-mpsay]').onclick = e => { e.stopPropagation(); sayMenu(); };
    b.querySelector('[data-mpwho]').onclick = e => { e.stopPropagation(); players(); };
    const rj = b.querySelector('[data-mprejoin]'); if (rj) rj.onclick = e => { e.stopPropagation(); rejoin(); };
    $('#game').classList.toggle('mpwait', !mineT);
    $('#endBtn').textContent = mineT ? 'End turn' : 'Waiting…';
  }
  function players() {
    const sc = scores();
    modal(`<p class="kick">Room ${room.code} · season ${C.turn} of ${room.seasons}</p><h2>Players</h2>${room.order.map(X => { const s = room.seats[X], forts = Object.values(C.nodes).filter(n => n.o === X).length;
      return `<div class="dr"><span><b><i class="swatch" style="background:${col(X)}"></i>${fac(X)}</b>${X === room.turnOf ? ' · <i>playing</i>' : ''}<br><small>${s.out ? 'defeated' : s.bot ? (s.left ? 'left: a bot plays' : 'bot player') : esc(s.name)} · ${forts} forts · score ${sc[X]}</small></span></div>`; }).join('')}`, [['Close', closeM]]);
  }
  function sayMenu() { modal('<h2>Say</h2><div class="cb" style="flex-wrap:wrap">' + PRESETS.map((p, i) => `<button class="btn sm" data-say="${i}">${p}</button>`).join('') + '</div>', [['Close', closeM]]); $$('[data-say]').forEach(b => b.onclick = () => { say(+b.dataset.say); closeM(); }); }
  function drawMsgs() {
    const box = $('#mpMsgs'); if (!box || !room) return;
    const recent = msgs.filter(m => Date.now() - (m.at || 0) < 20000).slice(-3);
    box.innerHTML = recent.map(m => `<div><i class="swatch" style="background:${col(m.seat)}"></i><b>${fac(m.seat)}:</b> ${PRESETS[m.m] || ''}</div>`).join('');
  }
  setInterval(() => { if (room && inGame) drawMsgs(); }, 3000);
  function notify() { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') try { new Notification('Shasan: your turn', { body: `Room ${room.code}` }); } catch (e) { } toastMsg('Your turn!'); }
  function toastMsg(m) { const t = $('#toast'); if (!t) return; t.innerHTML = `<div>${m}</div>`; t.hidden = false; clearTimeout(MP._tt); MP._tt = setTimeout(() => { t.hidden = true; }, 4000); }

  /* while it isn't your turn you can look around, but not give orders */
  const VIEW_OK = '.node, [data-m], [data-tab], [data-c="close"], [data-c="look"], [data-pop], [data-pc], .psec > h5, #side, #sideTog, .zoom, #legend, #mpBar, #mbox, #modal, .battle, #toast, #map';
  document.addEventListener('click', e => {
    if (!room || !inGame || room.status !== 'playing' || myTurn() || $('#game').hidden) return;
    const t = e.target; if (!t.closest || !t.closest('#game')) return;
    if (t.closest('#endBtn') || (t.closest('#ctx, #pop') && t.closest('button:not([data-m]):not([data-tab]):not([data-c="close"]):not([data-c="look"]):not([data-pc])') && !t.closest('.psec > h5'))) { e.stopPropagation(); e.preventDefault(); toastMsg('Wait for your turn.'); return; }
    if (!t.closest(VIEW_OK)) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  return {
    PRESETS, menu, join, random, leave, claim, endTurn: endMyTurn, detach() { stop(); room = null; rid = null; C = null; viewVer = -1; inGame = false; MPH = new Set(); MP.ui(false); if (S && S.mp) S = null; }, active: () => !!(room && inGame), myTurn,
    ui(on) { const g = $('#game'); g.classList.toggle('mp', !!on); if (!on) { g.classList.remove('mpwait'); $('#endBtn').textContent = 'End season'; } },
    roomCode: () => room && room.code, _pickSide: pickSide,
    _create: create, _start: start, _addBot: addBot, _say: say, _buildWorld: buildWorld,
    _debug: () => ({ room, me, ver, C, busy, inGame, viewVer })
  };
})();

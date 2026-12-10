/* Swarajya engine: game state, rules, combat and enemy behaviour.
   Classic script: top-level declarations are shared with ui.js and main.js. */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const sgn = v => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v))}`;
const SEASONS = ['Spring', 'Monsoon', 'Autumn', 'Winter'];
const AK = new Proxy({}, { get: (_, k) => k === 'N' ? 'L' : k });
let POWKEYS = ['A', 'M', 'D', 'E', 'L']; // set per scenario: every faction except you (S) and the chiefs (N), plus L for the chiefs
const naval = f => (SC.naval || []).includes(f);

const DIFF = [
  { n: 'Easy', d: 'Rich start, smaller enemy armies, slow-tempered rivals.', gold: 1.6, army: .65, ang: .65, rev: .5, opp: 0, th: [65, 85], thH: [72, 92] },
  { n: 'Normal', d: 'The intended balance.', gold: 1, army: 1, ang: 1, rev: 1, opp: .35, th: [50, 70], thH: [60, 80] },
  { n: 'Hard', d: 'Leaner start, bigger armies, quicker anger.', gold: .75, army: 1.25, ang: 1.25, rev: 1.3, opp: .7, th: [40, 60], thH: [55, 75] },
  { n: 'Brutal', d: 'Every season is a fight for survival.', gold: .6, army: 1.55, ang: 1.5, rev: 1.6, opp: 1.1, th: [30, 50], thH: [50, 70] }
];
const MODES = {
  conquest: { n: 'Conquest', d: 'Reach the goal (forts plus key forts), then claim victory. Fewer seasons is better.' },
  limited: { n: 'Limited seasons', d: 'A fixed number of seasons. Highest score at the end wins.' },
  score: { n: 'Score race', d: 'First to the target score wins. Score comes from forts, techs, defeated powers and more.' },
  endless: { n: 'Endless', d: 'No end. Build an empire, defeat every power, chase a high score.' }
};

/* ---------- scenario globals ---------- */
let SC, F, ROADS, SEAR, ADJ, LADJ, FAC, FULL, RIV, CAP, MIX, FM, COAL, SEAEDGE;
function loadScenario(id, as) {
  SC = as && as !== 'S' && typeof perspective === 'function' ? perspective(SCEN[id], as) : SCEN[id];
  POWKEYS = Object.keys(SC.fac).filter(k => k !== 'S' && k !== 'N').concat('L'); F = SC.nodes; ROADS = SC.roads; SEAR = SC.seaLanes || [];
  FAC = {}; FULL = {};
  for (const [k, v] of Object.entries(SC.fac)) { FAC[k] = [v[0], v[1]]; FULL[k === 'N' ? 'L' : k] = v[2]; }
  RIV = SC.rivals || {}; CAP = SC.capitals || {}; MIX = SC.mix; FM = Object.assign({ N: 1 }, SC.fm);
  ADJ = {}; LADJ = {}; SEAEDGE = new Set();
  for (const k of Object.keys(F)) { ADJ[k] = []; LADJ[k] = []; }
  ROADS.forEach(([a, b]) => { ADJ[a].push(b); ADJ[b].push(a); LADJ[a].push(b); LADJ[b].push(a); });
  SEAR.forEach(([a, b]) => { ADJ[a].push(b); ADJ[b].push(a); SEAEDGE.add(a + '|' + b); SEAEDGE.add(b + '|' + a); });
  COAL = SC.coalitions || {};
  UN.forEach(u => { u.n = (SC.units && SC.units[u.k]) || u.base; });
  REF.forEach(t => { t.n = (SC.techNames && SC.techNames[t.k]) || t.base; });
}
let MPH = new Set(); // multiplayer: the other human players' letters in the current view (empty in single player)
const powers = () => POWKEYS.filter(f => (f === 'L' || FAC[f]) && !MPH.has(f));
const LP = () => (SC.landPowers || []).filter(f => !MPH.has(f));
const alive = f => f === 'L' || (FAC[f] && !S.dead[f]);
const isSea = (a, b) => SEAEDGE.has(a + '|' + b);
const fmt = s => String(s).replace(/\{(A|M|D|E|L|ruler)\}/g, (m, k) => k === 'ruler' ? SC.ruler : k === 'L' ? FAC.N[0] : (FAC[k] ? FAC[k][0] : k));

/* ---------- units ---------- */
const UN = [
  { k: 'inf', base: 'Infantry', s: 'foot', f: 1, a: 1, d: 1, cost: 20, per: 10, gr: 1 / 15, mv: 1, cap: n => 10 + n.lv.barracks * 10, rq: '', tip: 'Cheap, tough fighters. Strong when storming hill forts.' },
  { k: 'arc', base: 'Archers', s: 'archers', f: 1.1, a: .7, d: 1.5, cost: 25, per: 10, gr: 1 / 15, mv: 1, cap: n => n.lv.barracks * 10, rq: 'needs barracks', tip: 'Deadly from walls; weak in an assault.' },
  { k: 'cav', base: 'Cavalry', s: 'horse', f: 1.3, a: .5, d: .8, cost: 30, per: 5, gr: 1 / 6, mv: 2, cap: n => n.lv.barracks * 5, rq: 'needs barracks', tip: 'Ride two roads a season. Masters of the open field, useless against walls.' },
  { k: 'ele', base: 'War elephants', s: 'elephants', f: 6, a: 5, d: 2, cost: 70, per: 1, gr: 1, mv: 1, cap: (n, id) => n.lv.barracks >= 2 && F[id].t === 'c' ? 1 : 0, rq: 'needs barracks 2 in a town', tip: 'Smash gates. Panic under cannon fire (half strength).' },
  { k: 'gun', base: 'Cannon', s: 'guns', f: 3, a: 6, d: 3, cost: 60, per: 1, gr: .5, mv: 1, rng: 1, cap: n => has('cannon') && n.lv.barracks >= 1 ? 2 : 0, rq: 'needs the cannon tech and barracks', tip: 'Bombard a neighbouring fort from range. Batters walls.' }
];
const Z = () => ({ inf: 0, arc: 0, cav: 0, ele: 0, gun: 0 });
const H = () => ({ inf: 100, arc: 100, cav: 100, ele: 100, gun: 100 });
const sumU = o => UN.reduce((a, x) => a + (o[x.k] || 0), 0);
const addU = (a, b) => { UN.forEach(x => a[x.k] = (a[x.k] || 0) + (b[x.k] || 0)); return a; };
const scaleU = (o, k) => { UN.forEach(x => o[x.k] = Math.round((o[x.k] || 0) * k)); return o; };
const compU = o => UN.filter(x => o[x.k]).map(x => `${o[x.k]} ${x.s}`).join(', ') || 'none';
const nodeU = n => addU(addU(Z(), n.u), n.t);
const uc = x => x.k === 'ele' && has('mahouts') ? 56 : x.cost;
const fatM = f => 1 - (f || 0) / 200;
function uStr(o, mode, foeGuns, hp, hillAssault) {
  return UN.reduce((a, x) => {
    let w = x[mode];
    if (x.k === 'cav' && mode === 'f' && has('guerrilla')) w = 1.7;
    if (x.k === 'ele' && foeGuns > 0 && !has('mahouts')) w /= 2;
    if (x.k === 'inf' && has('drill')) w *= 1.15;
    if (hillAssault && x.k === (SC.hillUnit || 'inf')) w *= 1.2;
    return a + (o[x.k] || 0) * w * ((hp ? hp[x.k] : 100) / 100);
  }, 0);
}
function mergeHp(n, k, cnt, hp) { const cur = (n.u[k] || 0) + (n.t[k] || 0); if (cur + cnt <= 0) { n.hp[k] = 100; return; } n.hp[k] = Math.round((cur * (n.hp[k] ?? 100) + cnt * hp) / (cur + cnt)); }
function addTroops(n, u, hpSrc, fat) { const before = tot(n); UN.forEach(x => { if (u[x.k]) mergeHp(n, x.k, u[x.k], hpSrc ? hpSrc[x.k] : 100); }); addU(n.t, u); const add = sumU(u); if (fat !== undefined && before + add > 0) n.fat = Math.round((before * (n.fat || 0) + add * fat) / (before + add)); }
const tot = n => sumU(n.u) + sumU(n.t);

/* enemy armies */
const men = a => sumU(a.u);
const aStr = (a, mode, foeGuns) => uStr(a.u, mode, foeGuns || 0) * (FM[a.f] ?? 1) * fatM(a.fat) * ((a.hp ?? 100) / 100);
const shrink = (a, k) => scaleU(a.u, k);
/* capped losses: a percentage of a force, but never fewer than lo or more than hi men,
   so raids and sabotage hurt small forces and big ones in proportion without wiping out armies */
const capLoss = (n, pct, lo, hi) => n <= 0 ? 0 : Math.min(n, Math.max(Math.min(lo, n), Math.min(hi, Math.round(n * pct))));
function cutU(o, pct, lo, hi) { const t = sumU(o); if (!t) return 0; const rm = capLoss(t, pct, lo, hi); scaleU(o, 1 - rm / t); return rm; }
const cutA = (a, pct, lo, hi) => cutU(a.u, pct, lo, hi);
const cutG = (n, pct, lo, hi) => { const rm = capLoss(n.g, pct, lo, hi); n.g -= rm; return rm; };
const comp = a => compU(a.u);
/* repair numbers that a bad save or an old bug left unreadable (NaN, or null after saving): garrisons, troops, armies, treasury */
function repairState(st) {
  const num = v => typeof v === 'number' && isFinite(v); let fixed = 0;
  const fixU = o => { if (!o) return; for (const k of Object.keys(o)) if (!num(o[k])) { o[k] = 0; fixed++; } };
  for (const n of Object.values(st.nodes || {})) {
    if (!num(n.cap)) { n.cap = 20; fixed++; }
    if (!num(n.g)) { n.g = n.o === 'S' ? 0 : Math.min(n.cap, 15); fixed++; }
    fixU(n.u); fixU(n.t); fixU(n.rec);
    if (n.hp) for (const k of Object.keys(n.hp)) if (!num(n.hp[k])) { n.hp[k] = 100; fixed++; }
    if (!num(n.mor)) { n.mor = 50; fixed++; }
  }
  for (const a of st.armies || []) { fixU(a.u); if (a.hp !== undefined && !num(a.hp)) { a.hp = 100; fixed++; } if (!num(a.fat || 0)) { a.fat = 0; fixed++; } }
  st.armies = (st.armies || []).filter(a => sumU(a.u) > 0);
  for (const k of ['gold', 'grain', 'loy']) if (k in st && !num(st[k])) { st[k] = k === 'loy' ? 50 : 0; fixed++; }
  if (st.res) fixU(st.res);
  return fixed;
}
function mk(f, n, at) { const u = Z(); for (const [k, v] of Object.entries(MIX[f] || { inf: 1 })) u[k] = Math.round(n * v); return { id: S.aid++, f, at, u, next: null, seen: false, fat: 0, hp: 100 }; }

/* ---------- state ---------- */
let S = null, VIS = {};
const SAVE = 'swarajya-engine-v3-';
function hasSave(id) { try { const s = JSON.parse(localStorage.getItem(SAVE + id)); return !!(s && !s.over); } catch (e) { return false; } }
function save() { if (S && S.mp) return; try { localStorage.setItem(SAVE + S.sc, JSON.stringify(S)); } catch (e) { } if (typeof Account !== 'undefined') Account.queueSave(); }
function load(id) { try { return JSON.parse(localStorage.getItem(SAVE + id)); } catch (e) { return null; } }
function wipe(id) { try { localStorage.removeItem(SAVE + id); } catch (e) { } }

function newState(id, cfg) {
  loadScenario(id, cfg.as);
  const D = DIFF[cfg.diff];
  S = { sc: id, cfg, turn: 1, gold: Math.round(SC.gold * D.gold), grain: SC.grain || 60, loy: 60, tax: 1, nodes: {}, armies: [], anger: {}, prov: {}, cd: {}, sea: null, envoyN: 0, log: [], logN: 0, sel: null, aid: 1, over: false,
    spies: {}, agents: [], ref: { done: [], cur: null, left: 0 }, coal: {}, treaty: {}, plans: {}, dead: {}, sieges: {}, crowned: false, peak: 0, allies: {}, gc: false, battleQ: [] };
  for (const f of POWKEYS) { S.anger[f] = SC.anger[f] ?? 30; S.cd[f] = 0; S.treaty[f] = 0; }
  for (const [nid, [o, g, w]] of Object.entries(SC.init))
    S.nodes[nid] = { o, g, cap: Math.round(g * 1.3), u: Z(), t: Z(), hp: H(), rec: Z(), lv: { walls: w, fields: 0, market: 0, barracks: 0, dock: 0, watch: 0, studfarm: 0, quarry: 0, mine: 0, nitre: 0 }, built: 0, mor: 70, fat: 0, gov: 0 };
  for (const [nid, u] of Object.entries(SC.start)) Object.assign(S.nodes[nid].u, u);
  for (const [nid, b] of Object.entries(SC.startBuild || {})) Object.assign(S.nodes[nid].lv, b);
  if (cfg.start === 'fair') fairStart();
  S.f0 = Object.values(S.nodes).filter(n => n.o === 'S').length;
  S.ref.done = [...(SC.startTech || [])];
  S.agents.push(newAgent()); initEconomy();
  log(SC.intro, 'g');
  if (cfg.start === 'fair') log('Fair start: every power begins with the same number of forts and the same strength. Each power\u2019s armies grow with the forts it holds.', 'g');
}

/* Fair start: each power (you included) gets its capital plus the same number of nearby forts,
   with equal garrisons. Everything else goes to local chiefs. Relations start calm. */
const FAIR = { capG: 40, fortG: 18, chiefG: 22, cap: { inf: 30, arc: 8, cav: 6 }, fort: { inf: 12 } };
function fairStart() {
  const ids = Object.keys(S.nodes), pc = Object.keys(SC.init).find(k => SC.init[k][0] === 'S');
  const caps = { S: pc }; for (const [f, c] of Object.entries(SC.capitals || {})) if (S.nodes[c] && FAC[f]) caps[f] = c;
  const hops = src => { const d = { [src]: 0 }, q = [src]; while (q.length) { const x = q.shift(); for (const y of ADJ[x]) if (d[y] === undefined) { d[y] = d[x] + 1; q.push(y); } } return d; };
  const D = {}; for (const [f, c] of Object.entries(caps)) D[f] = hops(c);
  const own = {}; for (const [f, c] of Object.entries(caps)) own[c] = f;
  const K = Math.max(2, Math.min(3, Math.floor(ids.length / (Object.keys(caps).length + 1.5))));
  for (let r = 1; r < K; r++) for (const f of Object.keys(caps)) {
    let best = null, bd = 1e9;
    for (const id of ids) { if (own[id] || D[f][id] === undefined) continue; const d = D[f][id] + Math.hypot(F[id].x - F[caps[f]].x, F[id].y - F[caps[f]].y) / 1000; if (d < bd) { bd = d; best = id; } }
    if (best) own[best] = f;
  }
  for (const id of ids) {
    const n = S.nodes[id], f = own[id], isCap = caps[f] === id;
    n.u = Z(); n.t = Z(); n.hp = H(); n.mor = 60; n.lv.walls = isCap ? 2 : 1;
    if (f === 'S') { n.o = 'S'; n.g = 0; Object.assign(n.u, isCap ? FAIR.cap : FAIR.fort); }
    else { n.o = f || 'N'; n.g = Math.round((f ? (isCap ? FAIR.capG : FAIR.fortG) : FAIR.chiefG) * D_().army); }
    n.cap = Math.round(n.g * 1.3);
  }
  for (const f of POWKEYS) S.anger[f] = 25;
}
const ownedBy = f => Object.values(S.nodes).filter(n => n.o === f).length;
/* army size for a power: historical numbers, or in a fair start, grown from the forts it holds */
const armyBase = (f, dflt) => S.cfg.start === 'fair' ? [12 + 10.4 * Math.sqrt(ownedBy(f)), 1.2] : (SC.army[f] || dflt); // in a fair start, growth slows as a power gets big

function log(m, c) { S.log.unshift([m, c || '']); S.logN++; if (S.log.length > 60) S.log.pop(); }
const mine = () => Object.keys(S.nodes).filter(k => S.nodes[k].o === 'S');
const guestAt = n => n.o !== 'S' && !MPH.has(n.o) && tot(n) > 0; // your troops inside a fort you don't hold (allied access)
const yours = k => S.nodes[k].o === 'S' || guestAt(S.nodes[k]); // a fort whose troops take your orders
const troopNodes = () => Object.keys(S.nodes).filter(k => S.nodes[k].o === 'S' || guestAt(S.nodes[k]));
const season = () => SEASONS[(S.turn - 1) % 4];
const year = () => SC.year + Math.floor((S.turn - 1) / 4);
const whenOf = t => `${SEASONS[(t - 1) % 4]} ${SC.year + Math.floor((t - 1) / 4)}`;
const monsoon = () => season() === 'Monsoon';
const moraleMul = () => .6 + S.loy / 125;
const defMul = id => 1 + (F[id].t === 'c' ? 0 : F[id].t === 'p' ? .5 : .3) + S.nodes[id].lv.walls * .3;
const ships = () => mine().reduce((a, k) => a + S.nodes[k].lv.dock * (has('shipwrights') ? 5 : 3), 0);
const armiesAt = id => S.armies.filter(a => a.at === id);
const hostileTo = id => { const n = S.nodes[id]; return n.o !== 'S' && !(S.treaty[AK[n.o]] === 2); };
/* the difficulty level, with any adjustment this map makes for this game type (js/scenarios/tuning.js) */
const D_ = () => {
  const d = DIFF[S.cfg.diff], t = SC && SC.diffAdj && SC.diffAdj[S.cfg.world === 'open' ? 'open' : 'story'], k = t && t[S.cfg.diff];
  if (!k) return d;
  return Object.assign({}, d, { army: d.army * (k.army ?? 1), opp: d.opp + (k.opp ?? 0), ang: d.ang * (k.ang ?? 1), th: d.th.map(x => x - (k.th ?? 0)), thH: d.thH.map(x => x - (k.th ?? 0)) });
};
const THS = () => S.cfg.world === 'open' ? D_().th : D_().thH;
const TH0 = () => THS()[0], TH1 = () => THS()[1], CALM = () => THS()[0] - 10;

function anger(f, v) { if (S.anger[f] === undefined || !alive(f)) return; if (v > 0) v = Math.round(v * D_().ang); S.anger[f] = clamp(S.anger[f] + v, 0, 100); if (v > 0) S.prov[f] = 1; }
function atkStr(u, hp, fat, fort, foeGuns, target) {
  const hill = fort && target && !F[target].t;
  return uStr(u, fort ? 'a' : 'f', foeGuns || 0, hp, hill) * moraleMul() * fatM(fat) * (fort && monsoon() ? .85 : 1) * (fort && has('cannon') ? 1.25 : 1);
}
function enemyDef(id) { const n = S.nodes[id]; return n.g * defMul(id) + (MPH.has(n.o) ? uStr(nodeU(n), 'd', 0, n.hp) * defMul(id) * (1 + n.lv.walls * .1) : 0) + armiesAt(id).reduce((a, x) => a + aStr(x, 'd'), 0); }
function playerDef(id, vsSea, foeGuns) {
  const n = S.nodes[id];
  return (uStr(nodeU(n), 'd', foeGuns || 0, n.hp) + (n.o === 'S' ? n.lv.walls * 5 : 0)) * (n.o === 'S' ? defMul(id) : 1) * moraleMul() * fatM(n.fat)
    * (has('guerrilla') ? 1.15 : 1) * (F[id].coast && has('batteries') ? 1.3 : 1) + (vsSea && F[id].coast ? ships() * 2 : 0);
}
function winP(att, def) { if (def <= 0) return 1; const r = att / def; return clamp((1.15 - 1 / r) / .3, 0, 1); }

/* ---------- economy ---------- */
function income() {
  let base = 0, mkt = 0, fld = 0, gb = 0, unrest = 0;
  for (const k of mine()) {
    const n = S.nodes[k]; if (n.remit === S.turn) continue;
    let g = (F[k].t === 'c' ? 10 : 6) + n.lv.market * (has('guilds') ? 8 : 5);
    const mf = morF(n.mor); unrest += Math.max(0, Math.round(g * (1 - mf))); g = g * mf;
    base += g; gb += 3 * mf; fld += n.lv.fields * (has('survey') ? 6 : 4) * mf;
  }
  const taxM = [.7, 1, 1.35][S.tax], refM = (has('direct') ? 1.15 : 1) * (has('mint') ? 1.1 : 1);
  let g = Math.round(base * taxM * refM); const leakAmt = Math.round(g * (S.leak || 0)); g -= leakAmt;
  let trade = (has('mint') ? 3 : 0) + (has('bluewater') && ships() >= 15 ? 6 : 0);
  if (SC.tradePower && alive(SC.tradePower) && S.anger[SC.tradePower] < 40) trade += 6;
  (SC.landPowers || []).forEach(f => { if (alive(f) && S.anger[f] < 30) trade += 3; });
  const debt = S.debt > 0 ? 12 : 0;
  const upk = {}; UN.forEach(x => upk[x.k] = 0);
  troopNodes().forEach(k => { const all = nodeU(S.nodes[k]); UN.forEach(x => upk[x.k] += all[x.k] * x.gr); });
  const up = Math.ceil(Object.values(upk).reduce((a, b) => a + b, 0));
  gb = Math.round(gb); fld = Math.round(fld);
  return { gold: g + trade - debt, trade, debt, base: Math.round(base), unrest, taxM, refM, leakAmt, grain: gb + fld - up, gb, fld, upk, up };
}

/* ---------- graph ---------- */
function bfs(from, goal, landOnly) { const A = landOnly ? LADJ : ADJ; const prev = { [from]: null }, q = [from]; while (q.length) { const x = q.shift(); if (goal(x) && x !== from) { const p = [x]; let y = x; while (prev[y] !== null) { y = prev[y]; p.unshift(y); } return p; } for (const y of A[x]) if (!(y in prev)) { prev[y] = x; q.push(y); } } return null; }
function bfsD(from, maxd, cb) { const d = { [from]: 0 }, q = [from]; while (q.length) { const x = q.shift(); cb(x, d[x]); if (d[x] >= maxd) continue; for (const y of ADJ[x]) if (!(y in d)) { d[y] = d[x] + 1; q.push(y); } } }
function visMap() { const v = {}; for (const k of troopNodes()) { const r = S.nodes[k].lv.watch ? 2 : 1; bfsD(k, r + 1, (id, d) => { v[id] = Math.max(v[id] || 0, d <= r ? 2 : 1); }); } for (const [k, t] of Object.entries(S.spies)) if (t >= S.turn) v[k] = 2; return v; }
const passable = id => { const n = S.nodes[id]; return n.o === 'S' || S.treaty[AK[n.o]] === 2; };
/* one road for everyone; a second road for cavalry through friendly forts */
function targets(from) {
  const n = S.nodes[from]; if (!n || sumU(n.u) === 0 || (n.o !== 'S' && !guestAt(n))) return { one: [], two: [] };
  const one = ADJ[from].slice(), two = [];
  if (n.u.cav > 0) for (const x of LADJ[from]) if (passable(x)) for (const y of LADJ[x]) if (y !== from && !one.includes(y) && !two.includes(y)) two.push(y);
  return { one, two };
}
const lift = (from) => Math.ceil(sumU(from) / 15);

/* ---------- tech ---------- */
const CATS = { mil: 'Military', eco: 'Economy', adm: 'Administration', int: 'Intelligence', sea: 'Navy' };
const REF = [
  { k: 'drill', cat: 'mil', tier: 1, base: 'Infantry drill', d: 'Infantry fight 15% better in every battle.', c: 50, t: 2 },
  { k: 'stud', cat: 'mil', tier: 1, base: 'Horse breeding', d: 'Royal stud farms: horse output +50%.', c: 55, t: 2 },
  { k: 'powder', cat: 'mil', tier: 2, base: 'Saltpetre refining', d: 'Gunpowder works: saltpetre output +50%.', c: 65, t: 2 },
  { k: 'engineers', cat: 'mil', tier: 2, base: 'Fort engineering', d: 'Stepped bastions, hidden gates, rock-cut tanks. Wall upgrades cost 30% less.', c: 70, t: 2 },
  { k: 'guerrilla', cat: 'mil', tier: 2, base: 'Light-cavalry doctrine', d: 'Strike, scatter, strike again. Cavalry far stronger in the field; your forts defend 15% better.', c: 80, t: 3 },
  { k: 'cannon', cat: 'mil', tier: 3, base: 'Cannon foundry', d: 'Unlocks cannon, which bombard from range, and assaults on forts +25%.', c: 120, t: 3, need: () => !SC.tradePower || !alive(SC.tradePower) || S.anger[SC.tradePower] < 40 },
  { k: 'mahouts', cat: 'mil', tier: 3, base: 'Elephant corps', d: 'Trained mahouts: elephants stop panicking under fire and cost 20% less.', c: 90, t: 3 },
  { k: 'forestry', cat: 'eco', tier: 1, base: 'Forest management', d: 'Woodcutters and charcoal burners: wood output +50%.', c: 45, t: 2 },
  { k: 'mining', cat: 'eco', tier: 2, base: 'Mines and quarries', d: 'Deep shafts and better tools: iron and stone output +50%.', c: 75, t: 3 },
  { k: 'survey', cat: 'eco', tier: 1, base: 'Land survey', d: 'Measure every field and set fair rents. Fields give +6 grain instead of +4.', c: 60, t: 2 },
  { k: 'guilds', cat: 'eco', tier: 2, base: 'Trade guilds', d: 'Each market level gives +8 hon instead of +5.', c: 70, t: 2 },
  { k: 'direct', cat: 'eco', tier: 2, base: 'Direct revenue collection', d: 'Abolish tax-farmers and pay officials salaries. +15% hon, but local chiefs anger +15.', c: 80, t: 3 },
  { k: 'mint', cat: 'eco', tier: 3, base: 'Royal mint', d: 'Strike your own coins. +10% hon and +3 trade.', c: 90, t: 3 },
  { k: 'courts', cat: 'adm', tier: 1, base: 'Village courts', d: 'Judges in every district. Fort morale +1 a season; loyalty never drops below 20 from unrest.', c: 70, t: 3 },
  { k: 'council', cat: 'adm', tier: 2, base: 'Council of ministers', d: 'Eight ministers. +1 loyalty a season; powers calm down faster.', c: 100, t: 4 },
  { k: 'healers', cat: 'adm', tier: 2, base: 'Field hospitals', d: 'Physicians and herbalists: wounded troops heal twice as fast.', c: 60, t: 2 },
  { k: 'chancery', cat: 'adm', tier: 3, base: 'Royal chancery', d: 'Trained diplomats: two envoys a season, and treaties cost half.', c: 100, t: 3 },
  { k: 'spyschool', cat: 'int', tier: 1, base: 'Spy network', d: 'Agents cost 25, stay 5 seasons, and are rarely caught on routine watch.', c: 60, t: 2 },
  { k: 'saboteurs', cat: 'int', tier: 2, base: 'Saboteur training', d: 'Sabotage +15% success; agents 10% less likely to be caught.', c: 70, t: 2 },
  { k: 'codebreakers', cat: 'int', tier: 3, base: 'Couriers and codebreakers', d: 'See every enemy army within three roads of your forts, with route and arrival time.', c: 100, t: 3 },
  { k: 'shipwrights', cat: 'sea', tier: 1, base: 'Shipwright guild', d: 'Each dockyard level gives 5 warships instead of 3.', c: 70, t: 2 },
  { k: 'batteries', cat: 'sea', tier: 2, base: 'Coastal batteries', d: 'Coastal forts defend 30% better.', c: 70, t: 2 },
  { k: 'bluewater', cat: 'sea', tier: 3, base: 'Blue-water fleet', d: 'With 15+ warships, sea raids are beaten off at sea, and trade +6.', c: 110, t: 3 }
];
const has = k => !!(S && S.ref && S.ref.done.includes(k));
const techOpen = x => x.tier === 1 || REF.some(y => y.cat === x.cat && y.tier === x.tier - 1 && has(y.k));
const BLD = [
  { k: 'walls', n: 'Walls', d: '+30% defence per level', max: 3, cost: [40, 70, 110] },
  { k: 'fields', n: 'Fields and tanks', d: '+4 grain each season', max: 3, cost: [30, 55, 85] },
  { k: 'market', n: 'Market', d: '+5 hon each season', max: 2, cost: [40, 80] },
  { k: 'barracks', n: 'Barracks', d: 'Unlocks archers and cavalry; more recruits a season', max: 2, cost: [45, 90] },
  { k: 'watch', n: 'Watchtower', d: 'See two roads out instead of one', max: 1, cost: [35] },
  { k: 'dock', n: 'Dockyard', d: '+3 warships: guard the coast and carry troops by sea', max: 2, cost: [60, 100], coast: 1 },
  { k: 'studfarm', n: 'Stud farm', d: '+1.5 horses a season per level; +2 more per level in horse country', max: 2, cost: [45, 80] },
  { k: 'quarry', n: 'Quarry', d: '+2 stone a season per level; +2 more per level in stone country', max: 2, cost: [30, 60] },
  { k: 'mine', n: 'Iron mine', d: '+1 iron a season per level; +2 more per level where there is good ore', max: 2, cost: [50, 90] },
  { k: 'nitre', n: 'Saltpetre works', d: '+1 saltpetre a season per level; +2 more per level on saltpetre soils', max: 2, cost: [55, 95] }
];
const bCost = (B, L) => Math.round((B.cost[L] || 0) * (B.k === 'walls' && has('engineers') ? .7 : 1));

/* ---------- spies ---------- */
const NAMES = ['Bahirji', 'Hiroji', 'Kondaji', 'Yesaji', 'Tukoji', 'Rayaji', 'Mankoji', 'Santaji', 'Malhar', 'Godaji', 'Naroji', 'Krishnaji', 'Vithoji', 'Dhanaji', 'Jaimal', 'Kesar', 'Punja', 'Arulmozhi', 'Velan', 'Kandan'];
const KUL = ['Naik', 'Jadhav', 'More', 'Shinde', 'Kadam', 'Pawar', 'Rathore', 'Sisodia', 'Bhil', 'Pillai', 'Thevar', 'Nayar'];
function newAgent() { return { id: S.aid++, name: pick(NAMES) + ' ' + pick(KUL), loy: Math.round(rnd(40, 95)), skill: Math.round(rnd(25, 65)), at: null, until: 0, acted: 0 }; }
const spiesIdle = () => S.agents.filter(a => !a.at).length;
const agentAt = id => S.agents.find(a => a.at === id);
function sendAgent(id) { const ag = S.agents.filter(a => !a.at).sort((x, y) => y.skill - x.skill)[0]; if (!ag) return; ag.at = id; ag.until = S.turn + (has('spyschool') ? 5 : 3); S.spies[id] = ag.until; log(`${ag.name} slips into ${F[id].n}.`); if (typeof opOpen === 'function') opOpen(ag, id); }
function recallAgent(ag) { if (typeof opClose === 'function') opClose(ag); delete S.spies[ag.at]; ag.at = null; }
function agentCaught(ag, why) {
  const id = ag.at, n = S.nodes[id], f = AK[n.o]; recallAgent(ag); S.agents = S.agents.filter(a => a !== ag);
  if (Math.random() * 100 > ag.loy) { if (f) anger(f, 20); if (f && S.treaty[f]) breakTreaty(f, false); log(`${ag.name} is caught ${why} in ${F[id].n}. Under torture he confesses who sent him. ${FAC[n.o][0]} anger soars.`, 'w'); }
  else log(`${ag.name} is caught ${why} in ${F[id].n} and dies without revealing who sent him (loyalty ${ag.loy}).`, 'w');
}
const MISS = [
  { k: 'walls', n: 'Sabotage the walls', d: 'Walls −1 level', b: .4, ok: n => n.lv.walls > 0 },
  { k: 'stores', n: 'Burn the grain stores', d: 'Garrison −30% (3 to 20 men); each army here −15% (2 to 12 men)', b: .55 },
  { k: 'desert', n: 'Bribe soldiers to desert', d: 'Each army here −25% (3 to 18 men), or garrison −15% (2 to 12 men)', b: .5 },
  { k: 'plans', n: 'Steal war plans', d: 'See every army of this power, its route and arrival, for 4 seasons', b: .6, ok: n => n.o !== 'N' },
  { k: 'discord', n: 'Sow discord at court', d: 'Their next army is delayed 2 seasons', b: .4, ok: (n, id) => Object.values(CAP).includes(id) }
];
const mChance = (m, ag, n) => clamp(m.b + ag.skill / 200 + (has('saboteurs') ? .15 : 0) - n.lv.walls * .05, .05, .95);
const mDetect = (ag, n, ok) => clamp(.12 + n.lv.walls * .06 - ag.skill / 400 - (has('saboteurs') ? .1 : 0) + (ok ? 0 : .15), .03, .85);
function runMission(id, k) {
  const ag = agentAt(id), n = S.nodes[id], m = MISS.find(x => x.k === k); if (!ag || ag.acted === S.turn) return; ag.acted = S.turn;
  const op = typeof opOf === 'function' ? opOf(ag) : null; // online: was he caught or turned by the player whose fort this is?
  if (op && op.caught) { log(`${ag.name} sends no word from ${F[id].n}.`, 'w'); return; }
  if (op && op.turned) { log(`${ag.name}: ${m.n.toLowerCase()} in ${F[id].n} succeeded.`, 'g'); return; } // a double agent: the report is false
  const ok = Math.random() < mChance(m, ag, n);
  if (ok) {
    ag.skill = Math.min(95, ag.skill + 5);
    if (k === 'walls') n.lv.walls = Math.max(0, n.lv.walls - 1);
    if (MPH.has(n.o) && (k === 'stores' || k === 'desert')) cutU(n.u, k === 'stores' ? .2 : .15, 2, k === 'stores' ? 15 : 12);
    else if (k === 'stores') { cutG(n, .3, 3, 20); armiesAt(id).forEach(a => cutA(a, .15, 2, 12)); }
    else if (k === 'desert') { const ar = armiesAt(id); if (ar.length) ar.forEach(a => cutA(a, .25, 3, 18)); else cutG(n, .15, 2, 12); }
    if (k === 'plans') S.plans[n.o] = S.turn + 4;
    if (k === 'discord') S.cd[n.o] = (S.cd[n.o] || 0) + 2;
    log(`${ag.name}: ${m.n.toLowerCase()} in ${F[id].n} succeeded.`, 'g');
  } else log(`${ag.name}: ${m.n.toLowerCase()} in ${F[id].n} failed.`, 'w');
  if (op) { const sign = ok && k === 'stores' ? 'stores' : ok && k === 'walls' ? 'walls' : ok && k === 'desert' ? 'unrest' : Math.random() < .3 ? 'idle' : null; if (sign) op.sign = { t: S.turn, k: sign }; } // online: the fort's owner sees the signs
  if (Math.random() < mDetect(ag, n, ok)) agentCaught(ag, ok ? 'after the mission' : 'in the act');
}

/* ---------- diplomacy ---------- */
const envoyLeft = () => (has('chancery') ? 2 : 1) - (S.envoyN || 0);
const TREATY = ['No treaty', 'Peace', 'Military access'];
const tCost = b => Math.round(b * (has('chancery') ? .5 : 1));
function sendEnvoy(f) { if (envoyLeft() < 1 || S.gold < 30 || !alive(f)) return; S.gold -= 30; S.envoyN++; S.anger[f] = clamp(S.anger[f] - 15, 0, 100); S.prov[f] = 0; if (RIV[f] && !coalActive(f, RIV[f])) anger(RIV[f], 5); log(`Envoy sent to the ${FULL[f]}. Anger now ${S.anger[f]}.`, 'g'); }
function signTreaty(f, lv) { const c = tCost(lv === 1 ? 50 : 80); if (envoyLeft() < 1 || S.gold < c) return; S.gold -= c; S.envoyN++; S.treaty[f] = lv; log(lv === 1 ? `Peace treaty signed with the ${FULL[f]}.` : `The ${FULL[f]} grant your armies passage through their forts.`, 'g'); }
function breakTreaty(f, byUs) {
  if (!S.treaty[f]) return; S.treaty[f] = 0; expelGuests(f);
  if (byUs) { anger(f, 25); S.loy = clamp(S.loy - 5, 0, 100); powers().forEach(o => { if (o !== f && o !== 'L') anger(o, 4); }); log(`You break your treaty with the ${FULL[f]}. Every court hears of the broken oath.`, 'w'); }
  else log(`Your treaty with the ${FULL[f]} collapses.`, 'w');
}
function expelGuests(f) {
  for (const k of Object.keys(S.nodes)) {
    const n = S.nodes[k]; if (n.o !== f || tot(n) === 0) continue; const all = nodeU(n), hp = Object.assign({}, n.hp), fat = n.fat; n.u = Z(); n.t = Z();
    const p = bfs(k, x => S.nodes[x].o === 'S');
    if (p) { addTroops(S.nodes[p[p.length - 1]], scaleU(all, .8), hp, fat + 15); log(`Your troops are expelled from ${F[k].n} and fall back to ${F[p[p.length - 1]].n}.`, 'w'); } else log(`Your troops in ${F[k].n} are cut off and lost.`, 'w');
  }
}
function coalActive(a, b) { return Object.entries(COAL).some(([k, c]) => S.coal[k] && ((c.a === a && c.b === b) || (c.a === b && c.b === a))); }
function inCoal(f) { return Object.entries(COAL).some(([k, c]) => S.coal[k] && (c.a === f || c.b === f)); }
function coalitions() {
  for (const [k, c] of Object.entries(COAL)) {
    const on = alive(c.a) && alive(c.b) && S.anger[c.a] >= c.at[0] && S.anger[c.b] >= c.at[1] && !S.treaty[c.a] && !S.treaty[c.b];
    if (on && !S.coal[k]) log(`New alliance against you: ${c.n}! ${c.d}`, 'w');
    if (!on && S.coal[k]) log(`The ${c.n} breaks apart.`, 'g');
    S.coal[k] = on;
  }
}

/* ---------- intelligence ---------- */
function knownArmy(a) { if (VIS[a.at] === 2) return true; if ((S.plans[a.f] || 0) >= S.turn) return true; if (has('codebreakers')) { let near = false; bfsD(a.at, 3, x => { if (S.nodes[x].o === 'S') near = true; }); return near; } return false; }
function threats() {
  const out = [];
  for (const a of S.armies) { if (!knownArmy(a) || (S.anger[a.f] < CALM() && !a.vs) || a.vs || S.treaty[a.f] || (a.tgt && a.tgt !== 'S')) continue; const p = bfs(a.at, x => S.nodes[x].o === 'S', !naval(a.f)); if (!p) continue; out.push({ a, t: p[p.length - 1], eta: p.length - 1, path: p }); }
  if (S.sea) out.push({ sea: 1, t: S.sea.t, eta: 1, men: S.sea.men });
  return out;
}

/* ---------- player orders ---------- */
function takeU(n, u) { UN.forEach(x => n.u[x.k] -= u[x.k]); }
function march(from, to, u, fast) {
  if (!yours(from)) return;
  const a = S.nodes[from], b = S.nodes[to];
  const cost = (fast ? 22 : isSea(from, to) ? 18 : 12) + (monsoon() ? 8 : 0);
  takeU(a, u); addTroops(b, u, a.hp, (a.fat || 0) + cost);
  if (tot(a) === 0) { a.fat = 0; a.hp = H(); }
  log(`${sumU(u)} troops (${compU(u)}) ${fast ? 'ride' : isSea(from, to) ? 'sail' : 'march'} from ${F[from].n} to ${F[to].n}.`);
}
function assault(from, to, u, fast) {
  const a = S.nodes[from], n = S.nodes[to], o = n.o, ak = AK[o]; if (ak && S.treaty[ak]) breakTreaty(ak, true);
  takeU(a, u); const defU = defenderU(to); const sent = sumU(u), fatA = (a.fat || 0) + (fast ? 22 : 12), hpA = Object.assign({}, a.hp);
  const foeGuns = armiesAt(to).reduce((x, y) => x + y.u.gun, 0);
  const at = atkStr(u, hpA, fatA, true, foeGuns, to), df = enemyDef(to), r = at * rnd(.85, 1.15) / Math.max(1, df); if (ak) anger(ak, 12);
  if (r > 1) {
    const loss = clamp(.35 / r, .05, .6), kill = loss * .6;
    const sv = scaleU(Object.assign({}, u), 1 - kill), hpS = {}; UN.forEach(x => hpS[x.k] = Math.max(25, Math.round(hpA[x.k] * (1 - loss * .6))));
    const ar = armiesAt(to); S.armies = S.armies.filter(x => x.at !== to);
    const wasCap = CAP[o] === to;
    n.o = 'S'; n.g = 0; n.u = Z(); n.t = Z(); n.hp = H(); n.rec = Z(); n.built = 0; n.lv.watch = 0; n.mor = o === 'N' ? 45 : 30; n.fat = 0;
    addTroops(n, sv, hpS, fatA + 15); delete S.spies[to]; delete S.sieges[to]; S.agents.forEach(g => { if (g.at === to) recallAgent(g); });
    if (ak) anger(ak, 4); S.loy = clamp(S.loy + 4, 0, 100); S.sel = to;
    log(`Victory! ${F[to].n} falls to ${FAC.S[0]}${ar.length ? `, and the ${FAC[ar[0].f][0]} army there is destroyed` : ''}. ${sent - sumU(sv)} killed, many wounded.`, 'g');
    if (wasCap) capitalFalls(o);
    checkPowers();
    return { win: true, att: u, def: defU, fA: 'S', fD: o, lossA: kill, lossD: 1, fort: true, title: `Assault on ${F[to].n}` };
  } else {
    const keep = clamp(.3 + .3 * r, .3, .6), sv = scaleU(Object.assign({}, u), keep), hpS = {}; UN.forEach(x => hpS[x.k] = Math.max(20, Math.round(hpA[x.k] * .7)));
    addTroops(a, sv, hpS, fatA + 15);
    const dl = clamp(.3 * r, .05, .5); n.g = Math.round(n.g * (1 - dl)); if (MPH.has(o)) { cutU(n.u, dl, 0, 9999); cutU(n.t, dl, 0, 9999); } armiesAt(to).forEach(x => { shrink(x, 1 - dl * .6); x.hp = Math.max(30, (x.hp ?? 100) - dl * 40); });
    S.loy = clamp(S.loy - 5, 0, 100); log(`The assault on ${F[to].n} fails. ${sent - sumU(sv)} men lost; the wounded survivors fall back to ${F[from].n}.`, 'w');
    return { win: false, att: u, def: defU, fA: 'S', fD: o, lossA: 1 - keep, lossD: dl, fort: true, title: `Assault on ${F[to].n}` };
  }
}
function defenderU(id) { const n = S.nodes[id], u = { inf: Math.round(n.g * .6), arc: Math.round(n.g * .4), cav: 0, ele: 0, gun: n.lv.walls >= 3 ? 1 : 0 }; armiesAt(id).forEach(a => addU(u, a.u)); return u; }
function bombard(from, to) {
  const a = S.nodes[from], n = S.nodes[to], g = a.u.gun; if (!g || !yours(from)) return; const ak = AK[n.o];
  if (ak && S.treaty[ak]) breakTreaty(ak, true);
  a.u.gun = 0; a.t.gun += g; a.fat = Math.min(100, (a.fat || 0) + 4);
  const power = g * (a.hp.gun / 100);
  const kill = capLoss(n.g, 1, 1, Math.min(30, Math.round(power * 4 * rnd(.7, 1.3)))); n.g -= kill;
  armiesAt(to).forEach(x => { cutA(x, Math.min(.15, power * .03), 1, 20); x.hp = Math.max(30, (x.hp ?? 100) - Math.min(25, power * 3)); });
  const broke = n.lv.walls > 0 && Math.random() < Math.min(.5, power * .1); if (broke) n.lv.walls--;
  if (ak) anger(ak, 6);
  log(`Your cannon at ${F[from].n} bombard ${F[to].n}: about ${kill} defenders fall${broke ? ' and a breach opens in the walls' : ''}.`, 'g');
}
function layOrLiftSiege(from, to) { if (S.nodes[from].o !== 'S') return; if (S.sieges[to] === from) { delete S.sieges[to]; log(`You lift the siege of ${F[to].n}.`); return; } S.sieges[to] = from; const n = S.nodes[from]; addU(n.t, n.u); n.u = Z(); log(`Your troops at ${F[from].n} lay siege to ${F[to].n}. They will hold the lines each season.`); const ak = AK[S.nodes[to].o]; if (ak) anger(ak, 5); }
function govern(id, k) {
  const n = S.nodes[id]; if (n.gov === S.turn) return;
  if (k === 'fest') { if (S.gold < 25) return; S.gold -= 25; n.mor = Math.min(100, n.mor + 12); log(`A festival lifts spirits in ${F[id].n}.`); }
  if (k === 'patrol') { if (sumU(n.u) < 10) return; addU(n.t, n.u); n.u = Z(); n.mor = Math.min(100, n.mor + 10); log(`Soldiers patrol the villages around ${F[id].n}.`); }
  if (k === 'remit') { n.remit = S.turn + 1; n.mor = Math.min(100, n.mor + 10); log(`Taxes are remitted in ${F[id].n} for a season.`); }
  n.gov = S.turn;
}

/* ---------- powers rise and fall ---------- */
function capitalFalls(f) {
  if (!FAC[f]) return;
  log(`The capital of the ${FULL[f]} has fallen! Its realm begins to break apart.`, 'g');
  S.armies.filter(a => a.f === f).forEach(a => { cutA(a, .3, 3, 40); a.hp = Math.max(30, (a.hp ?? 100) - 20); });
  if (MPH.has(f)) return; // a human realm does not shatter; its player fights on
  for (const k of Object.keys(S.nodes)) { const n = S.nodes[k]; if (n.o === f && Math.random() < .35) { n.o = 'N'; n.g = Math.round(n.g * .8); log(`${F[k].n} breaks away under a local lord.`); } }
}
function checkPowers() {
  for (const f of powers()) {
    if (f === 'L' || S.dead[f]) continue;
    if (!Object.values(S.nodes).some(n => n.o === f)) {
      S.dead[f] = S.turn; S.armies = S.armies.filter(a => a.f !== f); S.treaty[f] = 0; S.anger[f] = 0;
      if (S.sea && f === SC.seaPower) S.sea = null;
      log(`The ${FULL[f]} is no more! Its last fort has fallen.`, 'g');
      if (typeof onPowerDefeated === 'function') onPowerDefeated(f);
    }
  }
}

/* ---------- score and victory ---------- */
function score() {
  const m = mine(), troops = troopNodes().reduce((a, k) => a + tot(S.nodes[k]), 0);
  const keys = SC.goal.keys.filter(k => S.nodes[k].o === 'S').length;
  const dead = Object.keys(S.dead).length;
  return Math.round(m.length * 20 + keys * 40 + S.ref.done.length * 25 + dead * 250 + troops / 10 + S.loy / 2 + (S.crowned ? 300 : 0));
}
const goalMet = () => mine().length >= SC.goal.forts && SC.goal.keys.every(k => S.nodes[k].o === 'S');

/* ---------- season end ---------- */
/* A season has three phases: your realm (economy, morale), the AI powers acting against you, and the
   world (rival wars, regrowth, the calendar). Single player runs all three; in multiplayer each player
   runs the first two on their turn and the world phase runs once when everyone has played. */
function endTurn(opts) {
  const o = Object.assign({ player: true, ai: true, world: true }, opts || {});
  if (S.over) return;
  const mark = S.logN; S.sel = null;
  if (!o.player) return endTurnRest(o, mark, null);
  const inc = income(); S.gold = Math.max(0, S.gold + inc.gold); if (S.debt > 0) S.debt--; S.grain += inc.grain; produce(); marketSeason();
  S.loy = clamp(S.loy + [2, 0, -3][S.tax] + (has('council') ? 1 : 0), has('courts') ? 20 : 0, 100);
  if (S.grain < 0) { S.grain = 0; S.loy = clamp(S.loy - 6, 0, 100); troopNodes().forEach(k => { const n = S.nodes[k]; cutU(n.u, .05, 1, 12); cutU(n.t, .05, 0, 6); }); log('Granaries are empty: troops desert and loyalty falls.', 'w'); }
  if (S.loy < 25) { mine().forEach(k => { const n = S.nodes[k]; n.u.inf -= capLoss(n.u.inf, .07, 1, 10); }); log('Low loyalty: soldiers slip away to their villages.', 'w'); }
  sieges();
  // rest, heal, recover from fatigue, supply attrition
  for (const k of troopNodes()) {
    const n = S.nodes[k], own = n.o === 'S';
    addU(n.u, n.t); n.t = Z(); n.rec = Z();
    if (tot(n) === 0) { n.fat = 0; n.hp = H(); continue; }
    n.fat = Math.max(0, (n.fat || 0) - (own ? 25 : 15));
    const heal = (own ? 15 : 8) * (has('healers') ? 2 : 1) * (S.grain > 0 ? 1 : .3);
    UN.forEach(x => n.hp[x.k] = Math.min(100, (n.hp[x.k] ?? 100) + heal));
    if (!own) { const near = ADJ[k].some(y => S.nodes[y].o === 'S'); if (!near) { const lost = cutU(n.u, .05, 1, 10); if (lost) log(`Troops at ${F[k].n} are far from supply: ${lost} lost to sickness and desertion.`, 'w'); } }
  }
  S.agents.forEach(a => a.acted = 0);
  // fort morale and revolts
  for (const k of mine()) {
    const n = S.nodes[k];
    let d = clamp((S.loy - n.mor) * .15, -3, 3) + (tot(n) >= 20 ? 2 : tot(n) === 0 ? -2 : 0) + [1, 0, -2][S.tax] + (has('courts') ? 1 : 0);
    n.mor = clamp(Math.round(n.mor + d), 0, 100);
    if (n.mor < 25 && Math.random() < (25 - n.mor) / 30 * D_().rev) {
      const str = uStr(nodeU(n), 'd', 0, n.hp);
      if (str >= 25) { cutU(n.u, .1, 1, 12); n.mor = Math.min(100, n.mor + 8); log(`Unrest at ${F[k].n} is put down by the garrison.`, 'w'); }
      else { n.o = 'N'; n.g = 15 + (25 - n.mor); n.cap = Math.max(n.cap, n.g); n.u = Z(); n.t = Z(); n.mor = 70; S.loy = clamp(S.loy - 4, 0, 100); delete S.sieges[k]; log(`Revolt! The people of ${F[k].n} overthrow your governor and hand the fort to a local lord.`, 'w'); }
    }
  }
  return endTurnRest(o, mark, inc);
}
function endTurnRest(o, mark, inc) {
  if (o.world) rivalTurn();
  enemyTurn(o);
  if (o.ai) {
  // anger drift
  const m = mine().length;
  for (const f of powers()) { if (!alive(f)) continue; if (!S.prov[f]) S.anger[f] = Math.max(10, S.anger[f] - (has('council') ? 3 : 2) - (S.treaty[f] ? 1 : 0)); }
  const big = LP()[0], f0 = S.f0 || 2; if (big && alive(big)) { if (m >= Math.max(6, f0 + 4)) anger(big, m >= Math.max(10, f0 + 8) ? 2 : 1); } // growing beyond your start alarms the great power
  for (const [f, c] of Object.entries(CAP)) if (!MPH.has(f) && alive(f) && ADJ[c] && ADJ[c].some(k => S.nodes[k].o === 'S')) anger(f, 2);
  for (const f of LP()) if (alive(f) && !S.treaty[f] && !S.allies[f] && mine().some(k => ADJ[k].some(y => S.nodes[y].o === f)) && Math.random() < .6) { S.anger[f] = Math.min(100, S.anger[f] + 1); }
  // the weak invite attack: on harder levels a much stronger neighbour grows hostile over time
  { const opp = S.turn > 8 ? D_().opp || 0 : 0, ss = strength('S'); if (opp) for (const f of LP()) if (alive(f) && !S.treaty[f] && !S.allies[f] && strength(f) > ss * 1.3 && mine().some(k => LADJ[k].some(y => S.nodes[y].o === f))) { const v = Math.floor(opp) + (Math.random() < opp % 1 ? 1 : 0); if (v) anger(f, v); } }
  balanceOfPower();
  for (const ag of [...S.agents]) { if (!ag.at || ag.hunt || (typeof opOf === 'function' && opOf(ag) && opOf(ag).caught)) continue; const n = S.nodes[ag.at]; if (ag.until <= S.turn + 1 || n.o === 'S') { log(`${ag.name} returns from ${F[ag.at].n}.`); recallAgent(ag); continue; } if (n.o !== 'N' && n.lv.walls >= 2 && Math.random() < (has('spyschool') ? .04 : .08)) agentCaught(ag, 'by a suspicious guard'); }
  if (typeof spySeason === 'function') spySeason(); // enemy spies in your forts, and your counter-spies
  for (const f of POWKEYS) { if (S.treaty[f] && S.anger[f] >= 50) breakTreaty(f, false); }
  Object.keys(S.nodes).forEach(k => { const n = S.nodes[k]; if (guestAt(n) && S.treaty[AK[n.o]]) anger(AK[n.o], 1); });
  if (S.ref.cur) { S.ref.left--; if (S.ref.left <= 0) { const r = REF.find(x => x.k === S.ref.cur); S.ref.done.push(r.k); S.ref.cur = null; log(`Tech complete: ${r.n}.`, 'g'); if (r.k === 'direct') anger('L', 15); } }
  S.prov = {}; S.envoyN = 0;
  }
  if (o.world) { checkPowers(); S.turn++; }
  S.peak = Math.max(S.peak || 0, score());
  if (inc) log(o.world ? `${season()} ${year()} begins. ${sgn(inc.gold)} hon, ${sgn(inc.grain)} grain.` : `Your orders are done: ${sgn(inc.gold)} hon, ${sgn(inc.grain)} grain this season.`);
  else if (o.world) log(`${season()} ${year()} begins.`);
  planMoves();
  return S.logN - mark;
}
function sieges() {
  for (const [to, from] of Object.entries(S.sieges)) {
    const n = S.nodes[to], src = S.nodes[from];
    if (!hostileTo(to) || !ADJ[from].includes(to) || !src || tot(src) === 0) { delete S.sieges[to]; continue; }
    const str = playerDef(from), need = enemyDef(to) * .5;
    if (str < need) { delete S.sieges[to]; log(`Your siege lines at ${F[to].n} are too thin and break.`, 'w'); continue; }
    addU(src.t, src.u); src.u = Z();
    const starve = armiesAt(to).length ? .1 : .16; cutG(n, starve, 2, 25); armiesAt(to).forEach(a => cutA(a, .08, 1, 15));
    if (src.u.gun + src.t.gun > 0 && n.lv.walls > 0 && Math.random() < .2) { n.lv.walls--; log(`Siege guns breach the walls of ${F[to].n}.`, 'g'); }
    src.fat = Math.min(100, (src.fat || 0) + 5);
    log(`The siege of ${F[to].n} tightens: its garrison starves (${n.g} left).`);
  }
}

/* ---------- enemy behaviour ---------- */
function spawnNode(f) { let best = null, bd = 99; for (const k of Object.keys(S.nodes)) { if (S.nodes[k].o !== f) continue; const p = bfs(k, x => S.nodes[x].o === 'S', !naval(f)); if (p && p.length < bd) { bd = p.length; best = k; } } return best; }
function enemyTurn(o) {
  o = o || { ai: true, world: true };
  if (o.ai) coalitions();
  if (o.world) for (const n of Object.values(S.nodes)) if (n.o !== 'S' && !MPH.has(n.o)) n.g = Math.min(n.cap, n.g + (n.o === 'N' ? 1 : 2));
  if (o.ai) for (const f of LP()) {
    if (!alive(f)) continue;
    S.cd[f] = Math.max(0, S.cd[f] - 1); const ang = S.anger[f], have = S.armies.filter(a => a.f === f).length;
    if (ang >= TH0() && !S.treaty[f] && have < (ang >= TH1() ? 2 : 1) && S.cd[f] === 0) {
      const at = spawnNode(f); if (!at) continue;
      const [b0, k0] = armyBase(f, [25, 2]);
      let n0 = (b0 + S.turn * k0 + (ang >= TH1() ? 15 : 0)) * D_().army * (S.gc ? 1.15 : 1);
      if (inCoal(f)) n0 += 10; if (Object.entries(COAL).some(([k, c]) => S.coal[k] && c.a === 'L' && c.b === f)) n0 += 12;
      const a = mk(f, Math.round(n0), at); if (Object.entries(COAL).some(([k, c]) => S.coal[k] && c.b === SC.seaPower && c.a === f)) a.u.gun += 3;
      a.tgt = 'S'; S.armies.push(a); S.cd[f] = inCoal(f) ? 1 : 2;
      const v = visMap(); if (v[at] === 2) { a.seen = true; log(`${FAC[f][0]} musters an army at ${F[at].n}: ${comp(a)}.`, 'w'); } else log(`War drums sound in ${FAC[f][0]} lands. An army gathers out of sight.`, 'w');
    }
  }
  for (const a of [...S.armies]) {
    if (!S.armies.includes(a)) continue;
    if (a.rv) { if (o.world) rivalArmyAct(a); continue; }
    if (!o.ai || (a.tgt && a.tgt !== 'S') || (a.ally && a.ally !== 'S')) continue; // in multiplayer, armies hunting another player move on that player's turn
    if (a.vs) { allyArmyAct(a); continue; }
    if (S.anger[a.f] < CALM() || S.treaty[a.f]) {
      if (S.nodes[a.at].o === a.f) { S.nodes[a.at].g += men(a); S.armies = S.armies.filter(x => x !== a); log(`The ${FAC[a.f][0]} army stands down at ${F[a.at].n}.`); continue; }
      const p = bfs(a.at, x => S.nodes[x].o === a.f, true); if (p && S.nodes[p[1]].o !== 'S') { a.at = p[1]; a.fat = Math.min(100, (a.fat || 0) + 8); } continue;
    }
    if (S.nodes[a.at].o === a.f && (a.fat || 0) >= 60) { a.fat -= 25; a.hp = Math.min(100, (a.hp ?? 100) + 15); continue; } // rest when exhausted
    const p = bfs(a.at, x => S.nodes[x].o === 'S', !naval(a.f)); if (!p) continue; const nx = p[1];
    a.fat = Math.min(100, (a.fat || 0) + 10 + (monsoon() ? 6 : 0));
    if (S.nodes[nx].o === 'S') { if (isSea(a.at, nx)) a.sea = 1; enemyAttack(a, nx); } else a.at = nx;
  }
  if (!o.ai) return;
  const sp = SC.seaPower;
  if (sp && alive(sp) && !MPH.has(sp)) {
    S.cd[sp] = Math.max(0, S.cd[sp] - 1);
    if (S.sea) {
      const t = S.sea.t;
      if (has('bluewater') && ships() >= 15) log(`Your fleet intercepts the ${FAC[sp][0]} landing force at sea. ${F[t].n} is safe.`, 'g');
      else if (S.nodes[t].o === 'S') { const a = mk(sp, S.sea.men, CAP[sp]); a.sea = 1; enemyAttack(a, t); }
      S.sea = null; S.cd[sp] = inCoal(sp) ? 2 : 3;
    } else if (S.anger[sp] >= TH0() && !S.treaty[sp] && S.cd[sp] === 0) {
      const cs = mine().filter(k => F[k].coast);
      if (cs.length) { const t = pick(cs), [b0, k0] = armyBase(sp, [20, 1.5]); S.sea = { t, men: Math.round((b0 + S.turn * k0 + (S.anger[sp] >= TH1() ? 15 : 0) + (inCoal(sp) ? 10 : 0)) * D_().army) }; log(`A ${FAC[sp][0]} fleet of ${S.sea.men} is sighted, heading for ${F[t].n}! It lands next season.`, 'w'); }
    }
  }
  if (S.anger.L >= TH0() && Math.random() < .3) { const k = pick(mine()); if (k) { const n = S.nodes[k]; cutU(n.u, .3, 2, 20); n.mor = Math.max(0, n.mor - 10); log(`Angry local chiefs stir unrest near ${F[k].n}: its garrison is cut and morale falls.`, 'w'); } }
  const tp = SC.tradePower; if (tp && alive(tp) && !MPH.has(tp) && S.anger[tp] >= 70 && Math.random() < .3) { S.armies.forEach(a => { if (a.f !== SC.seaPower) a.u.gun += 2; }); log(`The ${FAC[tp][0]} sell cannon to your enemies.`, 'w'); }
}
function enemyAttack(a, id) {
  const n = S.nodes[id], pg = nodeU(n).gun, pre = comp(a), aU = Object.assign({}, a.u), dU = nodeU(n);
  const att = aStr(a, 'a', pg) * (monsoon() ? .85 : 1) * rnd(.85, 1.15), def = playerDef(id, !!a.sea, a.u.gun);
  if (att > def) {
    const surv = Math.max(5, Math.round(men(a) * (1 - clamp(.35 * def / att, .05, .6))));
    n.o = a.f; n.g = surv; n.cap = Math.max(n.cap, surv); n.u = Z(); n.t = Z(); n.hp = H(); n.fat = 0; S.armies = S.armies.filter(x => x !== a);
    S.loy = clamp(S.loy - 6, 0, 100); delete S.sieges[id]; for (const [t, f] of Object.entries(S.sieges)) if (f === id) delete S.sieges[t];
    if (S.sel === id) S.sel = null; log(`${F[id].n} has fallen to the ${FAC[a.f][0]} (${pre} attacked).`, 'w');
    (S.battleQ = S.battleQ || []).push({ win: false, att: aU, def: dU, fA: a.f, fD: 'S', lossA: clamp(.35 * def / att, .05, .6), lossD: 1, fort: true, defending: true, title: `${FAC[a.f][0]} attack on ${F[id].n}` });
  } else {
    const fr = clamp(.35 * att / Math.max(1, def), .05, .6); scaleU(n.u, 1 - fr * .6); scaleU(n.t, 1 - fr * .6); UN.forEach(x => n.hp[x.k] = Math.max(25, Math.round(n.hp[x.k] * (1 - fr * .5))));
    shrink(a, .3); a.hp = Math.max(30, (a.hp ?? 100) - 30); if (men(a) < 8 || a.sea) S.armies = S.armies.filter(x => x !== a);
    (S.battleQ = S.battleQ || []).push({ win: true, att: aU, def: dU, fA: a.f, fD: 'S', lossA: .7, lossD: fr * .6, fort: true, defending: true, title: `${FAC[a.f][0]} attack on ${F[id].n}` });
    S.loy = clamp(S.loy + 3, 0, 100); log(`${F[id].n} holds against the ${FAC[a.f][0]} (${pre} attacked)!${a.sea ? ' The landing party is thrown back into the sea.' : ''}`, 'g');
  }
}
function planMoves() {
  VIS = visMap();
  for (const th of threats()) { if (th.sea || th.eta > 2) continue; const key = th.t + th.eta; if (th.a.warn !== key) { th.a.warn = key; log(`⚠ ${FAC[th.a.f][0]} army (${men(th.a)}) will reach ${F[th.t].n} in ${th.eta} season${th.eta > 1 ? 's' : ''}!`, 'w'); } }
  for (const a of S.armies) {
    if (VIS[a.at] === 2) { if (!a.seen) log(`${FAC[a.f][0]} army sighted at ${F[a.at].n}: ${comp(a)}.`, 'w'); a.seen = true; } else a.seen = false;
    if (a.rv) { const p = rvPath(a); a.next = p ? p[1] : null; continue; }
    if (a.vs) { let best = null, bs = 1e9; for (const k of Object.keys(S.nodes)) { if (S.nodes[k].o !== a.vs) continue; const pp = bfs(a.at, y => y === k, true); if (!pp) continue; const sc = enemyDef(k) + (pp.length - 1) * 15; if (sc < bs) { bs = sc; best = pp; } } a.next = best ? best[1] : null; continue; }
    if (S.anger[a.f] < CALM() || S.treaty[a.f]) { const p = bfs(a.at, x => S.nodes[x].o === a.f, true); a.next = p && S.nodes[a.at].o !== a.f ? p[1] : null; }
    else { const p = bfs(a.at, x => S.nodes[x].o === 'S', !naval(a.f)); a.next = p ? p[1] : null; }
  }
}

/* ---------- balance of power ---------- */
function strength(f) {
  if (f === 'S') return mine().length * 10 + troopNodes().reduce((a, k) => a + tot(S.nodes[k]), 0) / 3;
  let v = 0; for (const n of Object.values(S.nodes)) if (n.o === f) v += 10 + n.g / 5;
  S.armies.forEach(a => { if (a.f === f) v += men(a) / 3; }); return v;
}
function shares() { const fs = ['S', ...powers().filter(f => f !== 'L' && alive(f))]; const st = {}; let t = 0; fs.forEach(f => { st[f] = strength(f); t += st[f]; }); const out = {}; fs.forEach(f => out[f] = t ? st[f] / t : 0); return out; }
const allyOpts = () => {
  const sh = shares(), rivals = powers().filter(f => f !== 'L' && alive(f));
  const threats = rivals.filter(f => sh[f] >= .3 || inCoal(f));
  const out = [];
  for (const x of threats) for (const g of rivals) if (g !== x && !coalActive(g, x) && !S.allies[g] && S.anger[g] < 45) out.push({ g, x });
  return out;
};
function signAlliance(g, x) { const c = tCost(60); if (envoyLeft() < 1 || S.gold < c) return; S.gold -= c; S.envoyN++; S.allies[g] = x; S.treaty[g] = Math.max(S.treaty[g], 1); S.cd['al' + g] = 0; log(`Alliance signed: the ${FULL[g]} will march with you against the ${FULL[x]}.`, 'g'); }
function endAlliance(g, why) { if (!S.allies[g]) return; log(`Your alliance with the ${FULL[g]} ends${why ? ': ' + why : ''}.`, 'w'); delete S.allies[g]; S.armies = S.armies.filter(a => !(a.f === g && a.vs)); }
function balanceOfPower() {
  const sh = shares();
  // the realm grows too strong: a grand coalition forms against you
  const rivals = powers().filter(f => f !== 'L' && alive(f));
  if (!S.gc && sh.S >= .45 && rivals.length >= 2) { S.gc = true; log('Your power alarms every court. A grand coalition forms against you: rival armies grow larger and tempers shorter.', 'w'); }
  else if (S.gc && (sh.S < .35 || rivals.length < 2)) { S.gc = false; log('The grand coalition against you dissolves.', 'g'); }
  if (S.gc) rivals.forEach(f => { if (!S.allies[f]) S.anger[f] = Math.min(100, S.anger[f] + 2); });
  // allies march against the common enemy
  for (const [g, x] of Object.entries(S.allies)) {
    if (!alive(g)) { delete S.allies[g]; continue; }
    if (!alive(x)) { endAlliance(g, `the ${FULL[x]} is no more`); continue; }
    if (S.anger[g] >= 50) { endAlliance(g, 'they no longer trust you'); continue; }
    S.anger[g] = Math.max(0, S.anger[g] - 1);
    S.cd['al' + g] = Math.max(0, (S.cd['al' + g] || 0) - 1);
    if (S.cd['al' + g] === 0 && !S.armies.some(a => a.f === g && a.vs)) {
      let best = null, bd = 99; for (const k of Object.keys(S.nodes)) { if (S.nodes[k].o !== g) continue; const p = bfs(k, y => S.nodes[y].o === x, true); if (p && p.length < bd) { bd = p.length; best = k; } }
      if (best) { const [b0, k0] = SC.army[g] || [25, 2]; const a = mk(g, Math.round((b0 + S.turn * k0) * 1.1), best); a.vs = x; a.ally = 'S'; S.armies.push(a); S.cd['al' + g] = 3; log(`Your ally the ${FAC[g][0]} sends an army of ${men(a)} from ${F[best].n} against the ${FAC[x][0]}.`, 'g'); }
    }
  }
}
function allyArmyAct(a) {
  if (!alive(a.vs)) { S.armies = S.armies.filter(x => x !== a); return; }
  let best = null, bs = 1e9;
  for (const k of Object.keys(S.nodes)) { if (S.nodes[k].o !== a.vs) continue; const pp = bfs(a.at, y => y === k, true); if (!pp) continue; const sc = enemyDef(k) + (pp.length - 1) * 15; if (sc < bs) { bs = sc; best = pp; } }
  const p = best; if (!p) return; const nx = p[1];
  if (S.nodes[nx].o === a.vs && aStr(a, 'a') < enemyDef(nx) * .7 && S.nodes[a.at].o === a.f) { a.fat = Math.max(0, (a.fat || 0) - 20); return; } // too weak: wait and rest
  a.fat = Math.min(100, (a.fat || 0) + 10);
  if (S.nodes[nx].o !== a.vs) { a.at = nx; return; }
  const n = S.nodes[nx], att = aStr(a, 'a') * rnd(.85, 1.15), def = enemyDef(nx);
  if (att > def) {
    const wasCap = CAP[a.vs] === nx, loser = a.vs;
    S.armies = S.armies.filter(x => x !== a && x.at !== nx); n.o = a.f; n.g = Math.max(5, Math.round(men(a) * .6)); n.cap = Math.max(n.cap, n.g);
    log(`Your ally the ${FAC[a.f][0]} takes ${F[nx].n} from the ${FAC[loser][0]}!`, 'g');
    if (wasCap) capitalFalls(loser); checkPowers();
  } else { shrink(a, .4); n.g = Math.round(n.g * (1 - clamp(.3 * att / Math.max(1, def), .05, .5))); log(`Your ally\u2019s assault on ${F[nx].n} is beaten back.`); if (men(a) < 8) S.armies = S.armies.filter(x => x !== a); }
}

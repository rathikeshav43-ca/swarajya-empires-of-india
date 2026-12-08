/* Rival powers acting on their own: they send expeditions into the chiefs' lands, go to war with
   each other, make peace, and sign pacts against whichever of them grows too strong.
   Their dealings with you stay in the anger system in engine.js; this file is power against power. */
'use strict';
const RV = {
  story: { expand: .2, war: .03, peace: .14 },
  open: { expand: .34, war: .055, peace: .1 }
};
let RVIS = {};
const rvT = () => S.cfg.world === 'open' ? RV.open : RV.story;
const aiPowers = () => powers().filter(f => f !== 'L' && alive(f));
const pk = (a, b) => a < b ? a + b : b + a;
const atWar = (a, b) => !!(S.war && S.war[pk(a, b)]);
const inPact = (a, b) => !!(S.pact && S.pact[pk(a, b)]);
const rvAdj = f => naval(f) ? ADJ : LADJ;
const rvName = f => f === 'N' ? 'the local chiefs' : `the ${FAC[f][0]}`;
const rvSeen = id => !!(RVIS[id] || ADJ[id].some(y => S.nodes[y].o === 'S'));

/* the route an army takes: through its own land to the target power's weakest reachable fort */
function rvPath(a) {
  const A = rvAdj(a.f), prev = { [a.at]: null }, q = [a.at], found = [];
  while (q.length) {
    const x = q.shift();
    for (const y of A[x]) {
      if (y in prev) continue; prev[y] = x;
      if (S.nodes[y].o === a.vs) { found.push(y); continue; }
      if (S.nodes[y].o === a.f) q.push(y);
    }
  }
  let best = null, bs = 1e9;
  for (const t of found) { const p = []; for (let x = t; x !== null; x = prev[x]) p.unshift(x); const sc = enemyDef(t) + (p.length - 1) * 12; if (sc < bs) { bs = sc; best = p; } }
  return best;
}
/* where a power gathers an army against a target: its fort closest to the target, through its own land */
function rvStage(f, vs) {
  const A = rvAdj(f), c = Object.keys(S.nodes).filter(k => S.nodes[k].o === f && A[k].some(y => S.nodes[y].o === vs));
  return c.length ? c.sort((x, y) => S.nodes[y].g - S.nodes[x].g)[0] : null;
}
/* two powers can go to war only where their lands touch */
function rvBorder(a, b) {
  const A = naval(a) || naval(b) ? ADJ : LADJ;
  return Object.keys(S.nodes).some(k => S.nodes[k].o === a && A[k].some(y => S.nodes[y].o === b));
}
function declareRival(a, b, why) {
  S.war[pk(a, b)] = S.turn; delete S.pact[pk(a, b)];
  log(`War between the ${FAC[a][0]} and the ${FAC[b][0]}${why ? ', ' + why : ''}.`);
}
function rvDisband(a, dead) { S.armies = S.armies.filter(x => x !== a); if (!dead && S.nodes[a.at] && S.nodes[a.at].o === a.f) S.nodes[a.at].g += Math.round(men(a) * .5); }

/* diplomacy and mustering, once a season before the armies move */
function rivalTurn() {
  S.war = S.war || {}; S.pact = S.pact || {}; S.rcd = S.rcd || {};
  RVIS = visMap();
  const P = aiPowers(), T = rvT(), sh = shares();
  // wars wind down
  for (const k of Object.keys(S.war)) {
    const [a, b] = k.split('');
    if (!alive(a) || !alive(b)) { delete S.war[k]; continue; }
    if (S.turn - S.war[k] >= 4 && Math.random() < T.peace) {
      delete S.war[k]; S.armies = S.armies.filter(x => !(x.rv && ((x.f === a && x.vs === b) || (x.f === b && x.vs === a))));
      log(`The ${FAC[a][0]} and the ${FAC[b][0]} make peace.`);
    }
  }
  // pacts against whichever rival has grown too strong
  for (const k of Object.keys(S.pact)) {
    const [a, b] = k.split(''), vs = S.pact[k];
    if (!alive(a) || !alive(b) || !alive(vs) || sh[vs] < .26) { delete S.pact[k]; if (alive(a) && alive(b)) log(`The pact between the ${FAC[a][0]} and the ${FAC[b][0]} lapses.`); }
  }
  const top = P.slice().sort((x, y) => sh[y] - sh[x])[0];
  if (top && sh[top] >= .34 && P.length >= 3) {
    const o = P.filter(f => f !== top);
    for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) {
      const a = o[i], b = o[j];
      if (!inPact(a, b) && !atWar(a, b) && Math.random() < .2) { S.pact[pk(a, b)] = top; log(`The ${FAC[a][0]} and the ${FAC[b][0]} sign a pact against the mighty ${FAC[top][0]}.`); }
    }
  }
  for (const [k, vs] of Object.entries(S.pact)) {
    const [a, b] = k.split('');
    for (const [x, y] of [[a, b], [b, a]]) if (atWar(x, vs) && !atWar(y, vs) && alive(y) && alive(vs)) declareRival(y, vs, `honouring its pact with the ${FAC[x][0]}`);
  }
  // new wars between neighbours
  const nWars = f => Object.keys(S.war).filter(k => k.includes(f)).length;
  for (const a of P) for (const b of P) {
    if (a >= b || atWar(a, b) || inPact(a, b) || nWars(a) >= 1 || nWars(b) >= 1 || !rvBorder(a, b)) continue;
    let p = T.war; if (RIV[a] === b || RIV[b] === a) p += .05;
    const r = (sh[a] + .01) / (sh[b] + .01); if (r > 1.5 || r < 1 / 1.5) p += .03;
    if (S.allies[a] === b || S.allies[b] === a) p += .1;
    if (Math.random() < p) { const [x, y] = sh[a] >= sh[b] ? [a, b] : [b, a]; declareRival(x, y); }
  }
  // musters: campaigns in wars, otherwise expeditions into the chiefs' lands
  for (const f of P) {
    S.rcd[f] = Math.max(0, (S.rcd[f] || 0) - 1);
    if (S.rcd[f] > 0 || S.armies.some(x => x.rv && x.f === f)) continue;
    const foes = P.filter(g => atWar(f, g));
    let vs = foes.length ? pick(foes) : null;
    if (!vs && Math.random() < T.expand * D_().army && S.anger[f] < TH1()) vs = 'N';
    if (!vs) continue;
    const from = rvStage(f, vs); if (!from) continue;
    const [b0, k0] = armyBase(f, [25, 2]);
    const a = mk(f, Math.round((b0 + S.turn * k0 * .8) * (vs === 'N' ? .9 : 1.1) * D_().army), from);
    a.vs = vs; a.rv = 1; S.armies.push(a); S.rcd[f] = vs === 'N' ? 3 : 2;
    if (rvSeen(from)) log(`A ${FAC[f][0]} army of ${men(a)} marches from ${F[from].n} against ${rvName(vs)}.`);
  }
}

/* one season of movement or battle for a rival army */
function rivalArmyAct(a) {
  if (!alive(a.f) || (a.vs !== 'N' && (!alive(a.vs) || !atWar(a.f, a.vs)))) return rvDisband(a);
  const p = rvPath(a); if (!p || p.length < 2) return rvDisband(a);
  const nx = p[1], n = S.nodes[nx];
  if (n.o !== a.vs) { a.at = nx; a.fat = Math.min(100, (a.fat || 0) + 6); return; }
  const att = aStr(a, 'a') * (monsoon() ? .85 : 1) * rnd(.85, 1.15), def = enemyDef(nx);
  if (att < def * .75 && S.nodes[a.at].o === a.f) { a.wait = (a.wait || 0) + 1; a.fat = Math.max(0, (a.fat || 0) - 20); if (a.wait > 3) rvDisband(a); return; }
  a.fat = Math.min(100, (a.fat || 0) + 10);
  const seen = rvSeen(nx);
  if (att > def) {
    const loser = n.o, wasCap = CAP[loser] === nx;
    S.armies = S.armies.filter(x => x !== a && !(x.at === nx && x.f === loser));
    n.o = a.f; n.g = Math.max(5, Math.round(men(a) * .6)); n.cap = Math.max(n.cap, n.g); n.mor = 50;
    if (seen || wasCap) log(`The ${FAC[a.f][0]} take ${F[nx].n} from ${rvName(loser)}.`, 'w');
    if (wasCap) capitalFalls(loser);
    checkPowers();
  } else {
    shrink(a, .4); a.hp = Math.max(30, (a.hp ?? 100) - 25);
    n.g = Math.max(3, Math.round(n.g * (1 - clamp(.3 * att / Math.max(1, def), .05, .5))));
    if (seen) log(`A ${FAC[a.f][0]} assault on ${F[nx].n} is beaten back.`);
    if (men(a) < 8) rvDisband(a, true);
  }
}

/* for the Diplomacy panel */
function rivalsHtml() {
  const w = Object.entries(S.war || {}), p = Object.entries(S.pact || {});
  if (!w.length && !p.length) return '<p class="inc" style="margin-top:8px">The other powers are at peace with each other.</p>';
  return `<p class="inc" style="margin-top:8px"><b>Between the other powers</b><br>${w.map(([k, t]) => `War: ${FAC[k[0]][0]} against ${FAC[k[1]][0]} (since ${whenOf(t)})`).join('<br>')}${w.length && p.length ? '<br>' : ''}${p.map(([k, vs]) => `Pact: ${FAC[k[0]][0]} and ${FAC[k[1]][0]} against the ${FAC[vs][0]}`).join('<br>')}<br>A power busy fighting another sends fewer armies against you.</p>`;
}

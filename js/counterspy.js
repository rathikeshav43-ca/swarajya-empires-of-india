/* Counter-espionage.
   Enemy spies hide in your forts and work against you: fires in the granary, a wall that gives way at night, rumours, an empty
   treasury chest. Those signs (and sometimes plain luck or a watchtower) are reported as unusual activity. You can then put
   one of your own agents in the fort as a counter-spy. A caught spy can be interrogated, turned into a double agent,
   ransomed back to his master or executed.
   Computer rivals' spies live in your realm (S.moles). In online games another player's agent is listed in the shared
   game (S.ops) so the player whose fort he is in can find him; the fate you choose reaches his master on the master's turn. */
'use strict';
const HUNT_COST = 15, HUNT_LEN = 3, MOLE_MAX = 3;
const SYMPTOM = {
  stores: 'a fire in the granary at night',
  walls: 'a section of wall gives way, its mortar scraped out',
  unrest: 'rumours set the town against its garrison',
  gold: 'the treasury chest comes up short',
  idle: 'strangers asking questions about the garrison'
};
function spyInit() { S.moles = S.moles || []; S.susp = S.susp || {}; S.captives = S.captives || []; if (S.mp) S.ops = S.ops || []; }
const molesAt = id => (S.moles || []).filter(m => m.at === id);
const opsAt = id => (S.ops || []).filter(o => o.at === id && o.by !== 'S' && !o.caught);
const hunterAt = id => S.agents.find(a => a.at === id && a.hunt);
/* a fort shows a warning while a report is fresh (this season or the last two) */
const suspAt = id => {
  if (!S.nodes[id] || S.nodes[id].o !== 'S') return null;
  const own = S.susp && S.susp[id] && S.turn - S.susp[id].t <= 2 ? S.susp[id] : null;
  const op = (S.ops || []).filter(o => o.at === id && o.by !== 'S' && o.sign && S.turn - o.sign.t <= 2).sort((a, b) => b.sign.t - a.sign.t)[0];
  return op && (!own || op.sign.t > own.t) ? op.sign : own;
};
function report(id, k) { S.susp[id] = { t: S.turn, k }; log(`Unusual activity at ${F[id].n}: ${SYMPTOM[k]}. An enemy spy may be inside; a counter-spy could find him.`, 'w'); }

/* put an idle agent in your own fort to hunt spies; he searches at once and then every season */
function deployHunter(id) {
  spyInit(); const n = S.nodes[id];
  if (!n || n.o !== 'S' || hunterAt(id) || S.gold < HUNT_COST) return false;
  const ag = S.agents.filter(a => !a.at).sort((x, y) => y.skill - x.skill)[0]; if (!ag) return false;
  S.gold -= HUNT_COST; ag.at = id; ag.hunt = true; ag.until = S.turn + HUNT_LEN; ag.found = false;
  log(`${ag.name} takes up watch in ${F[id].n} as a counter-spy.`, 'g');
  hunt(ag, true);
  return true;
}
function recallHunter(ag) { ag.at = null; ag.hunt = false; }
const catchP = (ag, n, m, id) => clamp(.3 + ag.skill / 200 + (n.lv.watch ? .15 : 0) + (has('spyschool') ? .1 : 0) + (suspAt(id) ? .15 : 0) - (m.skill || 40) / 250, .1, .85);
/* one search by a counter-spy; returns true if someone was caught */
function hunt(ag, first) {
  const id = ag.at, n = S.nodes[id]; let got = false;
  for (const m of molesAt(id).filter(x => !x.turned)) if (Math.random() < catchP(ag, n, m, id)) {
    S.moles = S.moles.filter(x => x !== m); S.captives.push({ id: m.id, f: m.f, name: m.name, skill: m.skill, loy: m.loy, at: id, known: false });
    log(`${ag.name} catches a spy in ${F[id].n}: ${m.name}. Decide his fate.`, 'g'); got = true;
  }
  for (const o of opsAt(id)) if (Math.random() < catchP(ag, n, o, id)) {
    o.caught = 'S'; S.captives.push({ id: o.aid, f: o.by, name: o.name, skill: o.skill, loy: o.loy, at: id, known: false, op: o.aid });
    log(`${ag.name} catches a spy in ${F[id].n}: ${o.name}. Decide his fate.`, 'g'); got = true;
  }
  if (got) { ag.found = true; ag.skill = Math.min(95, ag.skill + 4); }
  else if (first && !molesAt(id).length && !opsAt(id).length && !suspAt(id)) log(`${ag.name} finds nothing suspicious in ${F[id].n} yet.`);
  return got;
}

/* the computer rivals decide whether to slip a spy into one of your forts */
function plantMoles() {
  if ((typeof TUT !== 'undefined' && TUT) || S.turn <= 3 || S.moles.length >= MOLE_MAX) return;
  const own = mine(); if (!own.length) return;
  const dm = [.5, .8, 1, 1.25][S.cfg.diff] * (S.cfg.world === 'open' ? 1 : .8);
  for (const f of LP()) {
    if (!alive(f) || S.allies[f] || S.moles.some(m => m.f === f) || S.moles.length >= MOLE_MAX) continue;
    const p = clamp(((S.anger[f] || 0) - 15) / 120, 0, .35) * dm;
    if (Math.random() >= p) continue;
    const near = own.filter(k => ADJ[k].some(y => S.nodes[y].o === f)), at = pick(near.length ? near : own);
    S.moles.push({ id: S.aid++, f, at, until: S.turn + 4 + Math.floor(rnd(0, 3)), skill: Math.round(rnd(25, 60) + S.cfg.diff * 5), loy: Math.round(rnd(40, 95)), name: pick(NAMES) + ' ' + pick(KUL) });
  }
}
/* what a hidden spy does this season */
function moleWork(m) {
  const n = S.nodes[m.at], watched = !!hunterAt(m.at);
  if (Math.random() < (watched ? .22 : .45)) {
    const opts = ['stores', 'unrest', 'gold']; if (n.lv.walls > 0) opts.push('walls'); const k = pick(opts);
    if (k === 'stores') { cutG(n, .2, 2, 15); cutU(n.u, .08, 1, 10); }
    if (k === 'walls') n.lv.walls = Math.max(0, n.lv.walls - 1);
    if (k === 'unrest') n.mor = Math.max(0, n.mor - 12);
    if (k === 'gold') S.gold -= Math.min(S.gold, Math.round(10 + m.skill / 4));
    report(m.at, k); m.seen = true;
  } else if (Math.random() < .2 + (n.lv.watch ? .25 : 0) + (has('spyschool') ? .1 : 0)) { report(m.at, 'idle'); m.seen = true; }
}

/* once a season, in your part of the turn */
function spySeason() {
  spyInit();
  // your counter-spies search, then come home when their watch ends
  for (const ag of S.agents.filter(a => a.hunt)) {
    if (S.nodes[ag.at].o !== 'S') { log(`${ag.name} escapes from ${F[ag.at].n} as it falls.`); recallHunter(ag); continue; }
    hunt(ag, false);
    if (ag.until <= S.turn + 1) { if (!ag.found) log(`${ag.name} ends his watch in ${F[ag.at].n} without finding a spy.`); recallHunter(ag); }
  }
  // hidden rival spies work, leave, or are turned
  for (const m of [...S.moles]) {
    if (S.nodes[m.at].o !== 'S' || !alive(m.f)) { S.moles = S.moles.filter(x => x !== m); continue; }
    if (m.until <= S.turn) { S.moles = S.moles.filter(x => x !== m); if (m.turned) log(`Your double agent ${m.name} goes home to the ${FAC[m.f][0]}.`); continue; }
    if (!m.turned) moleWork(m);
  }
  plantMoles();
  for (const o of S.ops || []) if (o.by !== 'S' && o.sign && S.nodes[o.at].o === 'S' && (!S.susp[o.at] || S.susp[o.at].t < o.sign.t)) report(o.at, o.sign.k);
  // online: news of your own agents caught by another player
  if (S.ops) for (const o of [...S.ops]) {
    if (o.by !== 'S' || !o.fate) continue;
    const ag = S.agents.find(a => a.id === o.aid);
    if (o.fate.k === 'ransom') { const pay = Math.min(S.gold, o.fate.amt); S.gold -= pay; if (ag) recallAgent(ag); log(`${o.name} was caught in ${F[o.at].n}. The ${FULL[o.fate.by] || FAC[o.fate.by][0]} took ${pay} hon to send him home.`, 'w'); }
    else if (o.fate.k === 'dead') { if (ag) { recallAgent(ag); S.agents = S.agents.filter(a => a !== ag); } log(`No word from ${o.name} in ${F[o.at].n}. He must be dead.`, 'w'); }
    else if (o.fate.k === 'escaped') { if (ag) recallAgent(ag); log(`${o.name} was caught in ${F[o.at].n} but slipped away and is home.`, 'w'); }
    S.ops = S.ops.filter(x => x !== o);
  }
  if (S.ops) S.ops = S.ops.filter(o => !(o.turned && o.until <= S.turn));
}

/* ---------- online: keep the shared list in step with your own agents ---------- */
function opOpen(ag, id) { if (!S.mp || !MPH.has(S.nodes[id].o)) return; spyInit(); S.ops.push({ aid: ag.id, by: 'S', at: id, name: ag.name, skill: ag.skill, loy: ag.loy }); }
function opClose(ag) { if (S.ops) S.ops = S.ops.filter(o => !(o.by === 'S' && o.aid === ag.id && !o.caught)); }
const opOf = ag => (S.ops || []).find(o => o.by === 'S' && o.aid === ag.id);

/* ---------- deciding a captive's fate (on your turn) ---------- */
function captiveDo(c, k) {
  const human = !!c.op, op = human ? (S.ops || []).find(o => o.aid === c.op) : null, who = () => (typeof FULL !== 'undefined' && FULL[c.f]) || FAC[c.f][0];
  const done = () => { S.captives = S.captives.filter(x => x !== c); };
  if (k === 'ask') {
    if (Math.random() < clamp(1 - c.loy / 120, .15, .85)) {
      c.known = true;
      if (!human) S.plans[c.f] = Math.max(S.plans[c.f] || 0, S.turn + 2);
      return `${c.name} talks. He was sent by the ${who()}${human ? '' : `, whose anger toward you stands at ${S.anger[c.f]}. You also learn their army plans for 2 seasons`}.`;
    }
    done(); if (op) op.fate = { k: 'dead', by: 'S' };
    return `${c.name} dies under questioning without saying who sent him (loyalty ${c.loy}).`;
  }
  if (k === 'turn') {
    done();
    if (Math.random() < clamp(.35 + (100 - c.loy) / 200 + (c.known ? .1 : 0), .2, .8)) {
      if (human) { op.caught = null; op.turned = true; op.until = S.turn + 4; const cap = CAP[c.f]; if (cap) S.spies[cap] = Math.max(S.spies[cap] || 0, S.turn + 4); }
      else { S.moles.push({ id: c.id, f: c.f, at: c.at, until: S.turn + 4, skill: c.skill, loy: c.loy, name: c.name, turned: true }); S.cd[c.f] = (S.cd[c.f] || 0) + 2; S.plans[c.f] = Math.max(S.plans[c.f] || 0, S.turn + 4); }
      return `${c.name} agrees to work for you. For 4 seasons he sends his master false reports${human ? ', his missions come to nothing, and you can see into their capital' : `: the ${who()}'s next army is delayed 2 seasons and you can see their army plans`}.`;
    }
    if (human) op.fate = { k: 'escaped', by: 'S' }; else anger(c.f, 10);
    return `${c.name} pretends to agree, then escapes to his master${human ? '' : `. The ${who()} learn of your attempt (anger +10)`}.`;
  }
  if (k === 'ransom') {
    const amt = Math.round(25 + c.skill / 2); done(); S.gold += amt;
    if (human) op.fate = { k: 'ransom', amt, by: 'S' }; else S.anger[c.f] = Math.max(0, S.anger[c.f] - 5);
    return `The ${who()} pay ${amt} hon for ${c.name}'s return${human ? '' : ' and are quietly grateful (anger −5)'}.`;
  }
  if (k === 'kill') {
    done(); S.loy = clamp(S.loy + 2, 0, 100);
    if (human) op.fate = { k: 'dead', by: 'S' }; else if (c.known) anger(c.f, 5);
    return `${c.name} is executed in ${F[c.at].n}. Your people take heart (+2 loyalty)${!human && c.known ? `; the ${who()} are angered (+5)` : ''}.`;
  }
}
/* shown on your turn while a captive waits */
function captiveModal() {
  if (!S || !S.captives || !S.captives.length || !$('#modal').hidden) return false;
  if (S.mp && !(typeof MP !== 'undefined' && MP.myTurn())) return false;
  const c = S.captives[0], amt = Math.round(25 + c.skill / 2);
  modal(`<p class="kick">Counter-espionage · ${F[c.at].n}</p><h2>A spy is caught: ${esc(c.name)}</h2><p>${c.known ? `He was sent by the <b>${FULL[c.f] || FAC[c.f][0]}</b>.` : 'Nobody yet knows who sent him.'} Skill ${c.skill}, loyalty ${c.loy}.</p>`,
    [...(c.known ? [] : [['<b>Interrogate</b><small>He may name his master (less likely if loyal), or die without a word</small>', 'ask']]),
      ['<b>Turn him</b><small>Double agent for 4 seasons, feeding his master false reports. He may escape instead</small>', 'turn'],
      [`<b>Ransom him back</b><small>His master pays ${amt} hon for his return</small>`, 'ransom'],
      ['<b>Execute him</b><small>His spying ends; your people take heart (+2 loyalty)</small>', 'kill']]
      .map(([l, k]) => [l, () => { const r = captiveDo(c, k); log(r, 'g'); closeM(); render(); if (!S.mp) save(); modal(`<p class="kick">${F[c.at].n}</p><p>${r}</p>`, [['Continue', () => { closeM(); captiveModal(); }, 'pri']]); }, 'choice']));
  return true;
}

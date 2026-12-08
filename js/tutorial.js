/* Guided tutorial: plays out in the real first season, one highlighted step at a time.
   Steps either wait for the player to do something (done) or show a Next button. */
'use strict';
const TUT_KEY = 'swarajya-tutorial-done';
const tutDone = () => { try { return localStorage.getItem(TUT_KEY) === '1'; } catch (e) { return false; } };
const tutMarkDone = () => { try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { } };
let TUT = null;

/* track actions the steps wait for */
(function wrap() {
  const a = assault; assault = function (...x) { if (TUT) TUT.flags.attacked = 1; return a.apply(this, x); };
  const m = runMission; runMission = function (...x) { if (TUT) TUT.flags.mission = 1; return m.apply(this, x); };
})();

const nodeEl = id => document.querySelector(`.node[data-f="${id}"] circle[r="12"]`);
const q1 = s => document.querySelector(s);

function tutPickTargets() {
  const home = mine().sort((a, b) => tot(S.nodes[b]) - tot(S.nodes[a]))[0];
  VIS = visMap();
  const hostile = ADJ[home].filter(k => hostileTo(k) && !Object.values(CAP).includes(k) && !isSea(home, k)).sort((a, b) => enemyDef(a) - enemyDef(b));
  const target = hostile[0] || null;
  const spyPool = Object.keys(S.nodes).filter(k => k !== target && hostileTo(k) && VIS[k] === 2 && S.nodes[k].o !== 'N');
  const spy = spyPool.sort((a, b) => S.nodes[b].lv.walls - S.nodes[a].lv.walls)[0] || Object.keys(S.nodes).find(k => k !== target && hostileTo(k)) || null;
  return { home, target, spy };
}
function tutReinforce() {
  const n = S.nodes[TUT.home], t = TUT.target; if (!t) return 0; let added = 0;
  while (added < 120 && winP(atkStr(n.u, n.hp, (n.fat || 0) + 12, true, 0, t), enemyDef(t)) < .8) { n.u.inf += 10; added += 10; }
  return added;
}

const STEPS = [
  { title: 'Welcome', text: () => `Welcome, ${SC.ruler}. This tutorial walks you through every part of the game in your real first season: about five minutes. Skip it any time with the button below.`, next: true,
    enter: () => { if (S.gold < 200) { const add = 200 - S.gold; S.gold = 200; log(`Your treasurer sets aside ${add} hon for your first season.`, 'g'); } } },
  { title: 'Your realm', el: () => q1('#map'), text: () => `This is the campaign map. Saffron forts are yours; each colour is a rival power (key at the bottom). Dotted brown lines are roads, blue dotted lines are sea lanes. Drag to pan, and pinch, scroll or use + and − to zoom.`, next: true },
  { title: 'Select your fort', el: () => nodeEl(TUT.home), text: () => `Tap ${F[TUT.home].n}, your strongest fort. The saffron tag shows how many troops are there; the thin bar under it is their health.`, done: () => S.sel === TUT.home },
  { title: 'The command card', el: () => q1('#ctx'), text: () => `Every fort opens a card like this. The Orders tab shows its troops, their health and fatigue, and the fort's morale. Unhappy forts (morale below 25) can rise up against you.`, next: true },
  { title: 'Recruit troops', el: () => q1('#ctx [data-tab="rec"]'), text: () => 'Open the Recruit tab.', done: () => SUB === 'rec', enter: () => { S.sel = TUT.home; } },
  { title: 'Raise infantry', el: () => q1('#ctx [data-u="inf"]'), text: () => `Recruit 10 ${UN[0].n.toLowerCase()}. Recruiting is free of actions: it only costs hon. New recruits rest one season before they can march. Archers, cavalry, elephants and cannon unlock with barracks and tech.`, done: () => S.nodes[TUT.home].rec.inf > 0 },
  { title: 'Build', el: () => q1('#ctx [data-tab="bld"]'), text: () => 'Now open the Build tab.', done: () => SUB === 'bld' },
  { title: 'Improve the fort', el: () => q1('#ctx [data-b="fields"]:not([disabled])') || q1('#ctx [data-b]:not([disabled])'), text: () => 'Start a building project. Fields feed your army, markets earn hon, walls defend, barracks unlock better troops, watchtowers see further and dockyards build ships. One project per fort each season.', done: () => S.nodes[TUT.home].built === S.turn },
  { title: 'Govern', el: () => q1('#ctx [data-tab="gov"]'), text: () => 'Open the Govern tab.', done: () => SUB === 'gov' },
  { title: 'Keeping the peace', el: () => q1('#ctx'), text: () => 'Festivals, patrols and tax relief raise a fort’s morale. Use them on newly conquered forts: their people resent you at first. You don’t need to do one now.', next: true },
  { title: 'The details panel', el: () => q1('#info'), text: () => 'The side panel never has buttons: it explains the numbers behind your choices, for the fort you selected and for your whole kingdom. On a phone it sits below the map.', next: true },
  { title: 'Tech tree', el: () => q1('[data-pop="reform"]'), text: () => 'The top bar holds kingdom-wide decisions. Open the Tech tree.', done: () => POP === 'reform', enter: () => { S.sel = null; SUB = null; } },
  { title: 'Choose a tech', el: () => q1('#pop .tech.open'), text: () => 'Five branches, three tiers each; a tier unlocks when you finish one tech from the tier below. Tap any bright tech to read it.', done: () => !!TECHSEL },
  { title: 'Start research', el: () => q1('#pop [data-r]'), text: () => 'Press Research. You pay now and the tech takes effect after a few seasons. One at a time.', done: () => !!S.ref.cur },
  { title: 'Diplomacy', el: () => q1('[data-pop="diplo"]'), text: () => 'Open Diplomacy.', done: () => POP === 'diplo' },
  { title: 'Anger, envoys and treaties', el: () => q1('#pop'), text: () => `Every power has an anger level. Past ${TH0()} it sends armies against you; past ${TH1()} it is all-out war, and angry powers may ally against you. Under Balance of power you can ally with a rival against any power that grows too strong. Envoys calm them; peace and military-access treaties come once anger is low.${Object.keys(RIV).length ? ` ${Object.keys(RIV).map(k => FAC[k][0]).join(' and ')} resent whoever courts the other.` : ''}`, next: true },
  { title: 'Spies', el: () => q1('[data-pop="intel"]'), text: () => 'Open Spies.', done: () => POP === 'intel' },
  { title: 'Your agents', el: () => q1('#pop'), text: () => 'Each agent has loyalty and skill. Hire up to four. You will send one into an enemy fort in a moment.', next: true },
  { title: 'More menus', el: () => q1('.acts'), text: () => 'Treasury sets taxes. Market buys and sells grain, wood, stone, iron, horses and saltpetre with powers you are not at war with; prices follow supply and demand. Tap Res on the map to see which forts hold iron, horses or saltpetre. Threats lists every enemy army marching on you, with arrival times. Chronicle keeps the full history. A red dot means something needs your attention.', next: true, enter: () => { POP = null; } },
  { title: 'Prepare to attack', el: () => q1('#ctx [data-c="march"]'), text: () => `Your generals have brought reinforcements to ${F[TUT.home].n} for this lesson. Press March / attack.`, done: () => MODE === TUT.home, skip: () => !TUT.target,
    enter: () => { const n = tutReinforce(); if (n) log(`${n} reinforcements reach ${F[TUT.home].n} for your first battle.`, 'g'); POP = null; S.sel = TUT.home; SUB = 'orders'; } },
  { title: 'Choose a target', el: () => nodeEl(TUT.target), text: () => `Glowing forts are in reach. The badge shows your odds of victory. Blue rings (if any) are cavalry rides: two roads in one season. Tap ${F[TUT.target].n}.`, done: () => !!q1('#odds'), skip: () => !TUT.target },
  { title: 'Commit your troops', el: () => q1('#mbox [data-mb="0"]'), text: () => 'Sliders choose how many of each unit to send; the odds and fatigue update as you move them. Cannon and elephants are strongest against walls; cavalry is weak there. Press Attack.', done: () => !!TUT.flags.attacked, skip: () => !TUT.target },
  { title: 'After the battle', el: () => nodeEl(TUT.target), text: () => `${S.nodes[TUT.target].o === 'S' ? `${F[TUT.target].n} is yours.` : 'The assault failed this time; it happens.'} Battles kill and wound: survivors come out tired and hurt, and fight weaker until they rest a season in your fort. Cannon can bombard neighbouring forts from range, and the Besiege order starves a garrison season by season.`, next: true, skip: () => !TUT.target },
  { title: 'Send a spy', el: () => nodeEl(TUT.spy), text: () => `Now tap ${F[TUT.spy].n}, an enemy fort.`, done: () => S.sel === TUT.spy, skip: () => !TUT.spy, enter: () => { if (spiesIdle() < 1) S.agents.push(newAgent()); } },
  { title: 'Slip him inside', el: () => q1('#ctx [data-c="spy"]'), text: () => 'Enemy cards show what you know and every way to strike. Press Send spy.', done: () => !!agentAt(TUT.spy), skip: () => !TUT.spy },
  { title: 'Run a mission', el: () => q1('#ctx [data-ms]'), text: () => 'Your agent is inside. Pick a mission: each shows its odds of success and of being caught. If he is caught, his loyalty decides whether he confesses who sent him.', done: () => !!TUT.flags.mission, skip: () => !TUT.spy },
  { title: 'End the season', el: () => q1('#endBtn'), text: () => 'Each regiment acts once a season. When your orders are given, press End season. Enemies move, troops heal, and events may ask for your judgement.', done: () => S.turn > TUT.turn0, enter: () => { S.sel = null; SUB = null; POP = null; } },
  { title: 'You are ready', text: () => `That is everything. Watch the season report, keep fort morale up, and don’t anger every power at once. ${S.cfg.mode === 'conquest' ? `Goal: ${SC.goal.forts} forts including ${SC.goal.keys.map(k => F[k].n).join(' and ')}.` : ''} Menu → How to play has a summary any time.`, next: true, last: true }
];

function tutStart() {
  TUT = { i: -1, flags: {}, turn0: S.turn, entered: -1, ...tutPickTargets() };
  if (!document.getElementById('tutRing')) document.body.insertAdjacentHTML('beforeend', '<div id="tutRing" class="tut-ring" hidden></div><div id="tutCard" class="tut-card" hidden role="dialog" aria-live="polite"></div>');
  tutAdvance(); clearInterval(tutStart.iv); tutStart.iv = setInterval(tutTick, 250);
}
function tutAdvance() {
  if (!TUT) return;
  do { TUT.i++; } while (TUT.i < STEPS.length && STEPS[TUT.i].skip && STEPS[TUT.i].skip());
  if (TUT.i >= STEPS.length) { tutEnd(true); return; }
  const st = STEPS[TUT.i]; if (st.enter) st.enter(); TUT.entered = TUT.i;
  render(); save(); tutDraw();
}
function tutEnd(finished) {
  clearInterval(tutStart.iv); TUT = null; tutMarkDone(); if (typeof Account !== 'undefined' && Account.profile && !Account.profile.tutorialDone) { Account.profile.tutorialDone = true; Account.be.updateProfile({ tutorialDone: true }).catch(() => { }); }
  const r = $('#tutRing'), c = $('#tutCard'), hn = $('#hint'); if (hn) hn.style.visibility = ''; if (r) r.hidden = true; if (c) c.hidden = true;
  if (!finished) log('Tutorial skipped. Menu → Replay tutorial brings it back.');
  if (S && !$('#game').hidden) { render(); save(); }
}
function tutTick() {
  if (!TUT || !S || $('#game').hidden) return;
  const st = STEPS[TUT.i]; if (!st) return;
  if (st.done && st.done()) { tutAdvance(); return; }
  tutPlace();
}
function tutDraw() {
  const st = STEPS[TUT.i], c = $('#tutCard'), shown = STEPS.filter(x => !x.skip || !x.skip()), pos = shown.indexOf(st) + 1;
  c.innerHTML = `<div class="tut-top"><span>Tutorial · ${pos} of ${shown.length}</span><button class="tut-skip" id="tutSkip">Skip tutorial</button></div><b>${st.title}</b><p>${st.text()}</p>${st.next ? `<button class="btn pri sm" id="tutNext">${st.last ? 'Start playing' : 'Next'}</button>` : '<p class="tut-do">☝ Do the highlighted action to continue.</p>'}`;
  c.hidden = false;
  $('#tutSkip').onclick = e => { e.stopPropagation(); tutEnd(false); };
  const nb = $('#tutNext'); if (nb) nb.onclick = e => { e.stopPropagation(); if (st.last) tutEnd(true); else tutAdvance(); };
  tutPlace();
}
function tutPlace() {
  if (!TUT) return;
  const hint = $('#hint'); if (hint) hint.style.visibility = 'hidden';
  const st = STEPS[TUT.i], ring = $('#tutRing'), card = $('#tutCard'), el = st.el ? st.el() : null;
  if (TUT.entered === TUT.i && card.dataset.step !== String(TUT.i)) { card.dataset.step = TUT.i; }
  if (el && el.getClientRects().length) {
    const r = el.getBoundingClientRect(), pad = el.id === 'map' ? -8 : 6;
    Object.assign(ring.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    ring.hidden = false; ring.classList.toggle('big', r.width > 300);
  } else ring.hidden = true;
  const mob = matchMedia('(max-width:700px)').matches;
  if (mob) { card.style.left = ''; card.style.top = ''; let low = false; if (el && el.getClientRects().length) { const r = el.getBoundingClientRect(); low = r.top + r.height / 2 > innerHeight / 2 || r.height > innerHeight * .5; } card.classList.toggle('atop', low || !el); card.classList.toggle('abot', !!el && !low); return; }
  const W = card.offsetWidth, Hh = card.offsetHeight;
  if (el && el.getClientRects().length) {
    const r = el.getBoundingClientRect();
    let x = r.left + r.width / 2 - W / 2, y = r.bottom + 14;
    const box = el.closest && el.closest('#ctx,#pop,.mb');
    if (box && el !== box) { const b = box.getBoundingClientRect(); x = b.right + 14 + W < innerWidth ? b.right + 14 : b.left - W - 14; y = r.top - 10; if (x < 8) { x = b.left; y = b.bottom + 12; } }
    else if (r.width > 300 || r.height > 300) { x = 16; y = innerHeight - Hh - 16; }
    else if (y + Hh > innerHeight - 8) y = r.top - Hh - 14;
    if (y < 8) { y = 8; x = r.right + 14 > innerWidth - W ? r.left - W - 14 : r.right + 14; }
    card.style.left = clamp(x, 8, innerWidth - W - 8) + 'px'; card.style.top = clamp(y, 8, innerHeight - Hh - 8) + 'px';
  } else { card.style.left = (innerWidth - W) / 2 + 'px'; card.style.top = Math.max(70, (innerHeight - Hh) / 2) + 'px'; }
}
addEventListener('resize', () => tutPlace());

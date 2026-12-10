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
  const tr = trade; trade = function (...x) { if (TUT) TUT.flags.traded = 1; return tr.apply(this, x); };
})();

const nodeEl = id => document.querySelector(`.node[data-f="${id}"] .far circle`); // the fort's medallion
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
  { title: 'Welcome', text: () => `Welcome, ${SC.ruler}. This tutorial plays out in your real first season and takes about seven minutes. While it runs, only the highlighted control works, so you can’t get lost. Skip it any time.`, next: true,
    enter: () => { if (S.gold < 220) { const add = 220 - S.gold; S.gold = 220; log(`Your treasurer sets aside ${add} hon for your first season.`, 'g'); } S.res.wood = Math.max(S.res.wood || 0, 40); } },
  { title: 'Your realm', el: () => q1('#map'), text: () => `This is the campaign map. Saffron forts are yours; each colour is a rival power (the key is at the bottom left). Brown dotted lines are roads, blue ones sea lanes. Drag to pan; pinch, scroll or use + and − to zoom.`, next: true },
  { title: 'Around the edges', el: () => q1('.rail'), text: () => 'Kingdom-wide decisions live in this menu on the left (along the bottom on a phone). The date and your goal are at the top left, End season at the bottom right.', next: true },
  { title: 'Your resources', el: () => q1('#stats'), text: () => 'Hon (money) and grain, plus wood, stone, iron, horses and saltpetre. The small green or red number is what you gain or lose each season. Troops and buildings cost hon and goods: cavalry need horses, cannon need iron and saltpetre, walls need stone.', next: true },
  { title: 'Select your fort', el: () => nodeEl(TUT.home), text: () => `Tap ${F[TUT.home].n}, your strongest fort. The saffron tag shows its troops; the thin bar under it is their health.`, done: () => S.sel === TUT.home },
  { title: 'The command card', el: () => q1('#ctx'), text: () => `Every fort opens a card like this. Orders shows its troops, their health and fatigue, and the fort’s morale. Forts with morale below 25 can rise up against you.`, next: true },
  { title: 'Recruit troops', el: () => q1('#ctx [data-tab="rec"]'), text: () => 'Open the Recruit tab.', done: () => SUB === 'rec', enter: () => { S.sel = TUT.home; } },
  { title: 'Raise infantry', el: () => q1('#ctx [data-u="inf"]'), text: () => `Recruit 10 ${UN[0].n.toLowerCase()}. Each row shows its cost in hon and goods; if you are short, it says what is missing. New recruits rest one season before they can march.`, done: () => S.nodes[TUT.home].rec.inf > 0 },
  { title: 'Build', el: () => q1('#ctx [data-tab="bld"]'), text: () => 'Now open the Build tab.', done: () => SUB === 'bld' },
  { title: 'Improve the fort', el: () => q1('#ctx [data-b="fields"]:not([disabled])') || q1('#ctx [data-b]:not([disabled])'), text: () => 'Start a building project. Fields feed your army, markets earn hon, walls defend and barracks unlock better troops. Stud farms, quarries, iron mines and saltpetre works can go anywhere, but produce 2 to 3 times more in the right region. One project per fort each season.', done: () => S.nodes[TUT.home].built === S.turn },
  { title: 'Govern', el: () => q1('#ctx [data-tab="gov"]'), text: () => 'Open the Govern tab.', done: () => SUB === 'gov' },
  { title: 'Keeping the peace', el: () => q1('#ctx'), text: () => 'Festivals, patrols and tax relief raise a fort’s morale, and higher morale also means more production. Use them on newly conquered forts: their people resent you at first.', next: true },
  { title: 'See it up close', el: () => q1('#ctx [data-c="look"]'), text: () => 'Press View to zoom in on your fort.', done: () => NEAR, skip: () => NEAR, enter: () => { SUB = 'orders'; } },
  { title: 'Your fort, as it stands', el: () => q1('#map'), text: () => 'Zoomed in, each fort is drawn as it really is: walls and towers by level, every building you add, the garrison at the gate, scaffolding on this season’s project, siege camps and unrest. Zoom out and the simple markers return.', next: true },
  { title: 'Back to the whole map', el: () => q1('#zFit'), text: () => 'Press Fit to see the whole map again.', done: () => !NEAR, enter: () => { S.sel = null; SUB = null; } },
  { title: 'Where the resources are', el: () => q1('#zRes'), text: () => 'Press Res to see which forts hold iron, horses, saltpetre or extra timber and stone. Conquering them grows your supply.', done: () => RESV },
  { title: 'Regional resources', el: () => q1('#map'), text: () => 'Coloured tags under a fort name its regional goods. Every fort gives a little wood and stone; the rest must be won, bought, or produced with the right building. Press Res again any time to hide the tags.', next: true, enter: () => { } },
  { title: 'The Details panel', el: () => q1('#kingInfo > h4'), text: () => 'The panel on the right explains the numbers behind your choices. Its sections fold away: open Kingdom accounts.', done: () => OPENBOX === 'kingInfo',
    enter: () => { if (RESV) { RESV = false; $('#zRes').classList.remove('on'); } $('#game').classList.remove('sideshut'); } },
  { title: 'One section at a time', el: () => q1('#kingInfo'), text: () => 'Income and upkeep, season by season. Opening a section folds the others. On a phone the panel slides up from the Details button and hides again when you open a menu.', next: true },
  { title: 'Tech tree', el: () => q1('[data-pop="reform"]'), text: () => 'Open the Tech tree.', done: () => POP === 'reform', enter: () => { if (matchMedia('(max-width:700px)').matches) $('#game').classList.add('sideshut'); } },
  { title: 'Choose a tech', el: () => q1('#pop .tech.open'), text: () => 'Five branches, three tiers each; a tier unlocks when you finish one tech from the tier below. Some techs raise production of a resource by half. Tap any bright tech.', done: () => !!TECHSEL },
  { title: 'Start research', el: () => q1('#pop [data-r]'), text: () => 'Press Research. You pay now and the tech takes effect after a few seasons.', done: () => !!S.ref.cur },
  { title: 'The market', el: () => q1('[data-pop="market"]'), text: () => 'Open the Market.', done: () => POP === 'market', skip: () => !partners().length },
  { title: 'Buy some wood', el: () => q1('#pop [data-mt="buy:wood:10"]'), text: () => 'You trade only with powers not at war with you. Prices follow supply and demand: buying pushes a price up, selling pushes it down. Buy 10 wood.', done: () => !!TUT.flags.traded, skip: () => !partners().length || !canBuy('wood') },
  { title: 'Standing orders', el: () => q1('#pop [data-sec="order"] > h5'), text: () => 'Menus fold into sections like this one. Here you can also leave a standing order that fills when the price reaches your limit. Nothing to do now.', next: true, skip: () => !partners().length },
  { title: 'Diplomacy', el: () => q1('[data-pop="diplo"]'), text: () => 'Open Diplomacy.', done: () => POP === 'diplo' },
  { title: 'Anger, envoys and treaties', el: () => q1('#pop [data-sec="rel"]'), text: () => `Every power has an anger level. Past ${TH0()} it sends armies against you; past ${TH1()} it is all-out war. Envoys calm them; treaties bring peace or military access.`, next: true, enter: () => { OPENSEC.diplo = 'rel'; } },
  { title: 'The other powers', el: () => q1('#pop [data-sec="riv"] > h5'), text: () => 'Open “Between the other powers”.', done: () => OPENSEC.diplo === 'riv' },
  { title: 'Rivals have their own wars', el: () => q1('#pop [data-sec="riv"]'), text: () => 'Your rivals expand into the chiefs’ lands, fight each other and sign pacts against whoever grows too strong, you included. A power busy at war sends fewer armies at you: use it.', next: true },
  { title: 'Spies', el: () => q1('[data-pop="intel"]'), text: () => 'Open Spies.', done: () => POP === 'intel' },
  { title: 'Your agents', el: () => q1('#pop'), text: () => 'Each agent has loyalty and skill. Hire up to four. You will send one into an enemy fort in a moment.', next: true },
  { title: 'More menus', el: () => q1('.rail'), text: () => 'Treasury sets taxes. Threats lists every enemy army marching on you and when it arrives. Chronicle keeps the full history of your reign. Menu has settings, How to play and this tutorial.', next: true, enter: () => { POP = null; } },
  { title: 'Prepare to attack', el: () => q1('#ctx [data-c="march"]'), text: () => `Your generals have brought reinforcements to ${F[TUT.home].n} for this lesson. Press March / attack.`, done: () => MODE === TUT.home, skip: () => !TUT.target,
    enter: () => { const n = tutReinforce(); if (n) log(`${n} reinforcements reach ${F[TUT.home].n} for your first battle.`, 'g'); POP = null; S.sel = TUT.home; SUB = 'orders'; } },
  { title: 'Choose a target', el: () => nodeEl(TUT.target), text: () => `Glowing forts are in reach. The badge shows your odds of victory; blue rings are cavalry rides, two roads in one season. Tap ${F[TUT.target].n}.`, done: () => !!q1('#odds'), skip: () => !TUT.target },
  { title: 'Commit your troops', el: () => q1('#mbox [data-mb="0"]'), also: () => $$('#mbox [data-s]'), text: () => 'Sliders choose how many of each unit to send; the odds and fatigue update as you move them. Cannon and elephants are strongest against walls. Press Attack.', done: () => !!TUT.flags.attacked, skip: () => !TUT.target },
  { title: 'After the battle', el: () => nodeEl(TUT.target), text: () => `${S.nodes[TUT.target].o === 'S' ? `${F[TUT.target].n} is yours, with its regional resources.` : 'The assault failed this time; it happens.'} Survivors come out tired and hurt, and fight weaker until they rest a season in a fort.`, next: true, skip: () => !TUT.target },
  { title: 'Send a spy', el: () => nodeEl(TUT.spy), text: () => `Now tap ${F[TUT.spy].n}, an enemy fort.`, done: () => S.sel === TUT.spy, skip: () => !TUT.spy, enter: () => { if (spiesIdle() < 1) S.agents.push(newAgent()); S.sel = null; } },
  { title: 'Slip him inside', el: () => q1('#ctx [data-c="spy"]'), text: () => 'Enemy cards show what you know and every way to strike. Press Send spy.', done: () => !!agentAt(TUT.spy), skip: () => !TUT.spy },
  { title: 'Run a mission', el: () => q1('#ctx [data-ms]'), also: () => $$('#ctx [data-ms]'), text: () => 'Your agent is inside. Pick any mission: each shows its odds of success and of being caught. A caught agent with low loyalty may confess who sent him.', done: () => !!TUT.flags.mission, skip: () => !TUT.spy },
  { title: 'End the season', el: () => q1('#endBtn'), text: () => 'Each regiment acts once a season. When your orders are given, press End season. Enemies move, troops heal, resources come in and events may ask for your judgement.', done: () => S.turn > TUT.turn0, enter: () => { S.sel = null; SUB = null; POP = null; } },
  { title: 'You are ready', text: () => `That is everything. ${S.cfg.mode === 'conquest' ? `Your goal: ${SC.goal.forts} forts including ${SC.goal.keys.map(k => F[k].n).join(' and ')}.` : ''} Next time, try the Open world game type for a fair start against every power, play a campaign as a different side, or raise the difficulty. Menu → How to play has a summary any time.`, next: true, last: true },
];

/* while the tutorial runs, only the highlighted control (and panning the map) responds */
const TUT_FREE = '#tutCard, .battle, #toast';
function tutAllowed(t) {
  if (!TUT || !t || !t.closest) return true;
  if (t.closest(TUT_FREE)) return true;
  const st = STEPS[TUT.i]; if (!st) return true;
  const els = [...(st.next ? [] : [st.el && st.el()]), ...(st.also ? st.also() : [])].filter(Boolean);
  return els.some(e => { const root = e.closest('.node') || e; return root === t || root.contains(t); });
}
function tutNudge() { const c = $('#tutCard'), r = $('#tutRing'); [c, r].forEach(x => { if (!x) return; x.classList.remove('nudge'); void x.offsetWidth; x.classList.add('nudge'); }); }
['click', 'dblclick', 'input', 'change', 'submit'].forEach(ev => document.addEventListener(ev, e => { if (!TUT || $('#game').hidden || tutAllowed(e.target)) return; e.stopPropagation(); e.preventDefault(); if (ev === 'click') tutNudge(); }, true));
document.addEventListener('keydown', e => { if (TUT && !$('#game').hidden && !tutAllowed(e.target) && e.key !== 'Tab') { e.stopPropagation(); e.preventDefault(); } }, true);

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

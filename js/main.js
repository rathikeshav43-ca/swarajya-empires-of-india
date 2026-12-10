/* Swarajya boot: home screen, campaign setup, season flow, victory and defeat. */
'use strict';
function miniMap(sc) {
  const v = sc.view, N = sc.nodes, init = sc.init;
  const col = k => (sc.fac[k] || sc.fac.N)[1];
  return `<svg viewBox="${v.join(' ')}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="background:${sc.seaLanes.length ? sc.sea : sc.land}">
  <g style="--landc:${sc.land};--seac:${sc.sea}"><rect x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" fill="${sc.land}"/>${sc.bg.replace(/class="sea"/g, `fill="${sc.sea}"`).replace(/class="land"/g, `fill="${sc.land}"`).replace(/<text[^>]*>[^<]*<\/text>/g, '').replace(/class="river"/g, 'fill="none" stroke="#2f5566" stroke-width="3"').replace(/class="ridge"/g, 'fill="none" stroke="#5a5038" stroke-width="5" stroke-dasharray="2 9"').replace(/class="coast"/g, 'fill="none" stroke="#5e7a68" stroke-width="2"')}</g>
  ${sc.roads.map(([a, b]) => `<line x1="${N[a].x}" y1="${N[a].y}" x2="${N[b].x}" y2="${N[b].y}" stroke="#6e5a3e" stroke-width="3" stroke-dasharray="6 5"/>`).join('')}
  ${(sc.seaLanes || []).map(([a, b]) => `<line x1="${N[a].x}" y1="${N[a].y}" x2="${N[b].x}" y2="${N[b].y}" stroke="#3d7392" stroke-width="3" stroke-dasharray="2 6"/>`).join('')}
  ${Object.entries(N).map(([k, n]) => `<circle cx="${n.x}" cy="${n.y}" r="${init[k][0] === 'S' ? 16 : 11}" fill="${col(init[k][0])}" stroke="#0c120e" stroke-width="3"/>`).join('')}</svg>`;
}
function home() {
  const fav = typeof Account !== 'undefined' && Account.profile ? Account.profile.realm : null;
  $('#scens').innerHTML = Object.values(SCEN).sort((a, b) => (b.id === fav) - (a.id === fav)).map(sc => `<div class="scard">${miniMap(sc)}<div class="b"><span class="era">${sc.era}</span><h3>${sc.title}</h3><p>${sc.blurb}</p><p class="inc" style="flex:0">Powers: ${Object.entries(sc.fac).filter(([k]) => k !== 'S').map(([, v]) => v[0]).join(', ')}.</p><div class="row"><button class="btn pri" data-new="${sc.id}">New campaign</button>${hasSave(sc.id) ? `<button class="btn" data-cont="${sc.id}">Continue</button>` : ''}</div></div></div>`).join('');
  $$('[data-new]').forEach(b => b.onclick = () => setupDialog(b.dataset.new));
  $$('[data-cont]').forEach(b => b.onclick = () => { const s = load(b.dataset.cont); if (!s) return; loadScenario(s.sc, s.cfg && s.cfg.as); S = s; enterGame(); });
}
function setupDialog(id) {
  const sc = SCEN[id], warn = hasSave(id);
  modal(`<p class="kick">${sc.era}</p><h2>${sc.title}</h2>
  <p class="inc">Play as</p><div class="opt">${playableSides(sc).map(([k, v, t], i) => `<label><input type="radio" name="as" value="${k}" ${i === 0 ? 'checked' : ''}><span><b><i class="swatch" style="background:${v[1]}"></i>${v[0]}</b><small>${t}${i === 0 ? ' (the main story)' : ''}</small></span></label>`).join('')}</div>
  <p class="inc">Difficulty</p><div class="opt">${DIFF.map((d, i) => `<label><input type="radio" name="diff" value="${i}" ${i === 1 ? 'checked' : ''}><span><b>${d.n}</b><small>${d.d}</small></span></label>`).join('')}</div>
  <p class="inc">Game type</p><div class="opt"><label><input type="radio" name="world" value="story" checked><span><b>Historical storyline</b><small>Start as history did, with the real forts and armies. Rivals are slow to anger, so you can grow while managing them. At the end your reign is compared with what really happened.</small></span></label><label><input type="radio" name="world" value="open"><span><b>Open world</b><small>Endless play. Every power, you included, starts with its capital, the same number of forts and the same troops. Armies grow with the forts each power holds, and rivals anger faster.</small></span></label></div>
  <div id="storyModes"><p class="inc">Storyline goal</p><div class="opt">${Object.entries(MODES).filter(([k]) => k !== 'endless').map(([k, m]) => `<label><input type="radio" name="mode" value="${k}" ${k === 'conquest' ? 'checked' : ''}><span><b>${m.n}</b><small>${m.d}${k === 'conquest' ? ` Goal here: ${sc.goal.forts} forts including ${sc.goal.keys.map(x => sc.nodes[x].n).join(' and ')}.` : ''}</small>${k === 'limited' ? ' <select id="lim"><option>30</option><option selected>40</option><option>60</option><option>80</option></select> seasons' : k === 'score' ? ' target <select id="tgt"><option>1000</option><option selected>1500</option><option>2500</option></select>' : ''}</span></label>`).join('')}</div></div>
  <div class="opt"><label><input type="checkbox" id="tutOn" ${tutDone() ? '' : 'checked'}><span><b>Start with the tutorial</b><small>A guided first season that shows every feature as you use it. You can skip it at any point.</small></span></label></div>
  ${Account.freeUser() ? '<p class="inc" style="color:var(--saf2)">Free plan: this uses today\u2019s one new campaign.</p>' : ''}
  ${warn ? '<p class="inc" style="color:var(--red)">This replaces your saved campaign on this map.</p>' : ''}`,
    [['Begin', async () => { const world = document.querySelector('[name=world]:checked').value, as = document.querySelector('[name=as]:checked').value; const cfg = { as, diff: +document.querySelector('[name=diff]:checked').value, world, mode: world === 'open' ? 'endless' : document.querySelector('[name=mode]:checked').value, start: world === 'open' ? 'fair' : 'hist', limit: +$('#lim').value, target: +$('#tgt').value }; const tut = $('#tutOn').checked && as === 'S'; if (!(await Account.gateNewCampaign())) return; closeM(); wipe(id); newState(id, cfg); enterGame(); await playIntro(); if (tut) tutStart(); else howTo(); }, 'pri'], ['Cancel', closeM]]);
  document.querySelectorAll('[name=as]').forEach(r => r.onchange = () => { const hero = document.querySelector('[name=as]:checked').value === 'S'; $('#tutOn').disabled = !hero; if (!hero) $('#tutOn').checked = false; });
  document.querySelectorAll('[name=world]').forEach(r => r.onchange = () => { $('#storyModes').hidden = document.querySelector('[name=world]:checked').value === 'open'; });
}

function enterGame() {
  repairState(S); initEconomy(); spyInit(); S.allies = S.allies || {}; S.battleQ = S.battleQ || []; if (S.gc === undefined) S.gc = false; if (S.cfg.anim === undefined) S.cfg.anim = true;
  MODE = null; SUB = null; POP = null; PEND = []; TECHSEL = null;
  $('#home').hidden = true; $('#game').hidden = false; scrollTo(0, 0); document.title = SC.title;
  { let pref = null; try { pref = localStorage.getItem('swarajya-side'); } catch (e) { } $('#game').classList.toggle('sideshut', matchMedia('(max-width:700px)').matches || pref === '0'); }
  drawStatic(); fitView(); if (matchMedia('(max-width:700px)').matches) { const m = mine(); if (m.length) { const xs = m.map(k => F[k].x), ys = m.map(k => F[k].y); zoomAt(1 / 1.8, xs.reduce((a, b) => a + b) / xs.length, ys.reduce((a, b) => a + b) / ys.length); centreOn(m[0]); } } planMoves(); render(); save();
}
function goHome() {
  if (typeof SND !== 'undefined') SND.setMood('menu', true);
  if (typeof Account !== 'undefined' && Account.flushSave) Account.flushSave();
  if (typeof MP !== 'undefined' && MP.active()) MP.detach(); if (TUT) tutEnd(false); closeM(); POP = null; $('#game').hidden = true; $('#home').hidden = false; document.title = 'Shasan: Rise of Empires'; home(); scrollTo(0, 0); }
function nextSeason() {
  if (typeof SND !== 'undefined') SND.play('gong');
  if (S && S.mp) { MP.endTurn(); return; }
  if (S.over) return; POP = null; MODE = null; SUB = null;
  const k = endTurn(); render(); save(); toast(k);
  playQueuedBattles().then(() => Account.maybeAd(S.turn)).then(() => { render(); if (checkEnd()) return; if (S.turn > 2 && Math.random() < .5) randomEvent(); });
}
function randomEvent() {
  const ev = pick(eventPool());
  modal(`<p class="kick">${KIND[ev.k] || 'Event'} · ${season()} ${year()}</p><h2>${fmt(ev.title)}</h2><p>${fmt(ev.text)}</p>`, ev.ch.map(c => [`<b>${fmt(c.l)}</b><small>${fmt(c.d)}</small>`, () => { const r = c.f(); log(`${fmt(ev.title)}: ${fmt(c.l)}.`); render(); save(); modal(`<p class="kick">${fmt(ev.title)}</p><p>${fmt(r)}</p>`, [['Continue', closeM, 'pri']]); }, 'choice']));
}
function endScreen(title, text) {
  if (S.mp) return;
  S.over = true; save();
  modal(`<p class="kick">${season()} ${year()} · ${SC.title}</p><h2>${title}</h2><p>${text}</p>${SC.hist ? `<p class="inc" style="border-left:3px solid var(--gold);padding-left:10px"><b>What really happened.</b> ${SC.hist}</p>` : ''}<table class="bk"><tr><td>Final score</td><td><b>${score()}</b></td></tr><tr><td>Seasons</td><td>${S.turn}</td></tr><tr><td>Forts held</td><td>${mine().length}</td></tr><tr><td>Powers destroyed</td><td>${Object.keys(S.dead).map(f => FAC[f][0]).join(', ') || 'none'}</td></tr><tr><td>Techs</td><td>${S.ref.done.length}</td></tr><tr><td>Difficulty</td><td>${DIFF[S.cfg.diff].n}</td></tr></table>`,
    [['Play again', () => { closeM(); setupDialog(S.sc); }, 'pri'], ['Main menu', goHome]]);
}
function checkEnd() {
  if (S.mp) return false; // online games end only through the room (last realm standing, goal claimed, or the season limit)
  if (S.over) return true;
  if (mine().length === 0) { endScreen('Your realm has fallen', `Your last fort is lost after ${S.turn} seasons. The idea survives in the hills, waiting for another leader.`); return true; }
  if (S.cfg.mode === 'limited' && S.turn > S.cfg.limit) { endScreen('The chronicle closes', `${S.cfg.limit} seasons have passed. History will judge your reign by its score.`); return true; }
  if (S.cfg.mode === 'score' && score() >= S.cfg.target) { endScreen('Victory by renown', `You reached ${S.cfg.target} points in ${S.turn} seasons.`); return true; }
  if (S.cfg.mode !== 'conquest' && powers().every(f => f === 'L' || !alive(f))) { endScreen('Sole master of the map', 'Every rival power has been destroyed.'); return true; }
  return false;
}
function crown() {
  if (S && S.mp) { MP.claim(); return; }
  if (S.cfg.mode === 'endless') { S.crowned = true; log(`${SC.goal.win}! (+300 score) The campaign goes on.`, 'g'); render(); save(); modal(`<h2>${SC.goal.win}</h2><p>The goal is met and the crown is yours (+300 score). In endless mode the campaign goes on: every rival you destroy adds to your score.</p>`, [['Continue', closeM, 'pri']]); return; }
  S.crowned = true; endScreen(SC.goal.win, `From your first forts to ${mine().length}, in ${S.turn} seasons. Fewer seasons is a better result.`);
}

/* ---------- wiring ---------- */
$('#endBtn').onclick = nextSeason;
$('#crownBtn').onclick = crown;
$$('[data-pop]').forEach(b => b.onclick = e => { e.stopPropagation(); POP = POP === b.dataset.pop ? null : b.dataset.pop; if (POP && matchMedia('(max-width:700px)').matches) { $('#game').classList.add('sideshut'); S.sel = null; SUB = null; } render(); });
document.addEventListener('click', e => { if (!S || $('#game').hidden) return; if (POP && !e.target.closest('#pop') && !e.target.closest('#modal') && !e.target.closest('[data-pop]') && !e.target.closest('#tutCard')) { POP = null; render(); } });
$('#map').addEventListener('click', e => { if (DRAG || !S || e.target.closest('.node')) return; if (S.sel || MODE) { S.sel = null; MODE = null; SUB = null; render(); } });
document.addEventListener('keydown', e => { if (!S || $('#game').hidden || !$('#modal').hidden) return; if (e.key === 'Escape') { if (POP) POP = null; else if (MODE) MODE = null; else { S.sel = null; SUB = null; } render(); } if (e.key === 'Enter' && e.ctrlKey) nextSeason(); });
addEventListener('resize', () => { if (S && !$('#game').hidden) placeCtx(); });
initPanZoom();
home();
$('#mpBtn').onclick = () => MP.menu();
Account.init();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) { try { navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { } }

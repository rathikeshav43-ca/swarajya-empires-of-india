/* Swarajya interface: map, pan and zoom, command cards, side panel, menus and dialogs. */
'use strict';
let OPENSEC = {}, OPENBOX = 'info', LASTSEL = null, RESV = false, POP = null, MODE = null, SUB = null, DRAG = false, VB = null, VB0 = null, TECHSEL = null, PEND = [];

/* ---------- view: pan and zoom ---------- */
function setView() { $('#map').setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`); updateNear(); }
function fitView() {
  const v = SC.view, r = $('#map').getBoundingClientRect(), W = r.width || innerWidth, H = r.height || innerHeight, phone = W <= 700;
  const shut = $('#game').classList.contains('sideshut');
  const L = phone ? 8 : 92, R = phone ? 8 : (shut ? 48 : 352), T = phone ? 96 : 66, B = phone ? 70 : 64;
  const fw = Math.max(120, W - L - R), fh = Math.max(120, H - T - B), s = Math.min(fw / v[2], fh / v[3]);
  const ox = L + (fw - v[2] * s) / 2, oy = T + (fh - v[3] * s) / 2;
  VB = { x: v[0] - ox / s, y: v[1] - oy / s, w: W / s, h: H / s }; VB0 = { ...VB }; setView();
}
function svgPt(cx, cy) { const s = $('#map'), p = s.createSVGPoint(); p.x = cx; p.y = cy; return p.matrixTransform(s.getScreenCTM().inverse()); }
function clampView() { const mx = VB0.w * .25, my = VB0.h * .25; VB.x = clamp(VB.x, VB0.x - mx, VB0.x + VB0.w - VB.w + mx); VB.y = clamp(VB.y, VB0.y - my, VB0.y + VB0.h - VB.h + my); }
function zoomAt(f, px, py) { const w = clamp(VB.w * f, Math.min(VB0.w / 8, ($('#map').getBoundingClientRect().width || innerWidth) / 3.6), VB0.w * 1.2); const k = w / VB.w; VB.x = px - (px - VB.x) * k; VB.y = py - (py - VB.y) * k; VB.w = w; VB.h = VB.h * k; clampView(); setView(); placeCtx(); }
function zoomCenter(f) { zoomAt(f, VB.x + VB.w / 2, VB.y + VB.h / 2); }
function initPanZoom() {
  const s = $('#map'), pts = new Map(); let start = null, pinch = null;
  s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); DRAG = false; if (pts.size === 1) start = { x: e.clientX, y: e.clientY, vx: VB.x, vy: VB.y }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), w: VB.w }; } });
  s.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = s.getBoundingClientRect(), sc = Math.max(VB.w / r.width, VB.h / r.height);
    if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 0) { const c = svgPt((a.x + b.x) / 2, (a.y + b.y) / 2); zoomAt((pinch.w * pinch.d / d) / VB.w, c.x, c.y); DRAG = true; } return; }
    if (pts.size === 1 && start) { const dx = e.clientX - start.x, dy = e.clientY - start.y; if (!DRAG && Math.hypot(dx, dy) < 7) return; DRAG = true; s.classList.add('drag'); VB.x = start.vx - dx * sc; VB.y = start.vy - dy * sc; clampView(); setView(); placeCtx(); }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (pts.size === 0) { start = null; s.classList.remove('drag'); } };
  s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  s.addEventListener('wheel', e => { e.preventDefault(); const p = svgPt(e.clientX, e.clientY); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
  $('#zIn').onclick = () => zoomCenter(1 / 1.3); $('#zOut').onclick = () => zoomCenter(1.3); $('#zFit').onclick = () => { fitView(); placeCtx(); };
  $('#side').addEventListener('click', e => { const h = e.target.closest('#side > .box > h4'); if (!h) return; e.stopPropagation(); const id = h.parentElement.id; OPENBOX = OPENBOX === id ? null : id; applyAcc(); });
  $('#sideTog').onclick = e => { e.stopPropagation(); const open = $('#game').classList.contains('sideshut'); sideShut(!open); if (open && matchMedia('(max-width:700px)').matches && (POP || S.sel)) { POP = null; S.sel = null; SUB = null; render(); } };
  $('#zRes').onclick = () => { RESV = !RESV; $('#zRes').classList.toggle('on', RESV); renderMap(); };
}

/* ---------- static layers ---------- */
/* the map's border, drawn like the margin of a miniature painting */
function frameArt([x, y, w, h], title) {
  const M = 4000, b = Math.max(12, Math.min(w, h) * .028), u = b / 12, f = v => (+v).toFixed(1);
  const motif = `<pattern id="fpat" patternUnits="userSpaceOnUse" width="${f(b * 1.6)}" height="${f(b * 1.6)}"><rect width="${f(b * 1.6)}" height="${f(b * 1.6)}" fill="#5a1d1b"/><path d="M${f(b * .8)} ${f(b * .18)}L${f(b * 1.18)} ${f(b * .8)}L${f(b * .8)} ${f(b * 1.42)}L${f(b * .42)} ${f(b * .8)}Z" fill="none" stroke="#c9a14a" stroke-width="${f(u * .8)}"/><circle cx="${f(b * .8)}" cy="${f(b * .8)}" r="${f(u * 1.6)}" fill="#e3c06a"/><path d="M0 ${f(b * .8)}q${f(b * .2)} ${f(-b * .3)} ${f(b * .4)} 0q${f(-b * .2)} ${f(b * .3)} ${f(-b * .4)} 0M${f(b * 1.6)} ${f(b * .8)}q${f(-b * .2)} ${f(-b * .3)} ${f(-b * .4)} 0q${f(b * .2)} ${f(b * .3)} ${f(b * .4)} 0" fill="#3e7a4a" stroke="#c9a14a" stroke-width="${f(u * .4)}"/></pattern>`;
  const rect = (d, attrs) => `<rect x="${f(x - d)}" y="${f(y - d)}" width="${f(w + 2 * d)}" height="${f(h + 2 * d)}" ${attrs}/>`;
  const rosette = (cx, cy) => { let p = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p += `<ellipse cx="${f(cx + Math.cos(a) * b * .42)}" cy="${f(cy + Math.sin(a) * b * .42)}" rx="${f(b * .3)}" ry="${f(b * .14)}" transform="rotate(${i * 45} ${f(cx + Math.cos(a) * b * .42)} ${f(cy + Math.sin(a) * b * .42)})" fill="#d9b55e" stroke="#4a1a17" stroke-width="${f(u * .5)}"/>`; } return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(b * .95)}" fill="#3a1412" stroke="#e3c06a" stroke-width="${f(u)}"/>${p}<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(b * .2)}" fill="#b23a2a" stroke="#e3c06a" stroke-width="${f(u * .5)}"/>`; };
  const tw = Math.min(w * .5, Math.max(b * 9, title.length * b * .62)), tx = x + w / 2;
  return `<defs>${motif}</defs><path fill-rule="evenodd" fill="#0b110e" d="M${x - M} ${y - M}h${w + 2 * M}v${h + 2 * M}h${-w - 2 * M}z M${f(x - b)} ${f(y - b)}v${f(h + 2 * b)}h${f(w + 2 * b)}v${f(-h - 2 * b)}z"/>`
    + `<path fill-rule="evenodd" fill="url(#fpat)" d="M${f(x - b)} ${f(y - b)}h${f(w + 2 * b)}v${f(h + 2 * b)}h${f(-w - 2 * b)}z M${x} ${y}v${h}h${w}v${-h}z"/>`
    + rect(b, `fill="none" stroke="#e3c06a" stroke-width="${f(u * 1.6)}"`) + rect(b - u * 2.2, `fill="none" stroke="#e3c06a" stroke-width="${f(u * .5)}" opacity=".8"`)
    + rect(u * 2.2, `fill="none" stroke="#e3c06a" stroke-width="${f(u * .5)}" opacity=".8"`) + rect(0, `fill="none" stroke="#e3c06a" stroke-width="${f(u * 1.4)}"`)
    + [[x - b / 2, y - b / 2], [x + w + b / 2, y - b / 2], [x - b / 2, y + h + b / 2], [x + w + b / 2, y + h + b / 2]].map(([a, c]) => rosette(a, c)).join('')
    + `<path d="M${f(tx - tw / 2)} ${f(y - b / 2)}l${f(b * .7)} ${f(-b * .62)}h${f(tw - b * 1.4)}l${f(b * .7)} ${f(b * .62)}l${f(-b * .7)} ${f(b * .62)}h${f(-tw + b * 1.4)}z" fill="#3a1412" stroke="#e3c06a" stroke-width="${f(u)}"/>`
    + `<text x="${f(tx)}" y="${f(y - b / 2 + b * .26)}" text-anchor="middle" font-family="Rozha One, Georgia, serif" font-size="${f(b * .78)}" fill="#f0d68a" letter-spacing="${f(u * .8)}">${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
}
/* soft washes of each realm's colour around the forts it holds */
function drawTerr() {
  const el = $('#terr'); if (!el) return;
  const owners = [...new Set(Object.values(S.nodes).map(n => n.o))];
  const defs = owners.map(o => `<radialGradient id="tw-${o}"><stop offset="0" stop-color="${FAC[o][1]}" stop-opacity=".42"/><stop offset=".6" stop-color="${FAC[o][1]}" stop-opacity=".22"/><stop offset="1" stop-color="${FAC[o][1]}" stop-opacity="0"/></radialGradient>`).join('');
  el.innerHTML = `<defs>${defs}</defs>` + Object.keys(F).map(id => { const n = S.nodes[id], d = ADJ[id].map(k => Math.hypot(F[k].x - F[id].x, F[k].y - F[id].y)); const r = Math.min(90, Math.max(26, (d.length ? Math.min(...d) : 60) * .72)); return `<circle cx="${F[id].x}" cy="${F[id].y}" r="${r.toFixed(0)}" fill="url(#tw-${n.o})"/>`; }).join('');
}
function drawStatic() {
  const m = $('#mapw'); m.style.setProperty('--landc', SC.land); m.style.setProperty('--seac', SC.sea);
  const REL = TR.get(SC);
  $('#bgL').innerHTML = `<rect x="${SC.view[0] - 2000}" y="${SC.view[1] - 2000}" width="${SC.view[2] + 4000}" height="${SC.view[3] + 4000}" class="${SC.seaLanes.length ? 'sea' : 'land'}"/><rect x="${SC.view[0]}" y="${SC.view[1]}" width="${SC.view[2]}" height="${SC.view[3]}" class="land"/>${REL ? REL.base + `<image href="${REL.img}" x="${SC.view[0]}" y="${SC.view[1]}" width="${SC.view[2]}" height="${SC.view[3]}" preserveAspectRatio="none"/>` + REL.overlay + `<image href="${REL.glyphImg}" x="${SC.view[0]}" y="${SC.view[1]}" width="${SC.view[2]}" height="${SC.view[3]}"/>` : SC.bg}`;
  $('#frame').innerHTML = frameArt(SC.view, SC.title);
  $('#roads').innerHTML = ROADS.map(([a, b]) => `<line class="road" x1="${F[a].x}" y1="${F[a].y}" x2="${F[b].x}" y2="${F[b].y}"/>`).join('') + SEAR.map(([a, b]) => `<line class="searoad" x1="${F[a].x}" y1="${F[a].y}" x2="${F[b].x}" y2="${F[b].y}"/>`).join('');
}

/* ---------- main render ---------- */
function headerText() {
  const m = mine(), c = S.cfg;
  if (S.mp) return `Online room ${MP.roomCode() || ''} · season ${S.turn} of ${c.limit} · goal ${SC.goal.forts} forts incl. ${SC.goal.keys.map(k => F[k].n).join(' and ')} · score ${score()}`;
  if (c.mode === 'conquest') return `Goal: ${SC.goal.forts} forts (${m.length}) incl. ${SC.goal.keys.map(k => `${F[k].n} ${S.nodes[k].o === 'S' ? '✓' : '✗'}`).join(' and ')}`;
  if (c.mode === 'limited') return `Season ${S.turn} of ${c.limit} · score ${score()}`;
  if (c.mode === 'score') return `Score ${score()} of ${c.target}`;
  return `Endless · score ${score()}`;
}
function render() {
  VIS = visMap();
  $('#gWhen').textContent = `${season()} ${year()} · Season ${S.turn}`;
  $('#gGoal').textContent = headerText() + (monsoon() ? ' · Monsoon: slow marches, weaker assaults' : '');
  const canCrown = goalMet() && !S.crowned && (S.cfg.mode === 'conquest' || S.cfg.mode === 'endless');
  const cb = $('#crownBtn'); cb.hidden = !canCrown; cb.textContent = SC.goal.crown;
  const inc = income(), troops = troopNodes().reduce((a, k) => a + tot(S.nodes[k]), 0);
  const ri = resIncome();
  const chips = [['Hon', S.gold, inc.gold], ['Grain', S.grain, inc.grain], ...GOODS.map(r => [RES[r].n, S.res[r] || 0, Math.round(ri[r])]), ['Loyalty', S.loy], ['Troops', troops], ['Forts', mine().length]];
  if (ships()) chips.push(['Ships', ships()]);
  if (S.cfg.mode !== 'conquest') chips.push(['Score', score()]);
  $('#stats').innerHTML = chips.map(([l, v, d]) => `<div>${l}<b>${v}${d !== undefined ? ` <small style="color:${d >= 0 ? 'var(--ok)' : 'var(--red)'}">${sgn(d)}</small>` : ''}</b></div>`).join('');
  const dots = { diplo: powers().some(f => alive(f) && S.anger[f] >= TH0()) || Object.values(S.coal).some(Boolean) || S.gc, intel: spiesIdle() > 0 || mine().some(k => suspAt(k) && !hunterAt(k)), reform: !S.ref.cur && REF.some(x => !has(x.k) && techOpen(x) && S.gold >= x.c && (!x.need || x.need())), alerts: threats().some(t => t.eta <= 2) };
  $$('[data-pop]').forEach(b => { b.classList.toggle('on', POP === b.dataset.pop); const d = b.querySelector('.dot'); if (dots[b.dataset.pop] && !d) b.insertAdjacentHTML('beforeend', '<span class="dot"></span>'); else if (!dots[b.dataset.pop] && d) d.remove(); });
  renderMap(); infoPanel(); kingPanel(); powPanel();
  $('#recent').innerHTML = S.log.slice(0, 6).map(([m, c]) => `<div class="${c}">${m}</div>`).join('');
  if (S.sel !== LASTSEL) { LASTSEL = S.sel; if (S.sel) OPENBOX = 'info'; }
  applyAcc();
  const h = $('#hint'); if (MODE) { h.hidden = false; h.innerHTML = `<span>Marching from ${F[MODE].n}: tap a glowing fort${S.nodes[MODE].u.cav ? ' (blue rings: cavalry only, two roads)' : ''}</span><button class="btn" id="hc">Cancel</button>`; $('#hc').onclick = () => { MODE = null; render(); }; } else h.hidden = true;
  ctxMenu(); renderPop(); flushPending(); if (typeof captiveModal === 'function') captiveModal();
  $('#game').classList.toggle('sheet', !!(POP || !$('#ctx').hidden));
}
function renderMap() {
  const tg = MODE ? targets(MODE) : { one: [], two: [] }, TH = threats();
  $('#marches').innerHTML =
    Object.entries(S.sieges).map(([to, from]) => `<line class="siege" x1="${F[from].x}" y1="${F[from].y}" x2="${F[to].x}" y2="${F[to].y}"/>`).join('') +
    TH.filter(x => !x.sea).map(x => `<polyline class="march" points="${x.path.map(k => `${F[k].x},${F[k].y}`).join(' ')}" stroke="${FAC[x.a.f][1]}" stroke-width="2" stroke-dasharray="2 6" opacity=".7"/>`).join('') +
    S.armies.filter(a => a.next && knownArmy(a)).map(a => { const p = F[a.at], q = F[a.next]; const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1; return `<line class="march" stroke="${FAC[a.f][1]}" x1="${p.x + dx / L * 16}" y1="${p.y + dy / L * 16}" x2="${q.x - dx / L * 20}" y2="${q.y - dy / L * 20}" marker-end="url(#ah)"/>`; }).join('') +
    (S.sea && SC.seaPower ? `<line class="march" stroke="${FAC[SC.seaPower][1]}" x1="${F[CAP[SC.seaPower]].x}" y1="${F[CAP[SC.seaPower]].y}" x2="${F[S.sea.t].x - 8}" y2="${F[S.sea.t].y + 10}" marker-end="url(#ah)"/>` : '');
  $('#nodes').innerHTML = Object.keys(F).map(id => {
    const f = F[id], n = S.nodes[id], col = FAC[n.o][1], v = VIS[id] || 0;
    const glyph = f.t === 'c' ? '<path d="M-5.5 5 V0 H5.5 V5 Z M-3.4 0 C-3.8 -2.4 -1.8 -3.8 0 -6.2 C1.8 -3.8 3.8 -2.4 3.4 0 Z" fill="#fbf0d2"/>' : f.t === 's' ? '<path d="M-6.5 -1 q3.25 -3.4 6.5 0 t6.5 0 M-6.5 3.4 q3.25 -3.4 6.5 0 t6.5 0" stroke="#fbf0d2" stroke-width="1.8" fill="none" stroke-linecap="round"/>' : f.t === 'p' ? '<path d="M-6.5 -5 L-2 5.5 M6.5 -5 L2 5.5" stroke="#fbf0d2" stroke-width="2.2" stroke-linecap="round"/>' : '<path d="M-6.5 5 L-2.4 -2.6 L0 0 L2.6 -5.6 L6.5 5 Z" fill="#fbf0d2"/>';
    const walls = n.lv.walls ? `<circle class="far" r="${14 + n.lv.walls * 1.5}" fill="none" stroke="${col}" stroke-width="1.5" opacity=".55"/>` : '';
    let tok = '';
    const t = tot(n);
    if (t && !MPH.has(n.o)) { const ready = sumU(n.u) > 0, hpAvg = avgHp(n), tired = (n.fat || 0) >= 50; const tc = FAC.S[1]; tok = `<g class="tok" transform="translate(17 -17)"><rect x="-16" y="-10" width="32" height="18" rx="5" fill="${ready ? tc : shade(tc, .45)}" stroke="${tired ? '#ff5a3a' : '#141c18'}" stroke-width="${tired ? 2.5 : 1.5}"/><text y="4" fill="${ready && lum(tc) > .45 ? '#1d1208' : '#fff'}">${t}</text><rect x="-14" y="9" width="28" height="3" rx="1.5" fill="#2a1a10"/><rect x="-14" y="9" width="${28 * hpAvg / 100}" height="3" rx="1.5" fill="${hpAvg > 70 ? '#7cc48a' : hpAvg > 40 ? '#e6bd55' : '#e0603f'}"/></g>`; }
    else if (t && MPH.has(n.o) && v === 2) { const oc = FAC[n.o][1]; tok = `<g class="tok" transform="translate(17 -17)"><rect x="-16" y="-10" width="32" height="18" rx="5" fill="${oc}" stroke="#141c18" stroke-width="1.5"/><text y="4" fill="${lum(oc) > .45 ? '#1d1208' : '#fff'}">${t}</text></g>`; }
    if (RESV) { const sp = special(id); if (sp.length) tok += `<g class="tok" transform="translate(0 41)">${sp.map((r, j) => `<g transform="translate(${(j - (sp.length - 1) / 2) * 30} 0)"><rect x="-14" y="-8" width="28" height="14" rx="4" fill="${RES[r].c}" stroke="#141c18"/><text y="3" fill="#141c18" style="font-size:10px">${RES[r].n.slice(0, 4)}</text></g>`).join('')}</g>`; }
    else if (n.o !== 'S') { const gg = n.g + (MPH.has(n.o) && v !== 2 ? tot(n) : 0); if (!(MPH.has(n.o) && v === 2 && !n.g)) tok += `<text class="g" y="40" text-anchor="middle">${v === 2 ? gg + ' men' : v === 1 ? '~' + Math.max(10, Math.round(gg / 10) * 10) : '?'}</text>`; }
    else if (n.mor < 35) tok += `<g class="tok" transform="translate(16 14)"><circle r="8" fill="#e6bd55" stroke="#141c18" stroke-width="1.5"/><text y="4" fill="#1d1208">!</text></g>`;
    const sus = n.o === 'S' ? suspAt(id) : null, hw = n.o === 'S' ? hunterAt(id) : null;
    const eye = sus || hw ? `<g class="tok" transform="translate(28 6)"><title>${hw ? 'Counter-spy on watch' : 'Unusual activity: ' + SYMPTOM[sus.k]}</title><circle r="8" fill="${hw ? '#e6bd55' : '#c04aa8'}" stroke="#141c18" stroke-width="1.5"/><path d="M-5 0 q5 -5 10 0 q-5 5 -10 0z" fill="#141c18"/><circle r="1.8" fill="${hw ? '#e6bd55' : '#f4d0ec'}"/></g>` : '';
    const spy = S.spies[id] ? '<g class="tok" transform="translate(-17 -17)"><circle r="8" fill="#141c18" stroke="#e6bd55" stroke-width="1.5"/><circle r="3" fill="#e6bd55"/></g>' : '';
    const ar = v ? armiesAt(id).map((a, j) => { const fc = v === 2 ? FAC[a.f][1] : '#6b6e66', tired = (a.fat || 0) >= 50;
      return `<g class="tok army" transform="translate(${-24 - j * 9} ${10 + j * 7})"><ellipse cx="1" cy="12.5" rx="13" ry="2.6" fill="#120c06" opacity=".35"/>`
        + `<path d="M-6 9 L7 -15 M8 9 L-5 -15" stroke="#4a3420" stroke-width="1.3"/><path d="M7 -15 l-1.2 -3.4 l2.6 2.2z M-5 -15 l1.2 -3.4 l-2.6 2.2z" fill="#d9dde0" stroke="#3a2a16" stroke-width=".4"/>`
        + `<path d="M-1 10 V-22" stroke="#2e2012" stroke-width="1.8"/><circle cx="-1" cy="-23" r="1.6" fill="url(#gold)" stroke="#2e2012" stroke-width=".5"/>`
        + `<path d="M-.2 -21.4 L15 -18.6 L10 -15 L15 -11.4 L-.2 -10.2 Z" fill="${fc}" stroke="#1d140c" stroke-width=".8"/><path d="M.6 -18.2 L10 -16.6" stroke="#f6e3a0" stroke-width=".7" opacity=".7"/>`
        + `<rect x="-14" y="1" width="26" height="13" rx="3" fill="#24180e" stroke="${tired ? '#ffb366' : '#d9b55e'}" stroke-width="${tired ? 1.8 : 1.1}"/><text x="-1" y="11.4" fill="#f6e7c0">${v === 2 ? men(a) : '?'}</text></g>`; }).join('') : '';
    const th = TH.filter(x => x.t === id).sort((a, b) => a.eta - b.eta)[0];
    const warn = th ? `<g class="tok" transform="translate(-19 -19)"><path d="M0 -11 L11 8 H-11Z" fill="#e0603f" stroke="#141c18" stroke-width="1.5"/><text y="6" fill="#fff">${th.eta}</text></g>` : '';
    let odds = '', ring = '';
    const one = tg.one.includes(id), two = tg.two.includes(id);
    if (one || two) {
      ring = one ? '<circle class="ring" r="22"/>' : '<circle class="ring2" r="22"/>';
      const src = S.nodes[MODE], u = two ? { ...Z(), cav: src.u.cav } : src.u;
      if (hostileTo(id)) { const fg = armiesAt(id).reduce((x, y) => x + y.u.gun, 0); const pc = Math.round(winP(atkStr(u, src.hp, (src.fat || 0) + (two ? 22 : 12), true, fg, id), enemyDef(id)) * 100); odds = `<g class="tok" transform="translate(0 -33)"><rect x="-21" y="-10" width="42" height="18" rx="9" fill="${pc >= 60 ? '#2f7a45' : pc >= 30 ? '#a2742a' : '#9b3a2a'}" stroke="#0c120e"/><text y="4" fill="#fff">${two ? ' ' : ''}${pc}%</text>${two ? '<text x="-13" y="4" fill="#fff">2</text>' : ''}</g>`; }
      else odds = `<g class="tok" transform="translate(0 -33)"><rect x="-15" y="-10" width="30" height="18" rx="9" fill="${two ? '#3a5a8a' : '#4a6a52'}" stroke="#0c120e"/><text y="4" fill="#fff">${two ? '2' : '→'}</text></g>`;
    }
    return `<g class="node" data-f="${id}" transform="translate(${f.x} ${f.y})" tabindex="0" role="button" aria-label="${f.n}, ${FAC[n.o][0]}"><rect x="-26" y="-22" width="52" height="56" rx="10" fill="transparent"/>${ring}${S.sel === id || MODE === id ? '<circle class="sel far" r="17"/>' : ''}${walls}<g class="far"><circle r="13.6" fill="url(#gold)" stroke="#2a1d10" stroke-width="1.2"/><circle r="10.6" fill="${col}" stroke="#2a1d10" stroke-width=".8"/><circle r="10.6" fill="url(#gloss)"/>${glyph}</g><text y="28" text-anchor="middle">${f.n}</text>${tok}${ar}${spy}${eye}${warn}${odds}</g>`;
  }).join('');
  renderForts(); drawTerr();
  if (typeof SND !== 'undefined') SND.setMood(TH.length ? 'war' : 'calm'); // enemies marching on you turn the music to war
  $$('.node').forEach(el => { const go = e => { if (e) e.stopPropagation(); if (DRAG) return; clickNode(el.dataset.f); }; el.onclick = go; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clickNode(el.dataset.f); } }; });
  $('#legend').innerHTML = Object.entries(FAC).map(([k, v]) => `<span class="${S.dead[k] ? 'dead' : ''}"><i style="background:${v[1]}"></i>${v[0]}</span>`).join('') + '<button data-lg>Key</button><span class="lgt">Zoom in (or tap View) to see each fort up close · Tag in your colour: your troops (dim = resting), bar = health, red edge = tired · ⚠n: enemy arrives in n seasons · ! = unrest · pink eye = unusual activity (a spy?), gold eye = your counter-spy · dotted orange = siege · Res: regional resources</span>';
  const lb = $('#legend [data-lg]'); if (lb) lb.onclick = e => { e.stopPropagation(); $('#legend').classList.toggle('shut'); lb.textContent = $('#legend').classList.contains('shut') ? 'Key' : 'Hide key'; };
  if (lb && !$('#legend').classList.contains('shut')) lb.textContent = 'Hide key';
}
/* colour helpers: darken a hex colour, and its brightness (0 to 1) to pick readable text */
const hexRgb = c => { const h = c.replace('#', ''), x = h.length === 3 ? h.split('').map(y => y + y).join('') : h; return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); };
const shade = (c, k) => '#' + hexRgb(c).map(v => Math.round(v * k).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g, b] = hexRgb(c); return (.299 * r + .587 * g + .114 * b) / 255; };
const avgHp = n => { const all = nodeU(n), t = sumU(all); if (!t) return 100; return Math.round(UN.reduce((a, x) => a + all[x.k] * (n.hp[x.k] ?? 100), 0) / t); };

/* ---------- map command card ---------- */
function intelLine(id) {
  const n = S.nodes[id], v = VIS[id] || 0, ar = armiesAt(id);
  if (v === 2) return `${MPH.has(n.o) ? `Held by another player: ${compU(nodeU(n)) || 'no troops'}` : `Garrison ${n.g}`}, walls ${n.lv.walls}. Defence about ${Math.round(enemyDef(id))}.${ar.length ? ' ' + ar.map(a => `${FAC[a.f][0]} army: ${comp(a)} (health ${Math.round(a.hp ?? 100)}%, fatigue ${Math.round(a.fat || 0)}).`).join(' ') : ''}`;
  if (v === 1) return `Rumours: roughly ${Math.max(10, Math.round(n.g / 10) * 10)} men${ar.length ? ', and an army nearby' : ''}.`;
  return 'Out of sight.';
}
/* the counter-espionage part of your own fort's card; always=true shows the offer even with nothing reported */
function spyCard(id, always) {
  const sus = suspAt(id), hg = hunterAt(id); if (!sus && !hg && !always) return '';
  let h = sus ? `<p class="cs" style="color:#e29ad0">Unusual activity (${whenOf(sus.t)}): ${SYMPTOM[sus.k]}.</p>` : '';
  if (hg) h += `<div class="rr"><span>Counter-spy ${esc(hg.name)} keeps watch<small>Skill ${hg.skill} · until ${whenOf(hg.until)} · searches each season; a watchtower and a fresh report help</small></span><button class="btn sm" data-c="unhunt">Recall</button></div>`;
  else { const idle = spiesIdle(), dis = idle < 1 || S.gold < HUNT_COST; h += `<div class="rr"><span>Deploy a counter-spy<small>${HUNT_COST} hon · one of your agents searches this fort now and each season for ${HUNT_LEN} seasons${idle < 1 ? ' · no idle agent (hire one under Spies)' : ''}</small></span><button class="btn sm ${sus ? 'pri' : ''}" data-c="hunt" ${dis ? 'disabled' : ''}>Deploy</button></div>`; }
  return h;
}
function ctxMenu() {
  const c = $('#ctx'); if (!S.sel || MODE) { c.hidden = true; return; }
  const id = S.sel, f = F[id], n = S.nodes[id];
  let h = `<div class="ch"><b>${f.n}</b><span style="color:${FAC[n.o][1]}">${FAC[n.o][0]}</span>${NEAR ? '' : '<button class="btn sm" data-c="look" title="Zoom in to see this fort up close">View</button>'}<button class="x" data-c="close" aria-label="Close">×</button></div>`;
  if (n.o === 'S') {
    const ready = sumU(n.u), tabs = [['orders', 'Orders'], ['rec', 'Recruit'], ['bld', 'Build' + (n.built === S.turn ? ' ✓' : '')], ['gov', 'Govern' + (n.mor < 35 ? ' !' : '')]];
    const sub = SUB || 'orders';
    h += `<div class="tabs">${tabs.map(([k, l]) => `<button class="btn sm ${sub === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
    if (sub === 'orders') {
      h += `<p class="cs">${tot(n) ? `${compU(nodeU(n))}. Health ${avgHp(n)}%, fatigue ${Math.round(n.fat || 0)}.` : 'No troops here.'} Morale <span class="meter"><b style="width:${n.mor}%;background:${n.mor >= 60 ? 'var(--ok)' : n.mor >= 35 ? 'var(--gold)' : 'var(--red)'}"></b></span> ${n.mor}</p>`;
      h += `<div class="cb"><button class="btn sm pri" data-c="march" ${ready ? '' : 'disabled'}>${ready ? `March / attack (${ready} ready)` : 'All troops resting'}</button></div>`;
      if (n.u.gun) { const tg = ADJ[id].filter(k => hostileTo(k)); if (tg.length) h += `<p class="cs">Cannon in range:</p><div class="cb">${tg.map(k => `<button class="btn sm" data-bomb="${k}">Bombard ${F[k].n}</button>`).join('')}</div>`; }
      h += spyCard(id, false);
      const sg = Object.entries(S.sieges).filter(([, fr]) => fr === id); if (sg.length) h += `<p class="cs" style="color:var(--saf2)">Besieging ${sg.map(([t]) => F[t].n).join(', ')}.</p>`;
    }
    if (sub === 'rec') h += UN.map(x => { const cp = x.cap(n, id), left = cp - n.rec[x.k], c = unitCost(x.k), miss = missing(c); return `<div class="rr"><span>${x.n}<small>${cp ? `${n.rec[x.k]}/${cp} this season · ` : ''}<b style="color:${miss.length ? 'var(--red)' : 'var(--gold)'}">${costTxt(c)}</b>${miss.length ? ` (need ${miss.join(', ')})` : ''}${cp ? '' : ' · ' + x.rq}<br>${x.tip}</small></span><button class="btn sm" data-u="${x.k}" ${!cp || left < x.per || miss.length ? 'disabled' : ''}>+${x.per}</button></div>`; }).join('') + '<p class="cs">Recruits rest one season before they can march.</p>';
    if (sub === 'bld') h += BLD.filter(x => !x.coast || f.coast).map(x => { const L = n.lv[x.k] || 0, c = L < x.max ? buildCost(x.k, L) : null, miss = c ? missing(c) : []; return `<div class="rr"><span>${x.n} <span class="lv">${'◆'.repeat(L)}${'◇'.repeat(x.max - L)}</span><small>${x.d}${c ? `<br><b style="color:${miss.length ? 'var(--red)' : 'var(--gold)'}">${costTxt(c)}</b>${miss.length ? ` (need ${miss.join(', ')})` : ''}` : ''}</small></span>${c ? `<button class="btn sm" data-b="${x.k}" ${miss.length || n.built === S.turn ? 'disabled' : ''}>Build</button>` : '<span class="inc">Max</span>'}</div>`; }).join('') + (n.built === S.turn ? '<p class="cs">One project per fort per season.</p>' : '');
    if (sub === 'gov') {
      h += spyCard(id, true);
      const done = n.gov === S.turn;
      h += `<p class="cs">Morale ${n.mor}. Below 40 the fort yields half its hon; below 25 the people may rise up unless a strong garrison holds them down. Morale drifts toward kingdom loyalty (${S.loy}); a garrison of 20+ helps, an empty fort hurts, high taxes hurt.</p>`;
      h += [['fest', 'Hold a festival', '+12 morale · 25 hon', S.gold < 25], ['patrol', 'Patrol the villages', '+10 morale · uses all ready troops here this season', sumU(n.u) < 10], ['remit', 'Remit taxes for a season', '+10 morale · this fort yields nothing next season', false]].map(([k, l, d, dis]) => `<div class="rr"><span>${l}<small>${d}</small></span><button class="btn sm" data-g="${k}" ${done || dis ? 'disabled' : ''}>Do it</button></div>`).join('') + (done ? '<p class="cs">One governing act per fort per season.</p>' : '');
    }
  } else {
    const hostile = hostileTo(id);
    const src = hostile ? ADJ[id].filter(k => sumU(S.nodes[k].u) > 0 && yours(k)) : [];
    const cavSrc = hostile ? Object.keys(S.nodes).filter(k => S.nodes[k].u.cav > 0 && yours(k) && !src.includes(k) && targets(k).two.includes(id)) : [];
    h += `<p class="cs">${intelLine(id)}</p>`;
    if (src.length || cavSrc.length) h += `<div class="cb">${src.map(k => `<button class="btn sm pri" data-atk="${k}">Attack from ${F[k].n}</button>`).join('')}${cavSrc.map(k => `<button class="btn sm" data-ride="${k}">Cavalry ride from ${F[k].n}</button>`).join('')}</div>`;
    const guns = hostile ? ADJ[id].filter(k => S.nodes[k].u.gun > 0 && yours(k)) : []; if (guns.length) h += `<div class="cb">${guns.map(k => `<button class="btn sm" data-bfrom="${k}">Bombard from ${F[k].n}</button>`).join('')}</div>`;
    if (hostile) { const sieg = S.sieges[id]; const can = ADJ[id].filter(k => tot(S.nodes[k]) > 0 && (S.nodes[k].o === 'S')); if (sieg) h += `<div class="cb"><button class="btn sm" data-siege="${sieg}">Lift the siege (from ${F[sieg].n})</button></div>`; else if (can.length) h += `<div class="cb">${can.map(k => `<button class="btn sm" data-siege="${k}">Besiege from ${F[k].n}</button>`).join('')}</div>`; }
    h += `<div class="cb">${S.spies[id] ? '' : `<button class="btn sm" data-c="spy" ${spiesIdle() < 1 ? 'disabled' : ''}>${spiesIdle() < 1 ? 'No idle spy' : 'Send spy'}</button>`}${n.o === 'N' && ADJ[id].some(k => S.nodes[k].o === 'S') ? `<button class="btn sm" data-c="win" ${envoyLeft() < 1 || S.gold < 60 || S.anger.L >= 50 ? 'disabled' : ''}>Win over its lord (60 hon, an envoy)</button>` : ''}</div>`;
    if (hostile && !src.length && !cavSrc.length && !guns.length) h += '<p class="cs">None of your ready troops can reach it this season.</p>';
    if (guestAt(n)) { const ready = sumU(n.u); h += `<p class="cs" style="color:var(--saf2)">Your troops are guests here: ${compU(nodeU(n))}.</p><div class="cb"><button class="btn sm pri" data-c="march" ${ready ? '' : 'disabled'}>${ready ? `March / attack (${ready})` : 'Guests resting'}</button></div>`; }
    const ag = agentAt(id);
    if (ag) h += `<p class="cs" style="color:var(--gold);margin-top:8px"><b>${ag.name}</b> is inside · loyalty ${ag.loy}, skill ${ag.skill}${ag.acted === S.turn ? ' · already acted this season' : ''}</p>` + MISS.filter(m => !m.ok || m.ok(n, id)).map(m => `<div class="rr"><span>${m.n}<small>${m.d} · success ${Math.round(mChance(m, ag, n) * 100)}% · caught ${Math.round(mDetect(ag, n, true) * 100)}%+</small></span><button class="btn sm" data-ms="${m.k}" ${ag.acted === S.turn ? 'disabled' : ''}>Go</button></div>`).join('');
  }
  c.innerHTML = h; c.hidden = false; placeCtx();
  const on = (sel, fn) => c.querySelectorAll(sel).forEach(b => b.onclick = e => { e.stopPropagation(); fn(b); });
  on('[data-c]', b => { const a = b.dataset.c; if (a === 'look') { lookAt(id); return; } if (a === 'close') { S.sel = null; SUB = null; } else if (a === 'march') { MODE = id; SUB = null; } else if (a === 'spy') sendAgent(id); else if (a === 'hunt') deployHunter(id); else if (a === 'unhunt') { const hg = hunterAt(id); if (hg) { log(`${hg.name} ends his watch in ${f.n}.`); recallHunter(hg); } } else if (a === 'win') { S.gold -= 60; S.envoyN++; const g0 = n.g; n.o = 'S'; n.g = 0; n.mor = 55; addTroops(n, { inf: Math.round(g0 / 2) }); S.anger.L = Math.max(0, S.anger.L - 5); log(`The lord of ${f.n} joins you, bringing ${Math.round(g0 / 2)} men.`, 'g'); checkPowers(); } after(); });
  on('[data-tab]', b => { SUB = b.dataset.tab; after(); });
  on('[data-atk]', b => moveDialog(b.dataset.atk, id, false));
  on('[data-ride]', b => moveDialog(b.dataset.ride, id, true));
  on('[data-bomb]', b => { bombard(id, b.dataset.bomb); after(); });
  on('[data-bfrom]', b => { bombard(b.dataset.bfrom, id); after(); });
  on('[data-siege]', b => { layOrLiftSiege(b.dataset.siege, id); after(); });
  on('[data-ms]', b => { runMission(id, b.dataset.ms); after(); });
  on('[data-u]', b => { const U = UN.find(z => z.k === b.dataset.u); if (!canPay(unitCost(U.k))) return; pay(unitCost(U.k)); addTroops(n, { [U.k]: U.per }, null, n.fat); n.rec[U.k] += U.per; log(`${U.per} ${U.s} recruited at ${f.n}.`); after(); });
  on('[data-b]', b => { const B = BLD.find(z => z.k === b.dataset.b); const bc = buildCost(B.k, n.lv[B.k] || 0); if (!canPay(bc)) return; pay(bc); n.lv[B.k] = (n.lv[B.k] || 0) + 1; n.built = S.turn; n.lastB = B.k; log(`${B.n} at ${f.n} raised to level ${n.lv[B.k]}.`); after(); });
  on('[data-g]', b => { govern(id, b.dataset.g); after(); });
}
function placeCtx() {
  const c = $('#ctx'); if (c.hidden || !S || !S.sel) return; if (matchMedia('(max-width:700px)').matches) { c.style.left = ''; c.style.top = ''; return; }
  const f = F[S.sel], s = $('#map'), pt = s.createSVGPoint(); pt.x = f.x; pt.y = f.y; const sp = pt.matrixTransform(s.getScreenCTM()), R = $('#mapw').getBoundingClientRect();
  const x = sp.x - R.left, y = sp.y - R.top, W = c.offsetWidth, Hh = c.offsetHeight;
  c.style.left = clamp(x - W / 2, 6, R.width - W - 6) + 'px'; c.style.top = clamp(y + 30 + Hh < R.height ? y + 30 : y - Hh - 26, 6, Math.max(6, R.height - Hh - 6)) + 'px';
}
function clickNode(id) {
  if (MODE) { const tg = targets(MODE); if (tg.one.includes(id)) { moveDialog(MODE, id, false); return; } if (tg.two.includes(id)) { moveDialog(MODE, id, true); return; } MODE = null; }
  POP = null; if (S.sel !== id) SUB = null; S.sel = S.sel === id ? null : id; render();
}
function after() { render(); save(); checkEnd(); }

/* ---------- side panel ---------- */
function infoPanel() {
  const b = $('#info'), id = S.sel;
  if (!id) { b.innerHTML = `<h4>${SC.title}</h4><p>Tap any fort. Its orders open beside it: march, attack, recruit, build, govern, bombard, besiege, send a spy.</p><p class="inc">Drag to pan, pinch or scroll to zoom. Kingdom-wide decisions are in the menu on the left (along the bottom on phones); this panel shows the numbers behind them.</p>`; return; }
  const f = F[id], n = S.nodes[id], v = VIS[id] || 0;
  if (n.o === 'S') {
    const all = nodeU(n), raw = uStr(all, 'd', 0, n.hp);
    b.innerHTML = `<h4>${f.n}<span class="inc">Yours · morale ${n.mor}</span></h4><p class="inc">${f.i}</p>
    <table class="bk"><tr><td><b>Troops</b></td><td>ready</td><td>resting</td><td>health</td></tr>${UN.map(x => `<tr><td>${x.n}</td><td>${n.u[x.k]}</td><td>${n.t[x.k]}</td><td>${tot(n) && all[x.k] ? Math.round(n.hp[x.k]) + '%' : '–'}</td></tr>`).join('')}<tr><td>Fatigue</td><td></td><td></td><td>${Math.round(n.fat || 0)}</td></tr></table>
    <table class="bk" style="margin-top:8px"><tr><td><b>Defence</b></td><td></td></tr><tr><td>Troops (after wounds)</td><td>${Math.round(raw)}</td></tr><tr><td>Militia from walls</td><td>+${n.lv.walls * 5}</td></tr><tr><td>Walls ${n.lv.walls}${f.t === 'c' ? '' : f.t === 'p' ? ' + narrow pass' : ' + hilltop'}</td><td>×${defMul(id).toFixed(2)}</td></tr><tr><td>Loyalty</td><td>×${moraleMul().toFixed(2)}</td></tr><tr><td>Fatigue</td><td>×${fatM(n.fat).toFixed(2)}</td></tr><tr class="tot"><td>Total</td><td>${Math.round(playerDef(id))}</td></tr></table>
    <table class="bk" style="margin-top:8px"><tr><td><b>Yields per season</b></td><td>×${morF(n.mor).toFixed(2)} morale</td></tr><tr><td>Hon (before tax)</td><td>${Math.round(((f.t === 'c' ? 10 : 6) + n.lv.market * (has('guilds') ? 8 : 5)) * morF(n.mor))}</td></tr><tr><td>Grain</td><td>${Math.round((3 + n.lv.fields * (has('survey') ? 6 : 4)) * morF(n.mor))}</td></tr>${(() => { const y = fortYield(id); return GOODS.filter(r => y[r] > 0).map(r => `<tr><td>${RES[r].n}${special(id).includes(r) ? ' <span class="inc">(regional)</span>' : ''}</td><td>${y[r].toFixed(1)}</td></tr>`).join(''); })()}<tr><td>Buildings</td><td>${BLD.filter(x => n.lv[x.k]).map(x => `${x.n} ${n.lv[x.k]}`).join(', ') || 'none'}</td></tr></table>`;
    return;
  }
  let h = `<h4>${f.n}<span class="inc" style="color:${FAC[n.o][1]}">${FAC[n.o][0]}</span></h4><p class="inc">${f.i}</p>`;
  if (v === 2) h += `<table class="bk"><tr><td>Garrison</td><td>${n.g}</td></tr><tr><td>Walls${f.t === 'c' ? '' : f.t === 'p' ? ' + pass' : ' + hilltop'}</td><td>×${defMul(id).toFixed(2)}</td></tr>${armiesAt(id).map(a => `<tr><td>${FAC[a.f][0]} army<br><span class="inc">${comp(a)} · health ${Math.round(a.hp ?? 100)}% · fatigue ${Math.round(a.fat || 0)}${a.next ? ` → ${F[a.next].n}` : ''}</span></td><td>${Math.round(aStr(a, 'd'))}</td></tr>`).join('')}<tr class="tot"><td>Total defence</td><td>${Math.round(enemyDef(id))}</td></tr></table>`;
  else h += `<p>${intelLine(id)}</p><p class="inc">Build a watchtower nearby or send a spy to see its exact strength.</p>`;
  { const sp = special(id); h += `<p class="inc">Produces: ${Object.entries(nodeRes(id)).filter(([, v]) => v).map(([r, v]) => `${RES[r].n.toLowerCase()} ${v}`).join(', ')}${sp.length ? ` <b style="color:var(--gold)">(regional: ${sp.map(r => RES[r].n.toLowerCase()).join(', ')})</b>` : ''}.</p>`; }
  if (S.sieges[id]) h += `<p class="inc" style="color:var(--saf2)">Under siege from ${F[S.sieges[id]].n}: its garrison starves each season.</p>`;
  if (S.spies[id]) { h += `<p class="inc" style="color:var(--gold)">Spy inside until ${whenOf(S.spies[id])}.</p>`; if (Object.values(CAP).includes(id)) { const fk = n.o, an = S.anger[AK[fk]]; h += `<p class="inc" style="color:var(--gold)">Court secrets: anger ${an}. ${an >= 60 ? (S.cd[fk] ? `Next army ready in ${S.cd[fk]} season(s).` : 'An army can march at once.') : 'No war plans while anger stays under 60.'}</p>`; } }
  if (guestAt(n)) h += `<p class="inc" style="color:var(--saf2)">Your guests here: ${compU(nodeU(n))}, health ${avgHp(n)}%, fatigue ${Math.round(n.fat || 0)}.</p>`;
  b.innerHTML = h;
}
function kingPanel() {
  const i = income(), row = (l, v, c) => `<tr><td>${l}</td><td class="${c || ''}">${v}</td></tr>`;
  $('#kingInfo').innerHTML = `<h4>Kingdom accounts<span class="inc">per season</span></h4>
  <table class="bk">${row('Forts and towns', i.base)}${i.unrest ? row('Lost to unrest', `−${i.unrest}`, 'neg') : ''}${row('Tax rate', `×${i.taxM}`)}${i.refM !== 1 ? row('Reforms', `×${i.refM.toFixed(2)}`) : ''}${i.leakAmt ? row('Lost to land grants', `−${i.leakAmt}`, 'neg') : ''}${row('Trade', `+${i.trade}`, 'pos')}${i.debt ? row(`Loan repayment (${S.debt} left)`, `−${i.debt}`, 'neg') : ''}<tr class="tot"><td>Hon</td><td>${sgn(i.gold)}</td></tr></table>
  <table class="bk" style="margin-top:8px">${row('Village farms', `+${i.gb}`)}${row('Fields and tanks', `+${i.fld}`)}${UN.filter(x => i.upk[x.k] > 0).map(x => row(`Feeding ${x.n.toLowerCase()}`, `−${Math.round(i.upk[x.k] * 10) / 10}`, 'neg')).join('')}<tr class="tot"><td>Grain</td><td>${sgn(i.grain)}</td></tr></table>
  <table class="bk" style="margin-top:8px">${(() => { const ri = resIncome(); return GOODS.map(r => row(`${RES[r].n} (stock ${S.res[r] || 0})`, `+${ri[r].toFixed(1)}`)).join(''); })()}</table>
  <p class="inc" style="margin:8px 0 0">Fort yields scale with each fort's morale (×0.5 at 0, ×1 at 60, ×1.33 at 100). Loyalty ${S.loy}: battle strength ×${moraleMul().toFixed(2)}. ${['Low taxes: +2 a season.', 'Normal taxes.', 'High taxes: −3 a season.'][S.tax]} Below 25, soldiers desert.</p>`;
}
function powPanel() {
  const cs = Object.entries(COAL).filter(([k]) => S.coal[k]);
  $('#powInfo').innerHTML = `<h4>Powers<span class="inc">anger</span></h4><div class="ang">${powers().map(f => { const nm = f === 'L' ? FAC.N[0] : FAC[f][0]; if (!alive(f)) return `<span class="dead">${nm}</span><i></i><span class="inc">gone</span>`; const v = S.anger[f], col = v >= TH1() ? '#ff3b2f' : v >= TH0() ? '#e0603f' : v >= CALM() ? '#d6a24a' : '#7cc48a'; return `<span>${nm}${S.allies[f] ? ' ⚔' : S.treaty[f] ? ' ⚖' : ''}</span><i class="live" style="--t0:${TH0()}%;--t1:${TH1()}%"><b style="width:${v}%;background:${col}"></b></i><span>${v}</span>`; }).join('')}</div>
  <p class="inc" style="margin:6px 0 0">Past ${TH0()}: counter-attacks. Past ${TH1()}: all-out war. ⚖ treaty, ⚔ ally.</p>${S.gc ? '<p class="inc" style="color:var(--red);margin:6px 0 0"><b>Grand coalition against you</b>: you are too strong for the other powers’ comfort.</p>' : ''}${cs.length ? `<p class="inc" style="color:var(--red);margin:6px 0 0"><b>Allied against you:</b> ${cs.map(([, c]) => c.n).join(', ')}.</p>` : ''}`;
}

/* ---------- top-bar menus ---------- */
function balanceHtml() {
  const sh = shares(), opts = allyOpts(), act = Object.entries(S.allies);
  let h = `<div class="dr" style="display:block"><b>Balance of power</b><small style="display:block">Share of all military strength on the map. A power above 30% (or one leading an alliance) is a threat others will help you fight. Grow past 45% yourself and the rest unite against you.</small>`;
  h += Object.entries(sh).sort((a, b) => b[1] - a[1]).map(([f, v]) => `<div class="shr"><span>${f === 'S' ? FAC.S[0] + ' (you)' : FAC[f][0]}</span><i><b style="width:${Math.round(v * 100)}%;background:${FAC[f][1]}"></b></i><span>${Math.round(v * 100)}%</span></div>`).join('');
  if (act.length) h += act.map(([g, x]) => `<div class="dr"><span>\u2694 Allied with the <b>${FAC[g][0]}</b> against the ${FAC[x][0]}<br><small>They send armies against the ${FAC[x][0]} every few seasons. Ends if their anger reaches 50.</small></span><button class="btn sm" data-alend="${g}">End</button></div>`).join('');
  if (opts.length) h += opts.map(o => `<div class="dr"><span>Alliance: <b>${FAC[o.g][0]}</b> against the <b>${FAC[o.x][0]}</b><br><small>Uses an envoy. ${FAC[o.g][0]} anger is ${S.anger[o.g]}; alliances need it under 45. Also counts as a peace treaty.</small></span><button class="btn sm" data-al="${o.g}:${o.x}" ${envoyLeft() < 1 || S.gold < tCost(60) ? 'disabled' : ''}>Ally (${tCost(60)})</button></div>`).join('');
  else if (!act.length) h += '<p class="inc" style="margin:6px 0 0">No alliance is possible right now: no power is strong enough to scare its neighbours, or those neighbours are too angry with you (45+).</p>';
  return h + '</div>';
}
function treatyBtns(f) {
  const t = S.treaty[f], a = S.anger[f], no = envoyLeft() < 1; let h = '<span class="cb">';
  if (t === 0) h += `<button class="btn sm" data-tr="${f}:1" ${no || a >= 35 || S.gold < tCost(50) ? 'disabled' : ''} title="Needs anger below 35">Peace (${tCost(50)})</button>`;
  if (t === 1) h += `<button class="btn sm" data-tr="${f}:2" ${no || a >= 25 || S.gold < tCost(80) ? 'disabled' : ''} title="Needs anger below 25">Military access (${tCost(80)})</button>`;
  if (t > 0) h += `<button class="btn sm" data-tr="${f}:0">Renounce</button>`;
  return h + '</span>';
}
/* the Details panel: one section open at a time, the rest folded */
function applyAcc() { $$('#side > .box').forEach(b => b.classList.toggle('shut', b.id !== OPENBOX)); }
function sideShut(v) { $('#game').classList.toggle('sideshut', v); try { localStorage.setItem('swarajya-side', v ? '0' : '1'); } catch (e) { } }
/* a drawer section that opens on its own and collapses when another opens */
function secs(list) {
  const want = OPENSEC[POP] || list[0][0];
  return list.filter(x => x[3] !== false).map(([id, title, body, show, note]) => `<section class="psec ${want === id ? 'open' : ''}" data-sec="${id}"><h5>${title}${note ? `<small>${note}</small>` : ''}</h5><div class="psb">${body}</div></section>`).join('');
}
function renderPop() {
  const p = $('#pop'); if (!POP) { p.hidden = true; return; } let t = '', h = '';
  if (POP === 'treasury') {
    t = 'Treasury'; const i = income();
    h = secs([
      ['tax', 'Tax rate', `<div class="seg">${['Low', 'Normal', 'High'].map((x, k) => `<button class="btn sm ${S.tax === k ? 'on' : ''}" data-tax="${k}">${x}</button>`).join('')}</div><p class="inc" style="margin-top:6px">Low: ×0.7 hon, +2 loyalty and +1 fort morale a season. High: ×1.35 hon, −3 loyalty and −2 fort morale a season.</p>`, true, ['Low', 'Normal', 'High'][S.tax]],
      ['season', 'This season', `<p class="inc">${sgn(i.gold)} hon, ${sgn(i.grain)} grain${S.debt ? ` · loan: ${S.debt} repayments left` : ''}. The full breakdown is under Kingdom accounts in the Details panel.</p>`, true, `${sgn(i.gold)} hon`],
      ['trade', 'Trade goods', `<div class="dr"><span><small>Grain, wood, stone, iron, horses and saltpetre are bought and sold in the Market.</small></span><button class="btn sm" data-gomkt>Open market</button></div>`, true]]);
  } else if (POP === 'diplo') {
    t = 'Diplomacy';
    const relHtml = `<p class="inc">${envoyLeft() < 1 ? 'Your envoys have all left this season.' : `${envoyLeft()} envoy${envoyLeft() > 1 ? 's' : ''} available. Gifts worth 30 hon lower anger by 15; treaties also take an envoy.`}${Object.keys(RIV).length ? ` ${Object.keys(RIV).map(k => FAC[k][0]).join(' and ')} resent whoever courts the other.` : ''}</p>` +
      powers().filter(alive).map(f => { const v = S.anger[f]; return `<div class="dr"><span><b>${FULL[f]}</b><br><small>Anger ${v} · ${S.allies[f] ? `your ally against the ${FAC[S.allies[f]][0]}` : v >= TH1() ? 'at war' : v >= TH0() ? 'counter-attacking' : v >= CALM() ? 'hostile' : v >= 20 ? 'wary' : 'friendly'}${RIV[f] && alive(RIV[f]) ? ` · ${FAC[RIV[f]][0]} +5 if courted` : ''}${f !== 'L' ? ` · <b>${TREATY[S.treaty[f]]}</b>` : ''}</small>${f !== 'L' ? treatyBtns(f) : ''}</span><button class="btn sm" data-env="${f}" ${envoyLeft() < 1 || S.gold < 30 ? 'disabled' : ''}>Envoy</button></div>`; }).join('') +
      (Object.keys(S.dead).length ? `<p class="inc" style="margin-top:8px">Destroyed: ${Object.keys(S.dead).map(f => `${FULL[f]} (${whenOf(S.dead[f])})`).join(', ')}.</p>` : '') +
      '';
    const rulesHtml = `<p class="inc" style="margin-top:8px">Peace (anger under 35): their armies leave you alone and anger cools faster. Military access (under 25): your troops may enter and cross their forts. Treaties collapse at anger 50; breaking one yourself shames you before every court.</p><p class="inc">${Object.values(COAL).map(c => `<b style="color:${Object.entries(COAL).some(([k, cc]) => cc === c && S.coal[k]) ? 'var(--red)' : 'var(--mute)'}">${c.n}</b>: ${c.d}`).join('<br>')}</p>`;
    const hot = powers().filter(f => alive(f) && S.anger[f] >= TH0()).length;
    h = secs([['rel', 'Relations', relHtml, true, hot ? `${hot} hostile` : `${envoyLeft()} envoy${envoyLeft() === 1 ? '' : 's'} free`], ['bal', 'Balance of power', balanceHtml(), true, S.gc ? 'coalition against you' : ''], ['riv', 'Between the other powers', rivalsHtml(), true, `${Object.keys(S.war || {}).length} wars`], ['rules', 'How treaties and pacts work', rulesHtml, true]]);
  } else if (POP === 'intel') {
    t = 'Spy network'; const cost = has('spyschool') ? 25 : 40;
    h = secs([['ag', 'Agents', `<div class="dr"><span>${spiesIdle()} idle of ${S.agents.length} agents<br><small>Up to 4. Tap an enemy fort to send one in; once inside, its card offers missions.</small></span><button class="btn sm" data-hire ${S.gold < cost || S.agents.length >= 4 ? 'disabled' : ''}>Hire (${cost})</button></div>` +
      S.agents.map(a => `<div class="dr"><span><b>${a.name}</b><br><small>Loyalty ${a.loy} · Skill ${a.skill} · ${a.at ? `${a.hunt ? 'counter-spy in' : 'in'} ${F[a.at].n} until ${whenOf(a.until)}` : 'idle'}</small></span>${a.at ? `<span><button class="btn sm" data-go="${a.at}">Show</button> <button class="btn sm" data-recall="${a.id}">Recall</button></span>` : ''}</div>`).join(''), true, `${spiesIdle()} idle`],
      ['cs', 'Counter-espionage', (() => { const rep = mine().filter(k => suspAt(k)), hs = S.agents.filter(a => a.hunt);
        return (rep.length ? rep.map(k => `<div class="dr"><span><b style="color:#e29ad0">${F[k].n}</b><br><small>${SYMPTOM[suspAt(k).k]} · ${whenOf(suspAt(k).t)}${hunterAt(k) ? ' · counter-spy on watch' : ''}</small></span><button class="btn sm" data-go="${k}">Show</button></div>`).join('') : '<p class="inc">No unusual activity reported in your forts.</p>')
          + (hs.length ? `<p class="inc">On watch: ${hs.map(a => `${esc(a.name)} in ${F[a.at].n}`).join(', ')}.</p>` : '')
          + `<p class="inc">Rival spies hide in your forts, especially when their master is angry. Fires, crumbling walls, rumours and missing gold are signs of one. Open the fort and deploy a counter-spy (${HUNT_COST} hon, uses an idle agent). A caught spy can be interrogated, turned, ransomed or executed.</p>`; })(), true, (() => { const r = mine().filter(k => suspAt(k)).length; return r ? `${r} report${r > 1 ? 's' : ''}` : ''; })()],
      ['how', 'How spying works', '<p class="inc" style="margin-top:6px">Skill raises success and lowers the chance of capture, and grows with each success. A captured agent with low loyalty may confess who sent him. Send agents by tapping an enemy fort on the map.</p>', true]]);
  } else if (POP === 'reform') {
    t = 'Tech tree'; const r = S.ref, sel = REF.find(x => x.k === TECHSEL);
    h = `<p class="inc">${r.cur ? `Researching <b style="color:var(--ink)">${REF.find(z => z.k === r.cur).n}</b>: ${r.left} season${r.left > 1 ? 's' : ''} left.` : 'Pick a tech: pay now and it takes effect after a few seasons. Each tier needs one tech from the tier before it.'}</p>
    <div class="tree">${Object.entries(CATS).map(([c, cn]) => `<div class="tcol"><b>${cn}</b>${[1, 2, 3].map(tr => `<div class="tier">${REF.filter(x => x.cat === c && x.tier === tr).map(x => { const st = has(x.k) ? 'done' : r.cur === x.k ? 'cur' : techOpen(x) ? 'open' : 'lock'; return `<button class="tech ${st} ${TECHSEL === x.k ? 'sel' : ''}" data-ts="${x.k}"><span>${'I'.repeat(tr)}</span>${x.n}</button>`; }).join('')}</div>`).join('')}</div>`).join('')}</div>`;
    if (sel) { const ok = !r.cur && !has(sel.k) && techOpen(sel) && S.gold >= sel.c && (!sel.need || sel.need()); h += `<div class="dr" style="margin-top:8px"><span><b>${sel.n}</b> <span class="inc">${CATS[sel.cat]} · tier ${sel.tier}</span><br><small>${sel.d} ${sel.c} hon, ${sel.t} seasons.${!techOpen(sel) ? ' Locked: research a lower tier first.' : ''}${sel.need && !sel.need() ? ' Not possible right now.' : ''}</small></span>${has(sel.k) ? '<span class="inc">In force</span>' : `<button class="btn sm pri" data-r="${sel.k}" ${ok ? '' : 'disabled'}>Research</button>`}</div>`; }
  } else if (POP === 'alerts') {
    t = 'Threats'; const th = threats();
    h = th.length ? th.sort((x, y) => x.eta - y.eta).map(x => {
      if (x.sea) return `<div class="dr"><span><b style="color:${FAC[SC.seaPower][1]}">${FAC[SC.seaPower][0]} fleet</b> → ${F[x.t].n}<br><small>${x.men} men land next season. Your defence there: ${Math.round(playerDef(x.t, true))}.</small></span><button class="btn sm" data-go="${x.t}">Show</button></div>`;
      const atk = Math.round(aStr(x.a, 'a', nodeU(S.nodes[x.t]).gun)), df = Math.round(playerDef(x.t, false, x.a.u.gun));
      return `<div class="dr"><span><b style="color:${FAC[x.a.f][1]}">${FAC[x.a.f][0]} army</b> → ${F[x.t].n} in ${x.eta} season${x.eta > 1 ? 's' : ''}<br><small>${comp(x.a)}, fatigue ${Math.round(x.a.fat || 0)}. Attack about ${atk} vs your defence ${df}: <b style="color:${atk > df ? 'var(--red)' : 'var(--ok)'}">${atk > df ? 'likely to fall' : 'should hold'}</b>. Route: ${x.path.map(k => F[k].n).join(' → ')}.</small></span><button class="btn sm" data-go="${x.t}">Show</button></div>`;
    }).join('') : '<p class="inc">No known armies are marching on you. Armies out of sight can still surprise you: watchtowers, spies and the codebreakers tech extend your warning.</p>';
  } else if (POP === 'market') {
    t = 'Market'; const P = partners(), sp = spread();
    let ph = P.length ? `<p class="inc">Trading with: ${P.map(f => f === 'L' ? FAC.N[0] : FAC[f][0]).join(', ')}. Powers at war with you (anger ${TH0()}+) refuse to trade, which shrinks supply and raises prices. Spread ${Math.round(sp * 100)}% (fewer partners means a wider spread). Buying pushes a price up; selling pushes it down; the pressure fades each season.</p>` : '<p class="inc" style="color:var(--red)">Every power is at war with you: the market is closed until relations improve.</p>';
    ph += `<table class="bk mkt"><tr><td><b>Good</b></td><td>You have</td><td>Buy</td><td>Sell</td><td></td></tr>${Object.keys(RES).map(r => { const lp = (S.lastPrice || {})[r], mp = midPrice(r), tr = lp ? (mp > lp * 1.03 ? '<span style="color:var(--red)">▲</span>' : mp < lp * .97 ? '<span style="color:var(--ok)">▼</span>' : '') : ''; const cb = canBuy(r); const q = r === 'grain' ? 50 : 10; return `<tr><td>${RES[r].n} ${tr}<br><span class="inc">${cb ? 'from ' + suppliers(r).map(f => f === 'L' ? 'local lords' : FAC[f][0]).join(', ') : 'no supplier'}</span></td><td>${have(r)}</td><td>${cb ? buyPrice(r) : '–'}</td><td>${canSell() ? sellPrice(r) : '–'}</td><td><span class="cb" style="justify-content:flex-end;margin:0"><button class="btn sm" data-mt="buy:${r}:${q}" ${!cb || S.gold < Math.ceil(buyPrice(r) * q) ? 'disabled' : ''}>Buy ${q}</button><button class="btn sm" data-mt="sell:${r}:${q}" ${!canSell() || have(r) < q ? 'disabled' : ''}>Sell ${q}</button></span></td></tr>`; }).join('')}</table>`;
    const oh = `<div class="dr" style="display:block"><small style="display:block">Filled at the end of a season if the price reaches your limit. Hon (or goods) are set aside now and returned if the order expires after 4 seasons.</small>
    <div class="cb"><select id="oSide" class="txt" style="width:auto"><option value="buy">Buy</option><option value="sell">Sell</option></select><input id="oQty" class="txt" type="number" min="1" value="20" style="width:80px"><select id="oRes" class="txt" style="width:auto">${Object.keys(RES).map(r => `<option value="${r}">${RES[r].n}</option>`).join('')}</select><span class="inc" style="align-self:center">at</span><input id="oLim" class="txt" type="number" step="0.1" min="0.1" value="5" style="width:80px"><span class="inc" style="align-self:center">hon each</span><button class="btn sm pri" data-ord>Place</button></div></div>`;
    const lh = S.orders.map(o => `<div class="dr"><span>${o.side === 'buy' ? 'Buy' : 'Sell'} ${o.qty} ${RES[o.r].n.toLowerCase()} at ${o.side === 'buy' ? '≤' : '≥'} ${o.limit}<br><small>Now ${o.side === 'buy' ? buyPrice(o.r) : sellPrice(o.r)} · expires ${whenOf(o.until)}</small></span><button class="btn sm" data-ocan="${o.id}">Cancel</button></div>`).join('');
    h = secs([['prices', 'Prices', ph, true, P.length ? `${P.length} trading partners` : 'closed'], ['order', 'Place a standing order', oh, true], ['mine', 'Your open orders', lh || '<p class="inc">None yet.</p>', true, `${S.orders.length}`]]);
  } else if (POP === 'log') { t = 'Chronicle'; h = `<div class="log">${S.log.map(([m, c]) => `<div class="${c}">${m}</div>`).join('')}</div>`; }
  else if (POP === 'menu') {
    t = 'Menu';
    h = `<p class="inc">${SC.title} · ${DIFF[S.cfg.diff].n} · ${S.cfg.world === 'open' ? 'Open world (fair start)' : 'Historical storyline · ' + MODES[S.cfg.mode].n}${S.cfg.mode === 'limited' ? ` (${S.cfg.limit} seasons)` : S.cfg.mode === 'score' ? ` (target ${S.cfg.target})` : ''}. Saved automatically in this browser.</p>
    ${Account.cloud() && Account.profile ? `<div class="dr"><span style="display:flex;gap:8px;align-items:center">${emblemSvg(Account.profile.emblem, 32)}<span><b>${esc(Account.profile.name)}</b><br><small>${Account.premium() ? 'Premium' : 'Free plan'}</small></span></span><button class="btn sm" data-m="me">Profile</button></div>` : ''}<div class="mbtns"><button class="btn" data-m="anim">Battle scenes: ${S.cfg.anim === false ? 'off' : 'on'}</button><button class="btn" data-m="snd">Sound: ${SND.cfg.mute ? 'off' : 'on'}</button><button class="btn" data-m="intro">Story intro: ${introOn() ? 'on' : 'off'}</button><label class="vol">Music<input type="range" min="0" max="1" step=".05" value="${SND.cfg.music}" data-vol="music" aria-label="Music volume"></label><label class="vol">Effects<input type="range" min="0" max="1" step=".05" value="${SND.cfg.sfx}" data-vol="sfx" aria-label="Effects volume"></label>${S.mp ? '' : '<button class="btn" data-m="tut">Replay tutorial</button>'}<button class="btn" data-m="how">How to play</button><button class="btn" data-m="home">${S.mp ? 'Main menu (keep my seat)' : 'Main menu'}</button>${S.mp ? '<button class="btn" data-m="mpleave">Leave this game: a bot takes my seat</button>' : '<button class="btn" data-m="restart">Restart this campaign</button>'}</div>`;
  }
  p.classList.toggle('wide', POP === 'reform' || POP === 'market');
  p.innerHTML = `<div class="ph"><b>${t}</b><button class="x" data-pc aria-label="Close">×</button></div>${h}`; p.hidden = false;
  p.style.top = ''; p.style.left = '';
  p.querySelectorAll('.psec > h5').forEach(hd => hd.onclick = e => { e.stopPropagation(); const sec = hd.parentElement, id = sec.dataset.sec, was = sec.classList.contains('open'); p.querySelectorAll('.psec').forEach(x => x.classList.remove('open')); if (!was) sec.classList.add('open'); OPENSEC[POP] = was ? '-' : id; });
  const on = (sel, fn) => p.querySelectorAll(sel).forEach(b => b.onclick = e => { e.stopPropagation(); fn(b); render(); save(); });
  on('[data-pc]', () => { POP = null; }); on('[data-gomkt]', () => { POP = 'market'; });
 on('[data-mt]', b => { const [side, r, q] = b.dataset.mt.split(':'); trade(r, +q, side); });
 on('[data-ord]', () => { const side = $('#oSide').value, r = $('#oRes').value, q = Math.max(1, Math.round(+$('#oQty').value || 0)), lim = Math.max(.1, +(+$('#oLim').value || 0).toFixed(1)); if (!placeOrder(side, r, q, lim)) log(side === 'buy' ? 'Not enough hon to back that order.' : 'You do not have that much to sell.', 'w'); });
 on('[data-ocan]', b => cancelOrder(+b.dataset.ocan, 'cancelled')); on('[data-tax]', b => { S.tax = +b.dataset.tax; }); on('[data-sell]', () => { S.grain -= 50; S.gold += 30; }); on('[data-buy]', () => { S.gold -= 40; S.grain += 40; });
  on('[data-env]', b => sendEnvoy(b.dataset.env)); on('[data-al]', b => { const [g, x] = b.dataset.al.split(':'); signAlliance(g, x); }); on('[data-alend]', b => endAlliance(b.dataset.alend, 'you ended it')); on('[data-tr]', b => { const [f, l] = b.dataset.tr.split(':'); if (+l === 0) breakTreaty(f, false); else signTreaty(f, +l); });
  on('[data-hire]', () => { S.gold -= has('spyschool') ? 25 : 40; const ag = newAgent(); S.agents.push(ag); log(`${ag.name} joins your spy network.`); });
  on('[data-recall]', b => { const ag = S.agents.find(a => a.id === +b.dataset.recall); if (ag) { log(`${ag.name} is recalled from ${F[ag.at].n}.`); if (ag.hunt) recallHunter(ag); else recallAgent(ag); } });
  on('[data-go]', b => { POP = null; S.sel = b.dataset.go; centreOn(b.dataset.go); });
  on('[data-ts]', b => { TECHSEL = b.dataset.ts; });
  on('[data-r]', b => { const x = REF.find(z => z.k === b.dataset.r); S.gold -= x.c; S.ref.cur = x.k; S.ref.left = x.t; log(`Research begun: ${x.n}.`); });
  p.querySelectorAll('[data-vol]').forEach(i => { i.oninput = () => SND.set(i.dataset.vol, +i.value); i.onclick = e => e.stopPropagation(); });
  p.querySelectorAll('[data-m]').forEach(b => b.onclick = e => { e.stopPropagation(); POP = null; const m = b.dataset.m; if (m === 'me') { Account.menu(); return; } if (m === 'anim') { S.cfg.anim = S.cfg.anim === false; POP = 'menu'; render(); save(); return; } if (m === 'snd') { SND.set('mute', !SND.cfg.mute); POP = 'menu'; render(); return; } if (m === 'intro') { setIntro(!introOn()); POP = 'menu'; render(); return; } if (m === 'how') howTo(); if (m === 'tut') { render(); tutStart(); return; } if (m === 'home') goHome(); if (m === 'mpleave') { modal('<h2>Leave this online game?</h2><p>A bot will play your side from now on. You can take your seat back later from the room code while the game lasts.</p>', [['Leave', () => { closeM(); MP.leave(); }, 'pri'], ['Stay', closeM]]); return; } if (m === 'restart') setupDialog(S.sc); });
}
function centreOn(id) { const f = F[id]; VB.x = f.x - VB.w / 2; VB.y = f.y - VB.h / 2; clampView(); setView(); }

/* ---------- dialogs ---------- */
function modal(html, btns) { const b = $('#mbox'); b.innerHTML = html + (btns ? `<div class="mbtns">${btns.map((x, i) => `<button class="btn ${x[2] || ''}" data-mb="${i}">${x[0]}</button>`).join('')}</div>` : ''); b.querySelectorAll('[data-mb]').forEach(el => el.onclick = () => btns[+el.dataset.mb][1]()); $('#modal').hidden = false; b.scrollTop = 0; }
function closeM() { $('#modal').hidden = true; flushPending(); if ($('#modal').hidden && S && typeof captiveModal === 'function') captiveModal(); }
function moveDialog(from, to, fast) {
  const a = S.nodes[from], b = S.nodes[to], hostile = hostileTo(to), guest = b.o !== 'S' && !hostile, sea = isSea(from, to);
  const foeGuns = hostile ? armiesAt(to).reduce((x, y) => x + y.u.gun, 0) : 0, cost = (fast ? 22 : sea ? 18 : 12) + (monsoon() ? 8 : 0);
  const kinds = UN.filter(x => a.u[x.k] > 0 && (!fast || x.k === 'cav'));
  modal(`<p class="kick">${hostile ? 'Attack' : 'Move'} · ${F[from].n} → ${F[to].n}${fast ? ' · cavalry ride, two roads' : sea ? ' · by sea' : ''}</p><h2>${hostile ? `Assault ${F[to].n}` : guest ? `Enter ${F[to].n} as guests` : `${sea ? 'Sail' : 'March'} to ${F[to].n}`}</h2>
  ${kinds.map(x => `<div class="slr"><span>${x.n} <span class="inc">${Math.round(a.hp[x.k])}%</span></span><input type="range" data-s="${x.k}" min="0" max="${a.u[x.k]}" value="${a.u[x.k]}"><b id="v_${x.k}">${a.u[x.k]}</b></div>`).join('')}
  <div class="odds" id="odds"></div>`, [[hostile ? 'Attack' : sea ? 'Sail' : 'March', () => { const u = pickU(); if (sumU(u) === 0) return; if (sea && lift(u) > ships()) return; closeM(); MODE = null; if (hostile) { const r = assault(from, to, u, fast); render(); playBattle(r).then(after); } else { march(from, to, u, fast); after(); } }, 'pri'], ['Cancel', closeM]]);
  const pickU = () => { const u = Z(); $$('[data-s]').forEach(r => u[r.dataset.s] = +r.value); return u; };
  const upd = () => {
    const u = pickU(); UN.forEach(x => { const e = $('#v_' + x.k); if (e) e.textContent = u[x.k]; });
    let note = `Fatigue after: ${Math.min(100, Math.round((a.fat || 0) + cost))} (strength ×${fatM((a.fat || 0) + cost).toFixed(2)}). Rest a season in a fort to recover.`;
    if (sea) note = `Ships needed: ${lift(u)} (1 per 15 men); you have ${ships()}. ${lift(u) > ships() ? '<b style="color:var(--red)">Not enough ships.</b> Build dockyards on coastal forts.' : ''} ` + note;
    if (hostile) { const at = atkStr(u, a.hp, (a.fat || 0) + cost, true, foeGuns, to), df = enemyDef(to), p = winP(at, df), ak = AK[b.o];
      $('#odds').innerHTML = `Your strength <b>${Math.round(at)}</b> vs defence <b>${Math.round(df)}</b>. Chance of victory <b>${Math.round(p * 100)}%</b>.<div class="bar"><b style="width:${p * 100}%"></b></div><p class="inc" style="margin:6px 0 0">${note} Cannon and elephants hit hardest in an assault; cavalry and archers are weak against walls.${!F[to].t ? ` ${UN.find(x => x.k === (SC.hillUnit || 'inf')).n} get +20% storming hill forts.` : ''}${foeGuns ? ' Enemy guns here will panic elephants.' : ''} ${ak ? `Attacking raises ${FAC[b.o][0]} anger by 12.` : ''}${ak && S.treaty[ak] ? ' <b style="color:var(--red)">This breaks your treaty.</b>' : ''}</p>`; }
    else $('#odds').innerHTML = `<p class="inc" style="margin:0">${guest ? `Military access lets you cross ${FAC[b.o][0]} forts; guests make your host uneasy. ` : ''}${note}</p>`;
  };
  $$('[data-s]').forEach(r => r.oninput = upd); upd();
}
let toastT = null;
function toast(k) { const t = $('#toast'); if (k <= 0) { t.hidden = true; return; } const items = S.log.slice(0, Math.min(k, 6)); t.innerHTML = `<b>${season()} ${year()}: season report</b>${items.map(([m, c]) => `<div class="${c}">${m}</div>`).join('')}${k > 6 ? `<div class="inc">+${k - 6} more in the Chronicle</div>` : ''}`; t.hidden = false; t.onclick = () => { t.hidden = true; }; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 9000); }
function onPowerDefeated(f) { PEND.push(f); }
function flushPending() { if (!PEND.length || !$('#modal').hidden || !S) return; const f = PEND.shift(); modal(`<p class="kick">${season()} ${year()}</p><h2>The ${FULL[f]} has fallen</h2><p>Its last fort is in other hands. It is gone from the map, its armies scattered, and its name now belongs to the chronicles. (+250 score)</p>`, [['Onward', closeM, 'pri']]); }
function howTo() {
  modal(`<p class="kick">How to play</p><h2>${SC.title}</h2><ol class="how">
  <li><b>Tap a fort</b> to open its card. Your forts have Orders, Recruit, Build and Govern tabs; enemy forts show what you know and how you can strike.</li>
  <li><b>Each regiment acts once a season.</b> Press March, then tap a glowing fort. Percentages are your odds. Blue rings are cavalry rides: two roads in one season, through your own or allied forts.</li>
  <li><b>Health and fatigue.</b> Battles wound troops as well as kill them; marching tires them. Resting a season in your own fort heals and refreshes. Tired, wounded armies fight badly.</li>
  <li><b>Cannon</b> bombard a neighbouring fort without moving. <b>Sieges</b> starve a garrison season by season while your troops hold the lines.</li>
  <li><b>Sea lanes</b> need warships: one per 15 men carried.</li>
  <li><b>Fort morale.</b> Conquered forts resent you. Below 25 the people can overthrow your governor unless a strong garrison holds. Use the Govern tab.</li>
  <li><b>Powers</b> grow angry when attacked, and border friction slowly angers neighbours. Past ${TH0()} they counter-attack; past ${TH1()} it is war (thresholds depend on difficulty). If one power grows too strong, ally with its rivals in Diplomacy; if you grow too strong, a grand coalition forms against you. Envoys and treaties calm them; enemies may ally against you. A power that loses its last fort is destroyed; losing its capital splinters it.</li>
  <li><b>Spies</b> work inside enemy forts: sabotage, desertion, stolen war plans. A captured spy may confess.</li>
  <li><b>Enemy spies</b> hide in your forts too, more often when their master is angry. A pink eye on a fort means unusual activity: open the fort and deploy a counter-spy. Interrogate, turn, ransom or execute whoever he catches.</li></ol>`, [['Got it', closeM, 'pri']]);
}

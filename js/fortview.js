/* Close-up fort views. When the map is zoomed in far enough, each fort is drawn as an illustrated
   scene built from its real state: wall level and towers, every building you have raised, fields,
   farms, mines and docks, the garrison at the gate, siege camps, unrest and scaffolding on anything
   built this season. Zoomed out, the plain map markers return. */
'use strict';
const NEAR_PPU = 1.8; // screen pixels per map unit at which close-ups appear
let NEAR = false;

const FV = {
  rx: 30, ry: 12, cy: 4,
  stoneB: '#8e8064', stoneF: '#bba982', stoneTop: '#d6c69c', stoneD: '#6b5e46',
  water: '#1f4d66', wave: '#5d93ad'
};
const ept = t => [FV.rx * Math.cos(t), FV.cy + FV.ry * Math.sin(t)];
const deg = d => d * Math.PI / 180;

function fvTerrain(f, col) {
  let s = '';
  if (f.t === 's') {
    s += `<ellipse cx="0" cy="12" rx="52" ry="24" fill="${FV.water}"/><path class="fv-wave" d="M-44 26 q6 -3 12 0 t12 0 t12 0 M10 30 q6 -3 12 0 t12 0" stroke="${FV.wave}" stroke-width="1.2" fill="none" stroke-dasharray="4 3"/>`;
    s += `<ellipse cx="0" cy="10" rx="38" ry="15" fill="#6d6757" stroke="#4d4839" stroke-width="1.2"/>`;
  } else if (f.t === 'c') {
    s += `<ellipse cx="0" cy="13" rx="50" ry="20" fill="#6b5f3e"/><ellipse cx="0" cy="13" rx="40" ry="15" fill="#776a46"/>`;
  } else if (f.t === 'p') {
    s += `<ellipse cx="0" cy="13" rx="50" ry="20" fill="#56603f"/><path d="M-52 22 L-40 -6 L-30 18Z M52 22 L40 -6 L30 18Z" fill="#4a4535" stroke="#36322a"/>`;
  } else {
    s += `<path d="M-50 30 C-40 10 -28 0 0 0 C28 0 40 10 50 30 Z" fill="#56613f" stroke="#3b432e" stroke-width="1.2"/><path d="M-36 24 l5 -8 l4 6 M28 22 l4 -7 l5 8 M-14 28 l3 -5 l3 4" stroke="#3b432e" stroke-width="1.2" fill="none"/>`;
  }
  if (f.coast && f.t !== 's') s += `<path d="M18 33 Q34 22 54 8 L54 33Z" fill="${FV.water}"/><path class="fv-wave" d="M30 29 q4 -2 8 0 t8 0" stroke="${FV.wave}" stroke-width="1.1" fill="none" stroke-dasharray="3 3"/>`;
  s += `<ellipse cx="0" cy="13" rx="47" ry="20" fill="none" stroke="${col}" stroke-width="2.6" opacity=".85"/>`;
  return s;
}

function fvTower(x, y, h, L) {
  const th = h + 7;
  let s = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-3.6" y="${-th}" width="7.2" height="${th}" fill="${FV.stoneF}" stroke="${FV.stoneD}" stroke-width=".8"/><rect x="1.2" y="${-th}" width="2.4" height="${th}" fill="${FV.stoneB}"/>`;
  s += `<rect x="-4.6" y="${-th - 2.6}" width="9.2" height="2.6" fill="${FV.stoneTop}" stroke="${FV.stoneD}" stroke-width=".7"/><path d="M-4.6 ${-th - 2.6} v-1.6 h2 v1.6 M-1 ${-th - 2.6} v-1.6 h2 v1.6 M2.6 ${-th - 2.6} v-1.6 h2 v1.6" fill="${FV.stoneTop}" stroke="${FV.stoneD}" stroke-width=".6"/>`;
  if (L >= 3) s += `<path d="M-3 ${-th - 4.2} q3 -5 6 0z" fill="#e2d6b6" stroke="${FV.stoneD}" stroke-width=".6"/>`;
  return s + `<rect x="-1" y="${-th + 4}" width="2" height="2.6" fill="#2a2016"/></g>`;
}

function fvWalls(L, back) {
  const { rx, ry, cy } = FV;
  if (!L) {
    // wooden palisade
    const arc = back ? `M${-rx} ${cy} A${rx} ${ry} 0 0 1 ${rx} ${cy}` : `M${-rx} ${cy} A${rx} ${ry} 0 0 0 ${rx} ${cy}`;
    return `<path d="${arc}" fill="none" stroke="#7a5a34" stroke-width="3.2" stroke-dasharray="1.6 1"/>`;
  }
  const h = [0, 5, 7, 9][L];
  let s = back
    ? `<path d="M${-rx} ${cy} A${rx} ${ry} 0 0 1 ${rx} ${cy} L${rx} ${cy - h} A${rx} ${ry} 0 0 0 ${-rx} ${cy - h} Z" fill="${FV.stoneB}" stroke="${FV.stoneD}" stroke-width=".8"/>`
    : `<path d="M${-rx} ${cy} A${rx} ${ry} 0 0 0 ${rx} ${cy} L${rx} ${cy - h} A${rx} ${ry} 0 0 1 ${-rx} ${cy - h} Z" fill="${FV.stoneF}" stroke="${FV.stoneD}" stroke-width=".8"/>`;
  if (!back) {
    s += `<path d="M${-rx} ${cy - h} A${rx} ${ry} 0 0 0 ${rx} ${cy - h}" fill="none" stroke="${FV.stoneTop}" stroke-width="1.4"${L >= 2 ? ' stroke-dasharray="2 1.4"' : ''}/>`;
    // gate
    const gy = cy + ry;
    s += `<path d="M-3.6 ${gy} v${-(h - 1.5)} a3.6 3.6 0 0 1 7.2 0 v${h - 1.5}Z" fill="#2a2016" stroke="${FV.stoneD}" stroke-width=".6"/>`;
  }
  // towers: gate pair from level 1, flanks from 2, more from 3
  const ang = [70, 110];
  if (L >= 2) ang.push(0, 180, -60, -120);
  if (L >= 3) ang.push(30, 150, -90);
  for (const a of ang.sort((p, q) => Math.sin(deg(p)) - Math.sin(deg(q)))) {
    const isBack = Math.sin(deg(a)) < -.01;
    if (isBack !== back) continue;
    const [x, y] = ept(deg(a));
    s += fvTower(x, y, h, L);
  }
  return s;
}

function fvKeep(f, col, n) {
  let s;
  if (f.t === 'c') {
    s = `<rect x="-10" y="-11" width="20" height="11" fill="#d2c39b" stroke="${FV.stoneD}" stroke-width=".8"/><rect x="5" y="-11" width="5" height="11" fill="#b9aa82"/>`
      + `<path d="M-5 -11 q0 -7 5 -9 q5 2 5 9z" fill="#ece1c4" stroke="${FV.stoneD}" stroke-width=".7"/><path d="M0 -20 v-2" stroke="#c9a640" stroke-width="1"/>`
      + `<path d="M-10 -11 v-4 M10 -11 v-4" stroke="${FV.stoneD}" stroke-width="1.6"/><circle cx="-10" cy="-15.6" r="1.4" fill="#ece1c4"/><circle cx="10" cy="-15.6" r="1.4" fill="#ece1c4"/>`
      + `<path d="M-7 -6 h2 v3 h-2z M-2 -6 h2 v3 h-2z M3 -6 h2 v3 h-2z" fill="#3a2e20"/>`;
  } else {
    s = `<rect x="-7" y="-10" width="14" height="10" fill="#c7b68b" stroke="${FV.stoneD}" stroke-width=".8"/><rect x="3" y="-10" width="4" height="10" fill="#a8996f"/><rect x="-8" y="-11.6" width="16" height="1.8" fill="${FV.stoneTop}" stroke="${FV.stoneD}" stroke-width=".6"/>`
      + `<path d="M-4 -6 h2 v3 h-2z M1 -6 h2 v3 h-2z" fill="#3a2e20"/><path d="M2 -11.6 q2.5 -4 5 0z" fill="#e2d6b6" stroke="${FV.stoneD}" stroke-width=".6"/>`;
  }
  const top = f.t === 'c' ? -22 : -11.6;
  s += `<path d="M-3 ${top} v-13" stroke="#3a2e20" stroke-width="1"/><g transform="translate(-3 ${top - 13})"><path class="fv-flag fv-anim" d="M0 0 L10 2.6 L6 3.4 L10 5.8 L0 6Z" fill="${col}" stroke="#141c18" stroke-width=".5"/></g>`;
  return s;
}

function fvInterior(f, n) {
  const L = n.lv, out = [];
  if (L.watch) out.push([-1, `<g transform="translate(-19 -1)"><rect x="-2.6" y="-22" width="5.2" height="22" fill="#a99467" stroke="${FV.stoneD}" stroke-width=".7"/><rect x="-4.2" y="-24.4" width="8.4" height="2.6" fill="${FV.stoneTop}" stroke="${FV.stoneD}" stroke-width=".6"/><path d="M-4 -24.4 l4 -4 l4 4" fill="#8a5a36"/><g transform="translate(0 -29.6)"><path class="fv-fire fv-anim" d="M-1.6 0 q1.6 -4.4 1.6 -4.4 q1.6 4.4 1.6 4.4z" fill="#ffb347"/></g></g>`]);
  if (L.barracks) {
    let b = `<g transform="translate(14 3)"><rect x="-7" y="-5" width="14" height="5.6" fill="#9a6b45" stroke="#4d3220" stroke-width=".7"/><path d="M-8 -5 L-5.6 -8.4 H5.6 L8 -5Z" fill="#6e3f26" stroke="#4d3220" stroke-width=".6"/><path d="M-5 -3 h2 v3 h-2z M-1 -3 h2 v3 h-2z M3 -3 h2 v3 h-2z" fill="#2c1d12"/>`;
    if (L.barracks >= 2) b += `<path d="M2 9 l3 -5 l3 5z M7.5 7 l2.6 -4.4 l2.6 4.4z" fill="#ddd2b4" stroke="#6b5e46" stroke-width=".5"/>`;
    out.push([3, b + '</g>']);
  }
  if (L.market) {
    const cols = ['#d9534f', '#e6bd55', '#4a90a4', '#7cb46b'], k = L.market * 2;
    let m = '<g transform="translate(-12 8)">';
    for (let i = 0; i < k; i++) { const x = (i % 2) * 7 - 3.5 + (i >= 2 ? -3 : 0), y = i >= 2 ? -5 : 0; m += `<g transform="translate(${x} ${y})"><rect x="-2.6" y="-2.4" width="5.2" height="2.6" fill="#8a6a46"/><path d="M-3.2 -2.4 L-2.4 -5 H2.4 L3.2 -2.4Z" fill="${cols[i % 4]}"/><path d="M-1.6 -5 L-2 -2.4 M0 -5 v2.6 M1.6 -5 L2 -2.4" stroke="#f5efe0" stroke-width=".5"/></g>`; }
    out.push([8, m + '<circle cx="4" cy="1" r=".9" fill="#f1e2c6"/><circle cx="-6" cy="2" r=".9" fill="#f1e2c6"/></g>']);
  }
  return out.sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
}

function fvOutsideBack(f, n) {
  const L = n.lv; let s = '';
  if (f.t === 'c') for (const [x, y] of [[-25, -9], [-14, -12], [13, -12], [24, -9], [-33, -2], [33, -2]]) s += `<g transform="translate(${x} ${y})"><rect x="-2.8" y="-3.6" width="5.6" height="3.6" fill="#cdb98e" stroke="#6b5e46" stroke-width=".5"/><rect x="-3.2" y="-4.4" width="6.4" height="1" fill="#a38a5c"/></g>`;
  if (L.quarry) {
    let q = '<g transform="translate(-40 -3)"><path d="M-9 4 L-6 -6 L6 -7 L9 4Z" fill="#7f7a6c" stroke="#55513f" stroke-width=".7"/>';
    for (let i = 0; i < L.quarry * 3; i++) q += `<rect x="${-6 + (i % 3) * 4}" y="${-4 + Math.floor(i / 3) * 3.4}" width="3.4" height="2.6" fill="#b3ae9f" stroke="#6d695b" stroke-width=".4"/>`;
    s += q + '<circle cx="7" cy="2" r="1" fill="#f1e2c6"/><path d="M7 3 v3" stroke="#f1e2c6" stroke-width=".8"/></g>';
  }
  if (L.mine) {
    let m = '<g transform="translate(40 -3)"><path d="M-9 5 Q-6 -8 0 -9 Q6 -8 9 5Z" fill="#4c443a" stroke="#2f2a24" stroke-width=".7"/><path d="M-3 5 v-5 a3 3 0 0 1 6 0 v5z" fill="#141009"/>';
    m += '<path d="M-8 7 H8" stroke="#6b5e46" stroke-width=".8"/><rect x="3" y="3.4" width="4.4" height="2.6" fill="#7f93a8" stroke="#3b4652" stroke-width=".5"/>';
    if (L.mine >= 2) m += '<path d="M-7 -6 L-4 -14 L-1 -6 M-7.6 -10 H-0.4" stroke="#8a6a40" stroke-width="1" fill="none"/>';
    s += m + '</g>';
  }
  return s;
}

function fvOutsideFront(f, n, col, showMen, men) {
  const L = n.lv; let s = '';
  for (let i = 0; i < (L.fields || 0); i++) {
    const [x, y] = [[-44, 15], [-37, 22], [-48, 23]][i], c = i % 2 ? '#c9b04a' : '#6f9a3a';
    s += `<g transform="translate(${x} ${y})"><path d="M0 0 h12 l-3 5 h-12z" fill="${c}" stroke="#45502a" stroke-width=".5"/><path d="M2 1.2 h9 M1.4 2.6 h9 M0.8 4 h9" stroke="#45502a" stroke-width=".35" opacity=".7"/></g>`;
  }
  if (L.fields >= 3) s += '<rect x="-30" y="27" width="5" height="3" fill="#2f6d8a" stroke="#1d3d4d" stroke-width=".4"/>';
  if (L.studfarm) {
    let h = '<g transform="translate(-21 27)"><rect x="-8.5" y="-3.8" width="17" height="7.6" rx="3" fill="#6a8a44" stroke="#8a6a40" stroke-width=".9" stroke-dasharray="1.6 .8"/>';
    for (let i = 0; i < L.studfarm * 2; i++) h += `<g transform="translate(${-5 + i * 3.4} ${i % 2 ? 1 : -1})"><g class="${i === 0 ? 'fv-graze fv-anim' : ''}"><ellipse rx="1.5" ry=".8" fill="${i % 2 ? '#5a3a22' : '#c49a5a'}"/><path d="M1.2 -.3 l1 -1.2" stroke="${i % 2 ? '#5a3a22' : '#c49a5a'}" stroke-width=".9"/><path d="M-1 .6 v1 M1 .6 v1" stroke="#2c1d12" stroke-width=".4"/></g></g>`;
    s += h + '</g>';
  }
  if (L.nitre) {
    let v = '<g transform="translate(21 27)">';
    for (let i = 0; i < L.nitre * 2; i++) v += `<ellipse cx="${-5 + i * 3.6}" cy="${i % 2 ? 1 : 0}" rx="1.6" ry=".9" fill="#ece6d6" stroke="#7a5a34" stroke-width=".6"/>`;
    s += v + '<g transform="translate(-4 -2)"><circle class="fv-smoke fv-anim" r="1.2" fill="#ffffff" opacity=".5"/></g></g>';
  }
  if (f.coast && L.dock) {
    let d = '<g transform="translate(37 21)"><path d="M-4 0 L10 -4" stroke="#7a5a34" stroke-width="2.4"/>';
    for (let i = 0; i < L.dock; i++) d += `<g transform="translate(${4 + i * 7} ${2 - i * 2})"><g class="fv-boat fv-anim"><path d="M-4 0 h8 l-1.6 2 h-4.8z" fill="#6e3f26"/><path d="M0 0 v-7 M0 -7 l3.6 5 h-3.6" stroke="#3a2e20" stroke-width=".6" fill="#efe6cf"/></g></g>`;
    s += d + '</g>';
  }
  if (showMen && men) {
    const k = Math.min(6, men), gy = FV.cy + FV.ry + 5;
    for (let i = 0; i < k; i++) { const x = (i - (k - 1) / 2) * 4.2; s += `<g transform="translate(${x} ${gy})"><circle cy="-4.6" r="1.1" fill="#e6c9a0"/><path d="M0 -3.4 v3.4" stroke="${col}" stroke-width="2"/><path d="M1.6 -6.6 v7" stroke="#d6d0c0" stroke-width=".5"/></g>`; }
  }
  return s;
}

const FV_SITE = { walls: [-18, 12], fields: [-40, 20], market: [-12, 6], barracks: [14, 1], watch: [-19, -10], dock: [40, 18], studfarm: [-21, 25], quarry: [-40, -5], mine: [40, -5], nitre: [21, 25] };
function fvScaffold(k) {
  const [x, y] = FV_SITE[k] || [0, 0];
  return `<g transform="translate(${x} ${y})"><path d="M-6 3 V-9 M-2 3 V-9 M2 3 V-9 M6 3 V-9 M-6.5 -1 H6.5 M-6.5 -5 H6.5 M-6 3 L-2 -9 M2 3 L6 -9" stroke="#d6b56a" stroke-width=".7" fill="none"/>`
    + `<path d="M8 3 V-15 H1" stroke="#7a5a34" stroke-width="1.1" fill="none"/><path d="M1.6 -15 V-11" stroke="#d6d0c0" stroke-width=".4"/><g transform="translate(1.6 -10)"><rect class="fv-hoist fv-anim" x="-1.4" y="0" width="2.8" height="2.2" fill="#b3ae9f" stroke="#55513f" stroke-width=".4"/></g>`
    + `<g transform="translate(-4 3)"><circle class="fv-dust fv-anim" r="2" fill="#d8c8a0" opacity=".6"/></g><g transform="translate(4 3)"><circle class="fv-dust fv-anim" style="animation-delay:-.8s" r="1.6" fill="#d8c8a0" opacity=".6"/></g></g>`;
}

function fortArt(id) {
  const f = F[id], n = S.nodes[id], col = FAC[n.o][1], own = n.o === 'S', v = own ? 2 : (VIS[id] || 0);
  const men = own ? Math.ceil(tot(n) / 20) : v ? Math.ceil(n.g / 25) : 0;
  let s = fvTerrain(f, col) + fvOutsideBack(f, n) + fvWalls(n.lv.walls, true);
  s += `<ellipse cx="0" cy="${FV.cy - [0, 5, 7, 9][n.lv.walls] * .35}" rx="${FV.rx - 2.5}" ry="${FV.ry - 2}" fill="${f.t === 'c' ? '#8d7d58' : '#83774f'}" opacity=".9"/>`;
  s += fvKeep(f, col, n) + fvInterior(f, n) + fvWalls(n.lv.walls, false) + fvOutsideFront(f, n, col, v > 0, men);
  if (S.sieges[id]) {
    const sc = FAC[S.nodes[S.sieges[id]].o][1];
    s += [-14, 0, 14].map((x, i) => `<path d="M${x - 3.6} ${36 + (i % 2) * 2} l3.6 -6 l3.6 6z" fill="${sc}" stroke="#141c18" stroke-width=".6"/>`).join('')
      + `<g transform="translate(-8 18)"><circle class="fv-boom fv-anim" r="3" fill="#fff4d0"/></g><g transform="translate(10 17)"><circle class="fv-boom fv-anim" style="animation-delay:-.7s" r="2.4" fill="#fff4d0"/></g>`;
  }
  if (own && n.built === S.turn && n.lastB) s += fvScaffold(n.lastB);
  if ((own || v === 2) && n.mor < 35) s += `<g transform="translate(2 -14)"><circle class="fv-smoke fv-anim" r="2.6" fill="#3a3530"/><circle class="fv-smoke fv-anim" style="animation-delay:-1.1s" r="2.2" fill="#3a3530"/><circle class="fv-smoke fv-anim" style="animation-delay:-2.1s" r="2" fill="#3a3530"/></g>`;
  if (S.sel === id) s += '<ellipse cx="0" cy="13" rx="51" ry="23" fill="none" stroke="#f6d77a" stroke-width="2.4" stroke-dasharray="5 3"/>';
  return s;
}

function renderForts() {
  const L = document.getElementById('forts'); if (!L) return;
  if (!NEAR || !S) { L.innerHTML = ''; return; }
  L.innerHTML = Object.keys(F).map(id => {
    const n = S.nodes[id], fog = n.o !== 'S' && !(VIS[id] || 0);
    return `<g transform="translate(${F[id].x} ${F[id].y}) scale(.46)"${fog ? ' opacity=".55"' : ''}>${fortArt(id)}</g>`;
  }).join('');
}

/* switch between the plain markers and the close-ups as the zoom changes */
function updateNear() {
  const m = document.getElementById('map'); if (!m || !VB) return;
  const r = m.getBoundingClientRect(); if (!r.width) return;
  const ppu = Math.min(r.width / VB.w, r.height / VB.h), near = ppu >= NEAR_PPU;
  m.style.setProperty('--k', Math.max(.42, Math.min(1, 2.1 / ppu)).toFixed(3));
  m.classList.toggle('noanim', !!(S && S.cfg && S.cfg.anim === false));
  if (near !== NEAR) { NEAR = near; m.classList.toggle('near', near); renderForts(); }
}

/* zoom straight to a fort's close-up */
function lookAt(id) {
  const m = document.getElementById('map'), r = m.getBoundingClientRect(), f = F[id];
  const ppu = Math.min(r.width / VB.w, r.height / VB.h);
  zoomAt(ppu / 3.2, f.x, f.y); centreOn(id);
}
window.addEventListener('resize', () => { if (typeof S !== 'undefined' && S && VB) updateNear(); });

/* Battle scenes: a short animated clash drawn from the real armies and losses.
   playBattle(r) returns a promise; tap anywhere to skip. */
'use strict';
const BATTLE_MS = 3600;
function figCount(u, k) { const n = u[k] || 0; if (!n) return 0; const per = k === 'ele' || k === 'gun' ? 1 : 5; return clamp(Math.ceil(n / per), 1, k === 'ele' || k === 'gun' ? 4 : 12); }
/* one figure, drawn facing right; mirrored for the defending side */
function sprite(k, col) {
  const skin = '#e6c7a0', dark = '#20160e';
  if (k === 'inf') return `<circle cx="0" cy="-26" r="5" fill="${skin}"/><path d="M-5.4 -27.4 q5.4 -6.6 10.8 0 q-5.4 1.8 -10.8 0z" fill="#f3ead6" stroke="${dark}" stroke-width=".6"/><circle cx="-7" cy="-12" r="6" fill="#7a4a24" stroke="#d9b55e" stroke-width="1.4"/><circle cx="-7" cy="-12" r="1.6" fill="#d9b55e"/><path d="M0 -21 V-6 M0 -6 L-5 6 M0 -6 L5 6" stroke="${dark}" stroke-width="3" stroke-linecap="round"/><path d="M-6 -18 h12 v10 h-12z" fill="${col}"/><path class="sword" d="M4 -16 L16 -28" stroke="#d8dde2" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="-6" cy="-12" rx="4" ry="6" fill="#8a5a2a" stroke="${dark}"/>`;
  if (k === 'arc') return `<circle cx="0" cy="-26" r="5" fill="${skin}"/><path d="M-5.4 -27.4 q5.4 -6.6 10.8 0 q-5.4 1.8 -10.8 0z" fill="${col}" stroke="${dark}" stroke-width=".6"/><path d="M0 -21 V-6 M0 -6 L-5 6 M0 -6 L5 6" stroke="${dark}" stroke-width="3" stroke-linecap="round"/><path d="M-5 -18 h10 v10 h-10z" fill="${col}"/><path d="M8 -30 Q16 -18 8 -6" fill="none" stroke="#8a5a2a" stroke-width="2.2"/><path d="M8 -30 L8 -6" stroke="#cfc4b0" stroke-width=".8"/><path d="M0 -17 L8 -18" stroke="${dark}" stroke-width="2.4"/>`;
  if (k === 'cav') return `<path d="M-16 -8 Q-14 -18 0 -18 Q10 -18 14 -24 L19 -20 L15 -12 Q12 -8 10 -8 L10 6 M-12 -8 L-12 6 M6 -8 L6 6 M-6 -8 L-6 6" fill="#6b4a2e" stroke="#3a2614" stroke-width="2.5" stroke-linejoin="round"/><circle cx="-2" cy="-34" r="4.5" fill="${skin}"/><path d="M-6.8 -35.4 q4.8 -6 9.6 0 q-4.8 1.6 -9.6 0z" fill="#f3ead6" stroke="${dark}" stroke-width=".6"/><path d="M-2 -40 q3 -6 7 -7" stroke="${col}" stroke-width="1.6" fill="none"/><path d="M-6 -30 h8 v10 h-8z" fill="${col}"/><path class="sword" d="M2 -27 L20 -44" stroke="#d8dde2" stroke-width="2.2" stroke-linecap="round"/>`;
  if (k === 'ele') return `<path d="M-24 0 V-14 Q-26 -36 -2 -38 Q20 -38 24 -24 Q30 -16 30 -4 L26 -4 Q25 -14 20 -16 L20 0 L12 0 L12 -10 L-8 -10 L-8 0 L-16 0 L-16 -8 Q-20 -6 -20 0Z" fill="#7c7f86" stroke="#3c3e44" stroke-width="2"/><path d="M-12 -38 h20 v-10 h-20z" fill="${col}" stroke="${dark}"/><circle cx="18" cy="-26" r="2" fill="${dark}"/>`;
  if (k === 'gun') return `<circle cx="-6" cy="-4" r="7" fill="#5a3a20" stroke="${dark}" stroke-width="2"/><path d="M-12 -14 L22 -20 L22 -12 L-12 -6Z" fill="#3a3a3e" stroke="${dark}"/><circle class="smoke" cx="28" cy="-17" r="7" fill="#d8d2c4" opacity="0"/>`;
  return '';
}
function army(u, col, side, lossFrac) {
  const order = ['gun', 'arc', 'inf', 'ele', 'cav']; const out = [];
  let col0 = 0;
  for (const k of order) {
    const n = figCount(u, k); if (!n) continue;
    for (let i = 0; i < n; i++) {
      const row = i % 4, colI = Math.floor(i / 4);
      const back = k === 'gun' ? 0 : k === 'arc' ? 1 : k === 'inf' ? 2 : k === 'ele' ? 2.5 : 3;
      const x = 70 + (back * 46 + colI * 26) + row * 8, y = 230 + row * 24 + (k === 'ele' ? 6 : 0);
      out.push({ k, x, y, delay: (row * .08 + colI * .05).toFixed(2) });
    }
    col0++;
  }
  const dieN = Math.round(out.length * clamp(lossFrac, 0, 1));
  const dying = new Set(out.map((_, i) => i).sort(() => Math.random() - .5).slice(0, dieN));
  return out.map((f, i) => {
    const melee = f.k === 'inf' || f.k === 'cav' || f.k === 'ele';
    const cls = `fig ${side} ${melee ? 'melee' : 'ranged'} ${f.k}`;
    const tx = side === 'L' ? f.x : 800 - f.x;
    return `<g transform="translate(${tx} ${f.y})"><g class="${cls}" style="--d:${f.delay}s"><g class="body${dying.has(i) ? ' dies' : ''}" style="--d:${f.delay}s"><g ${side === 'R' ? 'transform="scale(-1 1)"' : ''}>${sprite(f.k, col)}</g></g></g></g>`;
  }).join('');
}
function arrows(side, n) {
  let h = ''; for (let i = 0; i < Math.min(n, 10); i++) { const x0 = side === 'L' ? 150 + i * 6 : 650 - i * 6, y0 = 210 + (i % 4) * 18; h += `<g class="arrow ${side}" style="--d:${(.3 + i * .09).toFixed(2)}s;--x0:${x0}px;--y0:${y0}px"><path d="M0 0 L16 0" stroke="#f1e9d8" stroke-width="2"/><path d="M16 0 l-5 -3 v6z" fill="#f1e9d8"/></g>`; }
  return h;
}
function playBattle(r) {
  return new Promise(resolve => {
    if (!r || (S.cfg && S.cfg.anim === false) || matchMedia('(prefers-reduced-motion: reduce)').matches) { resolve(); return; }
    const colA = FAC[r.fA === 'S' ? 'S' : r.fA] ? FAC[r.fA][1] : '#999', colD = FAC[r.fD] ? FAC[r.fD][1] : FAC.N[1];
    const nameA = r.fA === 'S' ? FAC.S[0] : FAC[r.fA][0], nameD = r.fD === 'S' ? FAC.S[0] : (FAC[r.fD] || FAC.N)[0];
    const attWins = r.defending ? !r.win : r.win, youWin = r.win;
    const ov = document.createElement('div'); ov.className = 'battle'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', r.title);
    ov.innerHTML = `<div class="bwrap"><div class="btitle"><b>${r.title}</b><span>${nameA} attack · ${nameD} defend · tap to skip</span></div>
    <svg viewBox="0 0 800 340" class="bsvg ${attWins ? 'awin' : 'dwin'}">
      <defs><linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9932f"/><stop offset=".55" stop-color="#e6bd62"/><stop offset="1" stop-color="#f1d898"/></linearGradient>
        <linearGradient id="bgrd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c8a4a"/><stop offset="1" stop-color="#55602f"/></linearGradient></defs>
      <rect width="800" height="340" fill="url(#bsky)"/>
      <path d="M0 120 C60 96 110 104 160 92 C230 76 280 98 330 90 C410 78 470 100 540 86 C610 72 680 94 800 84 V200 H0Z" fill="#b48a62" stroke="#4a3220" stroke-width="1.4"/>
      <path d="M0 120 C60 96 110 104 160 92 L150 140 L0 150Z M540 86 C610 72 680 94 800 84 V130 L600 126Z" fill="#d7b48a" opacity=".6"/>
      <path d="M0 168 C120 150 220 166 330 156 C450 146 560 164 800 150 V340 H0Z" fill="url(#bgrd)" stroke="#2f3a1c" stroke-width="1.2"/>
      ${[[40, 150], [96, 160], [700, 146], [752, 156], [300, 150], [520, 152]].map(([x, y]) => `<path d="M${x} ${y + 14} V${y + 4}" stroke="#4a3420" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="10" fill="#34502c" stroke="#17220f"/><circle cx="${x - 4}" cy="${y - 3}" r="2.2" fill="#76964c"/><circle cx="${x + 3}" cy="${y - 4}" r="2.2" fill="#76964c"/><circle cx="${x + 1}" cy="${y + 3}" r="2.2" fill="#76964c"/>`).join('')}
      <rect y="206" width="800" height="134" fill="#8a7a44" opacity=".35"/>
      <g transform="translate(150 196)"><path d="M0 0 V-62" stroke="#2e2012" stroke-width="3"/><path d="M1 -60 L44 -54 L30 -46 L44 -38 L1 -34Z" fill="${colA}" stroke="#1d140c" stroke-width="1.4"/></g>
      <g transform="translate(650 196)"><path d="M0 0 V-62" stroke="#2e2012" stroke-width="3"/><path d="M-1 -60 L-44 -54 L-30 -46 L-44 -38 L-1 -34Z" fill="${colD}" stroke="#1d140c" stroke-width="1.4"/></g>
      ${r.fort ? `<g transform="translate(${r.defending ? 0 : 620} 120)" opacity=".97"><path d="M0 100 V36 h108 V100Z" fill="#b06a48" stroke="#4a2414" stroke-width="2"/>${[0, 18, 36, 54, 72, 90].map(x => `<path d="M${x + 3} 36 a6 7 0 0 1 12 0z" fill="#d68a62" stroke="#4a2414" stroke-width="1.2"/>`).join('')}<path d="M-8 100 L-5 22 H17 L20 100Z M88 100 L91 22 H113 L116 100Z" fill="#c27a55" stroke="#4a2414" stroke-width="2"/><path d="M-6 22 q11 -18 22 0z M90 22 q11 -18 22 0z" fill="#f2e6c8" stroke="#4a2414" stroke-width="1.5"/><path d="M34 36 C32 18 44 10 54 2 C64 10 76 18 74 36Z" fill="#f2e6c8" stroke="#4a2414" stroke-width="1.6"/><path d="M41 100 V74 Q41 58 54 52 Q67 58 67 74 V100Z" fill="#2a1a10"/><path d="M50 100 v-30 q14 -16 28 0 v30z" fill="none"/><rect x="62" y="-30" width="3" height="40" fill="#2a1a10"/><path d="M65 -28 L95 -22 L65 -14Z" fill="${r.defending ? colD : colD}"/></g>` : ''}
      <g class="side L">${army(r.att, colA, 'L', r.lossA)}</g>
      <g class="side R">${army(r.def, colD, 'R', r.lossD)}</g>
      ${(r.att.arc || 0) ? arrows('L', figCount(r.att, 'arc') * 2) : ''}${(r.def.arc || 0) ? arrows('R', figCount(r.def, 'arc') * 2) : ''}
      <g class="dust"><circle cx="400" cy="250" r="40" fill="#d8c9a8"/><circle cx="370" cy="270" r="28" fill="#d8c9a8"/><circle cx="430" cy="268" r="30" fill="#d8c9a8"/></g>
    </svg>
    <div class="bres ${youWin ? 'good' : 'bad'}">${youWin ? (r.defending ? 'The fort holds!' : 'Victory!') : (r.defending ? 'The fort has fallen' : 'Repulsed')}</div></div>`;
    document.body.appendChild(ov); if (typeof SND !== 'undefined') SND.battle(r);
    let done = false; const fin = () => { if (done) return; done = true; ov.classList.add('out'); setTimeout(() => { ov.remove(); resolve(); }, 250); };
    ov.addEventListener('click', fin); setTimeout(fin, BATTLE_MS + 1200);
  });
}
async function playQueuedBattles() { const q = (S.battleQ || []).splice(0); for (const r of q.slice(-3)) await playBattle(r); }

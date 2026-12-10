/* The story intro before a new campaign: four painted panels with narration, in the style of the map.
     1. the age: the year, the map and the state of the world then
     2. the powers: every rival's banner rising
     3. your realm: your banner raised over your seat, with your side's own words
     4. your goal: the key forts glowing on the painted map
   Tap or press a key to go on; Skip ends it. Off switch: Menu → Story intro. Not shown online or when continuing a save. */
'use strict';
const ERA = {
  marathas: 'The Deccan, 1650. The Mughal Empire presses down from the north. The sultans of Bijapur rule the plateau, the Siddis hold the sea fort of Janjira, and European traders watch the coast. In the Sahyadri hills, a young Shivaji has begun to take forts that no one guards.',
  mewar: 'Rajputana, 1572. Akbar’s armies have stormed Chittor, and most Rajput houses now serve the emperor. In the Aravalli hills, Maharana Pratap takes the throne of Mewar with little more than hill forts, loyal clans and the Bhil archers of the forest.',
  cholas: 'South India, 1012. Rajaraja Chola has made Thanjavur the greatest power in the south, and his son Rajendra is named co-ruler. The Chalukyas hold the northern plateau, the Pandyas wait in Madurai, and across the Bay of Bengal Srivijaya commands the sea roads to China.',
  india1707: 'India, 1707. Emperor Aurangzeb is dead after almost fifty years on the throne. His sons fight over the crown while Marathas, Rajputs and Sikhs rise against Delhi, and the European companies arm their trading posts.',
  asia1526: 'Asia, 1526. Gunpowder is remaking the world. The Ottomans hold lands on three continents, the Safavids rule Persia, the Ming sit behind their walls, and Portuguese ships sail the Indian Ocean. In Kabul, Babur, a descendant of Timur, looks across the passes at the riches of Hindustan.',
  world1750: 'The world, 1750. Sailing ships tie the continents together and the great powers race to claim them. Britain and France face each other in Europe, North America and India; Spain and Portugal guard their old empires; Russia reaches across Siberia; the Qing rule China; and in India the Marathas have become the strongest power.'
};
const introOn = () => { try { return localStorage.getItem('shasan-intro') !== '0'; } catch (e) { return true; } };
const setIntro = on => { try { localStorage.setItem('shasan-intro', on ? '1' : '0'); } catch (e) { } };

function introScene(kind, col) {
  const f = v => v.toFixed(1), INK = '#33261b';
  const sky = `<defs><linearGradient id="isky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3b1e"/><stop offset=".45" stop-color="#d48a3a"/><stop offset="1" stop-color="#f3d590"/></linearGradient>
    <radialGradient id="isun"><stop offset="0" stop-color="#fff3c8"/><stop offset=".35" stop-color="#ffd77a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd77a" stop-opacity="0"/></radialGradient></defs>
    <rect width="800" height="450" fill="url(#isky)"/><circle cx="560" cy="170" r="150" fill="url(#isun)"/><circle cx="560" cy="170" r="34" fill="#fff0c0"/>`;
  const ridge = (y, amp, fill, lit, seed) => {
    const pts = []; for (let x = -40; x <= 840; x += 55) pts.push([x, y - Math.abs(Math.sin(x * .011 + seed)) * amp - Math.abs(Math.sin(x * .037 + seed * 2)) * amp * .4]);
    let d = `M-40 450 L${pts[0][0]} ${f(pts[0][1])}`; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += ` Q${f(x0)} ${f(y0)} ${f((x0 + x1) / 2)} ${f((y0 + y1) / 2)}`; }
    let hl = ''; for (let i = 1; i < pts.length - 1; i++) { const [x, yy] = pts[i]; if (pts[i - 1][1] > yy && pts[i + 1][1] > yy) hl += `<path d="M${f(x - 4)} ${f(yy + 6)} Q${f(x - 30)} ${f(yy + amp * .5)} ${f(x - 42)} ${f(yy + amp * .95)} L${f(x - 6)} ${f(yy + amp * .95)} Z" fill="${lit}" opacity=".28"/>`; }
    return `<path d="${d} L840 450Z" fill="${fill}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>${hl}`;
  };
  const hills = ridge(250, 60, '#a99bb6', '#cfc4da', 1) + ridge(292, 70, '#c39484', '#e6c3b2', 2.4) + ridge(334, 50, '#b98a62', '#e0b98e', 4.1);
  const fort = (x, y, s, flag) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-70 60 C-60 20 -40 4 -24 0 H24 C40 4 60 20 70 60Z" fill="#a8845c" stroke="${INK}" stroke-width="1.6"/>`
    + `<path d="M-40 6 V-26 H40 V6Z" fill="#c27a55" stroke="#4a2414" stroke-width="1.6"/>${[-36, -24, -12, 0, 12, 24].map(k => `<path d="M${k} -26 a6 7 0 0 1 12 0z" fill="#e3a67c" stroke="#4a2414" stroke-width="1"/>`).join('')}`
    + `<path d="M-50 8 L-47 -40 H-29 L-26 8Z M26 8 L29 -40 H47 L50 8Z" fill="#c27a55" stroke="#4a2414" stroke-width="1.6"/><path d="M-48 -40 q10 -16 20 0z M28 -40 q10 -16 20 0z" fill="#f2e6c8" stroke="#4a2414" stroke-width="1.2"/>`
    + `<path d="M-14 -26 C-16 -42 -6 -50 0 -58 C6 -50 16 -42 14 -26Z" fill="#f2e6c8" stroke="#4a2414" stroke-width="1.4"/><path d="M-8 6 V-8 Q0 -18 8 -8 V6Z" fill="#2a1a10"/>`
    + (flag ? `<path d="M0 -58 V-110" stroke="#2e2012" stroke-width="2.4"/><g class="iflag"><path d="M1 -108 L48 -100 L34 -91 L48 -82 L1 -76Z" fill="${flag}" stroke="#1d140c" stroke-width="1.4"/></g>` : '') + '</g>';
  const birds = [[150, 120], [185, 100], [210, 130], [640, 90], [670, 110]].map(([x, y], i) => `<path class="ibird" style="animation-delay:${-i * .7}s" d="M${x - 8} ${y} q4 -5 8 0 q4 -5 8 0" fill="none" stroke="${INK}" stroke-width="1.6"/>`).join('');
  const trees = [[90, 360], [130, 372], [700, 356], [740, 368], [330, 380]].map(([x, y]) => `<path d="M${x} ${y + 16} V${y + 4}" stroke="#4a3420" stroke-width="3"/><circle cx="${x}" cy="${y}" r="13" fill="#34502c" stroke="#17220f"/><circle cx="${x - 5}" cy="${y - 4}" r="3" fill="#76964c"/><circle cx="${x + 4}" cy="${y - 5}" r="3" fill="#76964c"/><circle cx="${x + 1}" cy="${y + 4}" r="3" fill="#76964c"/>`).join('');
  const ground = `<path d="M0 380 C200 360 400 376 800 362 V450 H0Z" fill="#6f7d42" stroke="${INK}" stroke-width="1.2"/>`;
  if (kind === 'land') return sky + birds + hills + ground + trees;
  if (kind === 'era') return sky + birds + hills + ground + fort(400, 300, .9, null) + trees;
  if (kind === 'you') return sky + `<g class="irays">${Array.from({ length: 12 }, (_, i) => `<path d="M400 190 L${f(400 + Math.cos(i * Math.PI / 6) * 600)} ${f(190 + Math.sin(i * Math.PI / 6) * 600)} L${f(400 + Math.cos(i * Math.PI / 6 + .12) * 600)} ${f(190 + Math.sin(i * Math.PI / 6 + .12) * 600)}Z" fill="#fff6d0" opacity=".12"/>`).join('')}</g>` + hills + ground + fort(400, 318, 1.25, col) + trees;
  return sky + hills + ground;
}
/* every rival's banner, laid out to fit the screen: one row on wide screens, two on tall narrow ones */
function introBanners(pw) {
  const n = pw.length, tall = innerHeight > innerWidth * 1.15, rows = tall && n > 3 ? 2 : 1, per = Math.ceil(n / rows);
  const W = tall ? 420 : 800, H = tall ? 520 : 300, gap = Math.min(tall ? 130 : 150, (W - 40) / per), cloth = gap * .58, fs = Math.max(11, Math.min(18, gap * .16));
  const items = pw.map(([k, v], i) => { const r = Math.floor(i / per), c = i % per, inRow = Math.min(per, n - r * per);
    const x = W / 2 + (c - (inRow - 1) / 2) * gap - cloth * .3, y = (rows === 2 ? [H * .46, H * .94] : [H * .95])[r];
    return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><g class="ibanner" style="animation-delay:${(.2 + i * .16).toFixed(2)}s"><path d="M0 0 V${-H * .4}" stroke="#2e2012" stroke-width="3"/><circle cy="${-H * .4 - 2}" r="4" fill="#e3c06a" stroke="#2e2012"/>`
      + `<path d="M1 ${-H * .4 + 4} L${cloth.toFixed(0)} ${(-H * .4 + 4 + cloth * .17).toFixed(0)} L${(cloth * .7).toFixed(0)} ${(-H * .4 + 4 + cloth * .4).toFixed(0)} L${cloth.toFixed(0)} ${(-H * .4 + 4 + cloth * .63).toFixed(0)} L1 ${(-H * .4 + 4 + cloth * .78).toFixed(0)}Z" fill="${v[1]}" stroke="#1d140c" stroke-width="1.4"/>`
      + `<text x="4" y="${(-H * .4 + 4 + cloth * .78 + fs * 1.15).toFixed(0)}" font-family="Rozha One, Georgia, serif" font-size="${fs.toFixed(0)}" fill="#fff2cf" stroke="#2a1a10" stroke-width="3" paint-order="stroke">${v[0]}</text></g></g>`; }).join('');
  return `<svg class="ibans" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${items}</svg>`;
}
function introGoal() {
  const R = TR.get(SC), [x, y, w, h] = SC.view, keys = (SC.goal && SC.goal.keys) || [];
  const own = mine();
  return `<svg class="igoal" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="xMidYMid meet">${R ? `<image href="${R.img}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/><image href="${R.glyphImg}" x="${x}" y="${y}" width="${w}" height="${h}"/>` : ''}`
    + own.map(k => `<circle cx="${F[k].x}" cy="${F[k].y}" r="${w / 90}" fill="${FAC.S[1]}" stroke="#2a1d10" stroke-width="${w / 500}"/>`).join('')
    + keys.map(k => `<g class="ikey"><circle cx="${F[k].x}" cy="${F[k].y}" r="${w / 45}" fill="none" stroke="#ffe08a" stroke-width="${w / 260}"/><circle cx="${F[k].x}" cy="${F[k].y}" r="${w / 75}" fill="#ffe08a" stroke="#2a1d10" stroke-width="${w / 500}"/></g><text x="${F[k].x}" y="${F[k].y - w / 32}" text-anchor="middle" font-family="Rozha One, Georgia, serif" font-size="${w / 30}" fill="#fff2cf" stroke="#2a1a10" stroke-width="${w / 220}" paint-order="stroke">${F[k].n}</text>`).join('') + '</svg>';
}
function goalText() {
  const c = S.cfg;
  if (c.world === 'open') return `An open world: every power starts equal. Grow as far as you can${SC.goal ? `; holding ${SC.goal.forts} forts including ${SC.goal.keys.map(k => F[k].n).join(' and ')} crowns you, and the game goes on` : ''}.`;
  if (c.mode === 'conquest') return `Hold ${SC.goal.forts} forts, including ${SC.goal.keys.map(k => F[k].n).join(' and ')}. Keep the great powers from turning on you before you are ready.`;
  if (c.mode === 'limited') return `Earn the highest score you can in ${c.limit} seasons.`;
  if (c.mode === 'score') return `Reach a score of ${c.target}.`;
  return 'Grow your realm for as long as it stands.';
}
const words = t => t.split(' ').map((w, i) => `<span style="animation-delay:${(.35 + i * .045).toFixed(2)}s">${w}</span>`).join(' ');

function playIntro() {
  return new Promise(resolve => {
    if (!introOn() || S.mp || (typeof TUT !== 'undefined' && TUT)) { resolve(); return; }
    const pw = Object.keys(FAC).filter(f => f !== 'S' && f !== 'N' && !S.dead[f] && !MPH.has(f)).map(f => [f, FAC[f]]);
    const panels = [
      { kind: 'era', kick: `${SC.era || ''}`, h: SC.title, t: ERA[S.sc] || SC.blurb },
      { kind: 'rivals', kick: 'The powers', h: pw.length > 1 ? 'Rivals on every side' : 'Your rival', t: pw.map(([, v]) => v[0]).join(', ') + '. Each will grow, fight its neighbours and judge you by your strength.' },
      { kind: 'you', kick: FULL.S || FAC.S[0], h: `You are ${FAC.S[0]}`, t: SC.intro || '' },
      { kind: 'goal', kick: 'Your goal', h: S.cfg.world === 'open' ? 'Open world' : (MODES[S.cfg.mode] || {}).n || 'Your goal', t: goalText() }
    ];
    const ov = document.createElement('div'); ov.className = 'intro'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Story intro');
    document.body.appendChild(ov);
    if (typeof SND !== 'undefined') { SND.setMood('menu', true); SND.play('gong'); }
    let i = -1, timer = null, done = false;
    const end = () => { if (done) return; done = true; clearTimeout(timer); removeEventListener('keydown', key); ov.classList.add('out'); setTimeout(() => { ov.remove(); resolve(); }, 450); };
    const show = () => {
      i++; if (i >= panels.length) { end(); return; }
      const p = panels[i], last = i === panels.length - 1;
      const art = p.kind === 'goal' ? introGoal() : `<svg class="iscene" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice">${introScene(p.kind === 'rivals' ? 'land' : p.kind, FAC.S[1])}</svg>${p.kind === 'rivals' ? introBanners(pw.slice(0, 10)) : ''}`;
      ov.innerHTML = `<div class="iart">${art}</div><div class="iframe"></div>
        <div class="itext"><p class="ikick">${p.kick}</p><h2>${p.h}</h2><p class="inarr">${words(p.t)}</p>
        <div class="ibtns"><span class="idots">${panels.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span><button class="btn pri" data-in="next">${last ? 'Begin' : 'Next'}</button></div></div>
        <button class="btn sm iskip" data-in="skip">Skip</button>`;
      if (typeof SND !== 'undefined' && p.kind === 'you') SND.play('recruit', .6);
      ov.querySelector('[data-in=next]').onclick = e => { e.stopPropagation(); show(); };
      ov.querySelector('[data-in=skip]').onclick = e => { e.stopPropagation(); end(); };
      clearTimeout(timer); timer = setTimeout(show, Math.max(7000, p.t.split(' ').length * 330 + 2500));
    };
    const key = e => { if (e.key === 'Escape') end(); else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') show(); };
    addEventListener('keydown', key); ov.addEventListener('click', show);
    show();
  });
}

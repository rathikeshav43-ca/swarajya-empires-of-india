/* Shaded relief for the map: a height map is built from each scenario's ridges (mountain ranges)
   and rivers (valleys) plus noise, lit from the north-west, coloured by height and drawn once into
   an image. Peaks along the ranges and forests around timber regions are added as SVG on top. */
'use strict';
const TR = (() => {
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sm = t => t * t * (3 - 2 * t);
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = sm(xf), v = sm(yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y) => { let s = 0, a = .5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; };
  const ridged = (x, y) => { let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(vnoise(x * f, y * f) * 2 - 1)); f *= 2.1; a *= .5; } return s; };
  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rnd = s => { let x = 0; for (const ch of s) x = (x * 31 + ch.charCodeAt(0)) | 0; return () => { x = (x * 1103515245 + 12345) | 0; return ((x >>> 8) & 0xffff) / 65536; }; };

  function samplePaths(ds, step) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden'); document.body.appendChild(svg);
    const out = ds.map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p); const L = p.getTotalLength(), pts = []; for (let s = 0; s <= L; s += step) { const q = p.getPointAtLength(s); pts.push([q.x, q.y]); } return pts; });
    svg.remove(); return out;
  }

  function build(SC) {
    const [vx, vy, vw, vh] = SC.view, g = Math.min(.42, Math.sqrt(420000 / (SC.view[2] * SC.view[3]))), W = Math.ceil(vw * g), H = Math.ceil(vh * g);
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${SC.bg}</svg>`, 'image/svg+xml');
    const els = [...doc.documentElement.children];
    const shape = el => { const t = el.tagName, a = k => +(el.getAttribute(k) || 0), p = new Path2D(); if (t === 'path') p.addPath(new Path2D(el.getAttribute('d'))); else if (t === 'rect') p.rect(a('x'), a('y'), a('width') || vw, a('height') || vh); else if (t === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2); else return null; return p; };
    // land mask
    const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mx = mc.getContext('2d');
    mx.setTransform(g, 0, 0, g, -vx * g, -vy * g); mx.fillStyle = '#fff'; mx.fillRect(vx, vy, vw, vh);
    const tints = [], base = [], overlay = [];
    for (const el of els) {
      const cls = el.getAttribute('class') || '', fill = el.getAttribute('fill');
      if (cls === 'sea' || cls === 'land') { const p = shape(el); if (p) { mx.fillStyle = cls === 'sea' ? '#000' : '#fff'; mx.fill(p); } base.push(el.outerHTML); }
      else if (fill && !cls) tints.push(el);
      else if (cls !== 'ridge') overlay.push(el.outerHTML);
    }
    const md = mx.getImageData(0, 0, W, H).data, land = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) land[i] = md[i * 4] > 127 ? 1 : 0;
    // inland factor: blurred mask
    const blur = (src, r) => { const a = new Float32Array(W * H), b = new Float32Array(W * H); for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += src[y * W + Math.min(W - 1, Math.max(0, x))]; for (let x = 0; x < W; x++) { a[y * W + x] = s / (2 * r + 1); s += src[y * W + Math.min(W - 1, x + r + 1)] - src[y * W + Math.max(0, x - r)]; } } for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += a[Math.min(H - 1, Math.max(0, y)) * W + x]; for (let y = 0; y < H; y++) { b[y * W + x] = s / (2 * r + 1); s += a[Math.min(H - 1, y + r + 1) * W + x] - a[Math.max(0, y - r) * W + x]; } } return b; };
    const inl = blur(blur(land, 10), 10);
    const ridgeD = els.filter(e => e.getAttribute('class') === 'ridge').map(e => e.getAttribute('d'));
    const riverD = els.filter(e => e.getAttribute('class') === 'river').map(e => e.getAttribute('d'));
    const ridges = samplePaths(ridgeD, 8).flat(), rivers = samplePaths(riverD, 8).flat();
    const bb = (pts, m) => pts.length ? [Math.min(...pts.map(p => p[0])) - m, Math.min(...pts.map(p => p[1])) - m, Math.max(...pts.map(p => p[0])) + m, Math.max(...pts.map(p => p[1])) + m] : [1, 1, 0, 0];
    const rb = bb(ridges, 90), vb = bb(rivers, 40), inB = (b, x, y) => x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3];
    // spatial buckets so each pixel only checks nearby ridge and river points
    const bucket = (pts, cs) => { const m = new Map(); for (const p of pts) { const k = Math.floor(p[0] / cs) + ',' + Math.floor(p[1] / cs); if (!m.has(k)) m.set(k, []); m.get(k).push(p); } return { m, cs }; };
    const RB = bucket(ridges, 90), VB2 = bucket(rivers, 40);
    const near = (B, x, y, lim) => { let m = lim * lim; const cx = Math.floor(x / B.cs), cy = Math.floor(y / B.cs); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = B.m.get((cx + i) + ',' + (cy + j)); if (!a) continue; for (const [px, py] of a) { const dx = px - x, dy = py - y, d = dx * dx + dy * dy; if (d < m) m = d; } } return Math.sqrt(m); };
    const hgt = new Float32Array(W * H), wet = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; if (!land[k] && inl[k] < .02) continue;
      const x = vx + i / g, y = vy + j / g;
      let h = .22 + fbm(x / 70, y / 70) * .32;
      const dr = inB(rb, x, y) ? near(RB, x, y, 90) : 99; if (dr < 90) { const t = Math.exp(-((dr / 30) ** 2)); h += t * (.55 + ridged(x / 22, y / 22) * .55); }
      const dv = inB(vb, x, y) ? near(VB2, x, y, 40) : 99; if (dv < 40) { const t = Math.exp(-((dv / 15) ** 2)); h -= t * .22; wet[k] = t; }
      h *= .35 + .65 * Math.min(1, inl[k] * 1.4);
      hgt[k] = h;
    }
    // shade and colour
    const cc = document.createElement('canvas'); cc.width = W; cc.height = H; const cx = cc.getContext('2d'), img = cx.createImageData(W, H), o = img.data;
    const L = [-.55, -.65, .52], ln = Math.hypot(...L); L[0] /= ln; L[1] /= ln; L[2] /= ln;
    const mid = hex(SC.land), lowC = mix(mid, [70, 110, 62], .45), hiC = mix(mid, [138, 118, 82], .7), topC = [150, 136, 108], wetC = mix(mid, [60, 120, 70], .6);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; if (!land[k]) { o[k * 4 + 3] = 0; continue; }
      const h = hgt[k], dx = (hgt[j * W + Math.min(W - 1, i + 1)] - hgt[j * W + Math.max(0, i - 1)]) * 5, dy = (hgt[Math.min(H - 1, j + 1) * W + i] - hgt[Math.max(0, j - 1) * W + i]) * 5;
      const nl = Math.hypot(dx, dy, 1), sh = Math.max(.45, Math.min(1.22, ((-dx * L[0] - dy * L[1] + L[2]) / nl) / L[2]));
      let c = h < .35 ? mix(lowC, mid, h / .35) : h < .7 ? mix(mid, hiC, (h - .35) / .35) : mix(hiC, topC, Math.min(1, (h - .7) / .45));
      if (wet[k]) c = mix(c, wetC, wet[k] * .6);
      o[k * 4] = Math.min(255, c[0] * sh); o[k * 4 + 1] = Math.min(255, c[1] * sh); o[k * 4 + 2] = Math.min(255, c[2] * sh); o[k * 4 + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    // desert and lake tints from the scenario art
    cx.setTransform(g, 0, 0, g, -vx * g, -vy * g); cx.globalCompositeOperation = 'source-atop';
    for (const el of tints) { const p = shape(el); if (!p) continue; cx.globalAlpha = +(el.getAttribute('opacity') || 1); cx.fillStyle = el.getAttribute('fill'); cx.fill(p); }
    // peaks along the ranges
    const R = rnd(SC.title || 'map'), nodes = Object.values(SC.nodes), clear = (x, y, r) => nodes.every(n => Math.hypot(n.x - x, n.y - y) > r);
    const isLand = (x, y) => { const i = Math.round((x - vx) * g), j = Math.round((y - vy) * g); return i >= 0 && j >= 0 && i < W && j < H && land[j * W + i] === 1; };
    const peaks = [];
    for (const pts of samplePaths(ridgeD, 17)) for (const [x0, y0] of pts) for (let r = 0; r < 2; r++) {
      const x = x0 + (R() - .5) * 26, y = y0 + (R() - .5) * 12; if (!clear(x, y, 26) || !isLand(x, y)) continue;
      peaks.push([x, y, 7 + R() * 9]);
    }
    const trees = [];
    for (const [id, n] of Object.entries(SC.nodes)) {
      const w = ((SC.res || {})[id] || {}).wood || 0; if (w < 2) continue;
      for (let t = 0; t < 4 + w * 2; t++) { const a = R() * Math.PI * 2, d = 20 + R() * 22, x = n.x + Math.cos(a) * d, y = n.y + Math.sin(a) * d * .8; if (clear(x, y, 17) && isLand(x, y)) trees.push([x, y, 3 + R() * 2]); }
    }
    for (const [x0, y0] of samplePaths(ridgeD, 23).flat()) { const s = R() < .5 ? -1 : 1, x = x0 + s * (16 + R() * 14), y = y0 + (R() - .5) * 10; if (clear(x, y, 20) && isLand(x, y) && R() < .7) trees.push([x, y, 2.6 + R() * 1.8]); }
    const items = peaks.map(p => [p[1], 'p', p]).concat(trees.map(t => [t[1], 't', t])).sort((a, b) => a[0] - b[0]);
    const glyph = items.map(([, k, [x, y, s]]) => {
      if (k === 't') return `<ellipse cx="${(x + s * .5).toFixed(1)}" cy="${(y + s * .7).toFixed(1)}" rx="${(s * 1.2).toFixed(1)}" ry="${(s * .45).toFixed(1)}" fill="#0c140e" opacity=".35"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(1)}" fill="#2f5a2c"/><circle cx="${(x - s * .3).toFixed(1)}" cy="${(y - s * .35).toFixed(1)}" r="${(s * .55).toFixed(1)}" fill="#4f7d3f"/>`;
      const hs = s * 1.15, f = v => v.toFixed(1);
      let g2 = `<path d="M${f(x)} ${f(y - hs)} L${f(x + s * 1.1)} ${f(y)} L${f(x + s * 1.9)} ${f(y + s * .25)} L${f(x - s * .2)} ${f(y + s * .25)}Z" fill="#0c120e" opacity=".28"/>`;
      g2 += `<path d="M${f(x - s)} ${f(y)} L${f(x)} ${f(y - hs)} L${f(x + s)} ${f(y)}Z" fill="#5b5038"/><path d="M${f(x - s)} ${f(y)} L${f(x)} ${f(y - hs)} L${f(x + s * .12)} ${f(y)}Z" fill="#9c8a62"/>`;
      if (s > 12) g2 += `<path d="M${f(x - s * .32)} ${f(y - hs * .68)} L${f(x)} ${f(y - hs)} L${f(x + s * .32)} ${f(y - hs * .68)} L${f(x + s * .1)} ${f(y - hs * .6)} L${f(x - s * .08)} ${f(y - hs * .7)}Z" fill="#e8e2d2"/>`;
      return g2;
    }).join('');
    return { base: base.join(''), img: cc.toDataURL('image/png'), overlay: overlay.join(''), glyph };
  }
  const cache = new Map(); // keyed by the map art, so every perspective of a map shares one relief
  return { get(SC) { if (!cache.has(SC.bg)) { try { cache.set(SC.bg, build(SC)); } catch (e) { console.warn('relief failed', e); cache.set(SC.bg, null); } } return cache.get(SC.bg); } };
})();

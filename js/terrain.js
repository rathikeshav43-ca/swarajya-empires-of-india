/* Painted relief for the map, in the manner of a Mughal or Rajput miniature: a height map is built from each scenario's ridges (mountain ranges)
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
    const [vx, vy, vw, vh] = SC.view, g = Math.min(.5, Math.sqrt(560000 / (SC.view[2] * SC.view[3]))), W = Math.ceil(vw * g), H = Math.ceil(vh * g);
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
    // paint: a miniature painting's palette (sage fields, ochre uplands, rose and lavender rock; lapis sea with pale shallows),
    // lit softly from the north-west, with watercolour washes, ink stippling on slopes and a paper grain
    const cc = document.createElement('canvas'); cc.width = W; cc.height = H; const cx = cc.getContext('2d'), img = cx.createImageData(W, H), o = img.data;
    const L = [-.55, -.65, .52], ln = Math.hypot(...L); L[0] /= ln; L[1] /= ln; L[2] /= ln;
    const b0 = hex(SC.land), tint = c => mix(c, b0, .15);
    const lowC = tint([124, 140, 86]), mid = tint([164, 156, 102]), hiC = tint([182, 142, 94]), topC = [190, 166, 156], wetC = tint([92, 136, 86]), shore = [214, 196, 148];
    const deep = [26, 56, 90], shal = [92, 146, 152];
    const put = (k, c) => { o[k * 4] = c[0] < 0 ? 0 : c[0] > 255 ? 255 : c[0]; o[k * 4 + 1] = c[1] < 0 ? 0 : c[1] > 255 ? 255 : c[1]; o[k * 4 + 2] = c[2] < 0 ? 0 : c[2] > 255 ? 255 : c[2]; o[k * 4 + 3] = 255; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = vx + i / g, y = vy + j / g, grain = (hash(i * 7 + 3, j * 13 + 5) - .5) * 9;
      if (!land[k]) {
        const t = Math.min(1, inl[k] * 2.4), wash = vnoise(x / 90, y / 90) - .5;
        const c = mix(deep, shal, t * t).map(v => v * (1 + wash * .14) + grain * .6); put(k, c); continue;
      }
      const h = hgt[k], dx = (hgt[j * W + Math.min(W - 1, i + 1)] - hgt[j * W + Math.max(0, i - 1)]) * 5, dy = (hgt[Math.min(H - 1, j + 1) * W + i] - hgt[Math.max(0, j - 1) * W + i]) * 5;
      const nl = Math.hypot(dx, dy, 1), sh = Math.max(.72, Math.min(1.16, .25 + .75 * ((-dx * L[0] - dy * L[1] + L[2]) / nl) / L[2]));
      let c = h < .35 ? mix(lowC, mid, h / .35) : h < .7 ? mix(mid, hiC, (h - .35) / .35) : mix(hiC, topC, Math.min(1, (h - .7) / .45));
      if (wet[k]) c = mix(c, wetC, wet[k] * .65);
      if (inl[k] < .62) c = mix(c, shore, Math.min(.55, (.62 - inl[k]) * 1.3));
      const wash = vnoise(x / 48 + 7, y / 48 + 3) - .5 + (vnoise(x / 16, y / 16) - .5) * .4;
      c = c.map(v => v * sh * (1 + wash * .12) + grain);
      if (hash(i, j) < Math.min(.5, Math.hypot(dx, dy) * .45)) c = c.map(v => v * .8); // ink stipple on slopes
      put(k, c);
    }
    cx.putImageData(img, 0, 0);
    // desert and lake tints from the scenario art
    cx.setTransform(g, 0, 0, g, -vx * g, -vy * g); cx.globalCompositeOperation = 'source-atop';
    for (const el of tints) { const p = shape(el); if (!p) continue; cx.globalAlpha = +(el.getAttribute('opacity') || 1) * .8; cx.fillStyle = el.getAttribute('fill'); cx.fill(p); }
    // peaks along the ranges
    const R = rnd(SC.title || 'map'), nodes = Object.values(SC.nodes), clear = (x, y, r) => nodes.every(n => Math.hypot(n.x - x, n.y - y) > r);
    const isLand = (x, y) => { const i = Math.round((x - vx) * g), j = Math.round((y - vy) * g); return i >= 0 && j >= 0 && i < W && j < H && land[j * W + i] === 1; };
    const peaks = [];
    for (const pts of samplePaths(ridgeD, 15)) for (const [x0, y0] of pts) for (let r = 0; r < 1 + (R() < .35 ? 1 : 0); r++) {
      const x = x0 + (R() - .5) * 26, y = y0 + (R() - .5) * 12; if (!clear(x, y, 26) || !isLand(x, y)) continue;
      peaks.push([x, y, 9 + R() * 9]);
    }
    const trees = [];
    for (const [id, n] of Object.entries(SC.nodes)) {
      const w = ((SC.res || {})[id] || {}).wood || 0; if (w < 2) continue;
      for (let t = 0; t < 4 + w * 2; t++) { const a = R() * Math.PI * 2, d = 20 + R() * 22, x = n.x + Math.cos(a) * d, y = n.y + Math.sin(a) * d * .8; if (clear(x, y, 17) && isLand(x, y)) trees.push([x, y, 3 + R() * 2]); }
    }
    for (const [x0, y0] of samplePaths(ridgeD, 23).flat()) { const s = R() < .5 ? -1 : 1, x = x0 + s * (16 + R() * 14), y = y0 + (R() - .5) * 10; if (clear(x, y, 20) && isLand(x, y) && R() < .7) trees.push([x, y, 2.6 + R() * 1.8]); }
    // waves on open water, kept clear of the coast
    const waves = [];
    for (let y = vy + 14; y < vy + vh; y += 30) for (let x = vx + 10 + ((y / 30) % 2) * 15; x < vx + vw; x += 34) {
      const wx = x + (R() - .5) * 14, wy = y + (R() - .5) * 8;
      if (!isLand(wx, wy) && !isLand(wx + 14, wy) && !isLand(wx - 14, wy) && !isLand(wx, wy + 12) && !isLand(wx, wy - 12) && waves.length < 700) waves.push([wx, wy, .8 + R() * .5]);
    }
    const f = v => v.toFixed(1), INK = '#33261b';
    // craggy tiered rock in warm earth colours: [body, lit face, shadow face]; ochre and rose most often, slate and lilac less
    const ROCK = [['#b98a62', '#e0b98e', '#7d5a3e'], ['#c39484', '#e6c3b2', '#8d6152'], ['#b98a62', '#e0b98e', '#7d5a3e'], ['#c39484', '#e6c3b2', '#8d6152'], ['#a19e8a', '#cdcab4', '#6f6c5a'], ['#9b90aa', '#c6bcd2', '#6a607e']];
    const crag = (c, b, w, h, col) => {
      const n = 5, top = []; for (let t = 0; t <= n; t++) { const u = t / n; top.push([c - w + 2 * w * u, b - h * (Math.sin(Math.PI * u) * (.72 + R() * .28)) - (t && t < n ? R() * h * .08 : 0)]); }
      let d = `M${f(c - w)} ${f(b)}`; for (let t = 0; t <= n; t++) { const [px, py] = top[t]; d += t ? `L${f(px)} ${f(py)}` : `L${f(px)} ${f(py)}`; } d += `L${f(c + w)} ${f(b)}Z`;
      const mid = top[Math.floor(n / 2)], cut = top[Math.floor(n / 2) + 1];
      const lit = `M${f(c - w)} ${f(b)}L${f(top[0][0])} ${f(top[0][1])}L${f(top[1][0])} ${f(top[1][1])}L${f(top[2][0])} ${f(top[2][1])}L${f(mid[0] - w * .08)} ${f(b - h * .25)}Z`;
      const dark = `M${f(cut[0])} ${f(cut[1])}L${f(top[4][0])} ${f(top[4][1])}L${f(c + w)} ${f(b)}L${f(c + w * .25)} ${f(b)}Z`;
      const ledges = `M${f(c - w * .7)} ${f(b - h * .3)}h${f(w * .55)}M${f(c - w * .1)} ${f(b - h * .55)}h${f(w * .45)}M${f(c - w * .45)} ${f(b - h * .72)}h${f(w * .3)}`;
      return `<path d="${d}" fill="${col[0]}" stroke="${INK}" stroke-width=".75" stroke-linejoin="round"/><path d="${lit}" fill="${col[1]}" opacity=".85"/><path d="${dark}" fill="${col[2]}" opacity=".8"/><path d="${ledges}" stroke="${INK}" stroke-width=".5" opacity=".55"/>`;
    };
    const rock = (x, y, s) => {
      const col = ROCK[Math.floor(R() * ROCK.length)], col2 = ROCK[Math.floor(R() * ROCK.length)];
      return `<ellipse cx="${f(x + s * .25)}" cy="${f(y + s * .15)}" rx="${f(s * 1.55)}" ry="${f(s * .3)}" fill="#1d1a12" opacity=".22"/>`
        + crag(x + s * .55, y + s * .02, s * .62, s * .95, col2) + crag(x, y - s * .05, s * .8, s * 1.45, col) + crag(x - s * .62, y + s * .12, s * .55, s * .8, col2)
        + `<circle cx="${f(x - s * 1.1)}" cy="${f(y + s * .14)}" r="${f(s * .17)}" fill="#3d5a2f"/><circle cx="${f(x + s * 1.15)}" cy="${f(y + s * .16)}" r="${f(s * .14)}" fill="#3d5a2f"/>`;
    };
    const tree = (x, y, s) => {
      let out = `<ellipse cx="${f(x + s * .4)}" cy="${f(y + s * 1.05)}" rx="${f(s * 1.1)}" ry="${f(s * .3)}" fill="#1d1a12" opacity=".25"/>`;
      if (R() < .3) return out + `<ellipse cx="${f(x)}" cy="${f(y - s * .3)}" rx="${f(s * .45)}" ry="${f(s * 1.35)}" fill="#2b4527" stroke="#17220f" stroke-width=".5"/><ellipse cx="${f(x - s * .14)}" cy="${f(y - s * .55)}" rx="${f(s * .14)}" ry="${f(s * .8)}" fill="#557a3c"/>`;
      out += `<path d="M${f(x)} ${f(y + s * .3)}V${f(y + s * 1.05)}" stroke="#4a3420" stroke-width="${f(s * .25)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="#34502c" stroke="#17220f" stroke-width=".55"/>`;
      for (const [ox, oy] of [[-.4, -.35], [.3, -.45], [-.05, .05], [.42, .15], [-.35, .3]]) out += `<circle cx="${f(x + ox * s)}" cy="${f(y + oy * s)}" r="${f(s * .2)}" fill="#76964c"/>`;
      return out;
    };
    const items = peaks.map(p => [p[1], 'p', p]).concat(trees.map(t => [t[1], 't', t])).sort((a, b) => a[0] - b[0]);
    const glyph = waves.map(([x, y, k]) => `<path d="M${f(x - 9 * k)} ${f(y)}q${f(1.5 * k)} ${f(-1.4 * k)} ${f(3 * k)} 0t${f(3 * k)} 0t${f(3 * k)} 0t${f(3 * k)} 0t${f(3 * k)} 0t${f(3 * k)} 0" fill="none" stroke="#d8e8e4" stroke-width=".6" opacity=".3"/>`).join('')
      + items.map(([, k, [x, y, s]]) => k === 't' ? tree(x, y, s) : rock(x, y, s * .85)).join('');
    // rivers and coast get an ink edge, as in a painted map
    const over = overlay.map(h => h.replace(/<path([^>]*)class="river"([^>]*)\/?>(<\/path>)?/g, (m, a, b) => `<path${a}class="riverInk"${b}/><path${a}class="river"${b}/>`)
      .replace(/<path([^>]*)class="coast"([^>]*)\/?>(<\/path>)?/g, (m, a, b) => `<path${a}class="coastGlow"${b}/><path${a}class="coast"${b}/>`));
    return { base: base.join(''), img: cc.toDataURL('image/jpeg', .9), overlay: over.join(''), glyph };
  }
  const cache = new Map(); // keyed by the map art, so every perspective of a map shares one relief
  function get(SC) {
    if (cache.has(SC.bg)) return cache.get(SC.bg);
    let r = null; try { r = build(SC); } catch (e) { console.warn('relief failed', e); } // painted once per map per visit (not stored: saved games need the space)
    // the rocks, trees and waves become one picture: still vector-sharp, but drawn once rather than as thousands of shapes
    if (r && !r.glyphImg) { const [x, y, w, h] = SC.view; r.glyphImg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">${r.glyph}</svg>`); }
    cache.set(SC.bg, r); return r;
  }
  return { get };
})();

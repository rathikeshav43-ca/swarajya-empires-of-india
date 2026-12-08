/* Play as any power. A map is written from one side's point of view (that side is "S").
   perspective(base, X) returns a copy of the map in which faction X becomes the player and the
   original hero side becomes an ordinary rival power, with each side's flavour taken from
   base.persp[X] (ruler title, opening, unit names, goal and what really happened). */
'use strict';
function perspective(base, X) {
  base._p = base._p || {};
  if (base._p[X]) return base._p[X];
  const P = (base.persp || {})[X] || {};
  const sw = c => c === X ? 'S' : c === 'S' ? X : c;
  const sc = Object.assign({}, base); delete sc._p;
  sc.persp = base.persp; sc.as = X;
  // factions
  sc.fac = {}; for (const [k, v] of Object.entries(base.fac)) sc.fac[sw(k)] = v;
  // starting forts: the chosen side's forts become yours, the old hero side's become a rival's
  const heroCap = base.heroCap || Object.keys(base.init).find(k => base.init[k][0] === 'S');
  const mixX = (base.mix || {})[X] || { inf: .6, arc: .2, cav: .2 };
  sc.init = {}; sc.start = {};
  for (const [id, [o, g, w]] of Object.entries(base.init)) {
    if (o === X) {
      const u = {}; for (const [k, v] of Object.entries(mixX)) { const c = Math.round(g * .6 * v); if (c) u[k] = c; } // a standing army the land can feed
      if (!Object.keys(u).length) u.inf = Math.max(10, g);
      if (u.ele > 2) u.ele = 2; if (u.gun > 4) u.gun = 4; // elephants and guns are costly to feed and rare
      sc.init[id] = ['S', 0, w]; sc.start[id] = u;
    } else if (o === 'S') {
      const u = (base.start || {})[id] || {}; const g2 = Math.max(15, Object.values(u).reduce((a, b) => a + b, 0) + 10);
      sc.init[id] = [X, g2, w];
    } else sc.init[id] = [o, g, w];
  }
  const startForts = Object.values(base.init).filter(x => x[0] === X).length;
  sc.gold = Math.round(base.gold + 12 * Math.max(0, startForts - 2));
  // roles
  sc.capitals = {}; for (const [f, c] of Object.entries(base.capitals || {})) if (f !== X) sc.capitals[f] = c;
  sc.capitals[X] = heroCap;
  sc.landPowers = (base.landPowers || []).filter(f => f !== X); if (!sc.landPowers.includes(X)) sc.landPowers.push(X);
  sc.rivals = {}; for (const [a, b] of Object.entries(base.rivals || {})) { if (a === X || b === X) continue; sc.rivals[a] = b; }
  const rx = (base.rivals || {})[X]; if (rx) { sc.rivals[X] = rx; if ((base.rivals || {})[rx] === X) sc.rivals[rx] = X; }
  sc.seaPower = base.seaPower === X ? null : base.seaPower;
  sc.tradePower = base.tradePower === X ? null : base.tradePower;
  sc.naval = (base.naval || []).filter(f => f !== X);
  sc.army = Object.assign({}, base.army); delete sc.army[X]; sc.army[X] = base.heroArmy || [22, 1.8];
  sc.mix = Object.assign({}, base.mix); delete sc.mix[X];
  const hu = {}; let ht = 0; for (const u of Object.values(base.start || {})) for (const [k, v] of Object.entries(u)) { hu[k] = (hu[k] || 0) + v; ht += v; }
  sc.mix[X] = ht ? Object.fromEntries(Object.entries(hu).map(([k, v]) => [k, v / ht])) : { inf: .7, arc: .15, cav: .15 };
  sc.fm = {}; for (const [k, v] of Object.entries(base.fm || {})) sc.fm[sw(k)] = v; if (sc.fm.S !== undefined) delete sc.fm.S; sc.fm[X] = sc.fm[X] || 1;
  sc.anger = Object.assign({}, base.anger); sc.anger[X] = (base.anger || {})[X] ?? 35;
  sc.coalitions = {};
  for (const [k, c] of Object.entries(base.coalitions || {})) sc.coalitions[k] = Object.assign({}, c, { n: `${c.a === 'L' ? base.fac.N[0] : sc.fac[c.a][0]}–${c.b === 'L' ? base.fac.N[0] : sc.fac[c.b][0]} pact`, d: 'They coordinate their armies against you: musters come faster and larger.' });
  // the chosen side's own flavour
  sc.startTech = P.startTech || [];
  sc.units = P.units || {}; sc.hillUnit = P.hillUnit || null; sc.techNames = P.techNames || {};
  sc.ruler = P.ruler || 'Ruler';
  sc.title = P.title || `${base.fac[X][2]}`;
  sc.intro = P.intro || `You take command of the ${base.fac[X][2]}.`;
  sc.hist = P.hist || '';
  sc.startBuild = Object.assign({}, base.startBuild);
  for (const [id, v] of Object.entries(sc.init)) if (v[0] === 'S') sc.startBuild[id] = Object.assign({ fields: 1 }, sc.startBuild[id]); // an established realm already farms its land
  sc.grain = 60 + 8 * Math.max(0, startForts - 2);
  const total = Object.keys(base.nodes).length;
  sc.goal = P.goal || { forts: Math.min(total - 3, startForts + 8), keys: [heroCap, base.capitals[Object.keys(base.capitals).find(f => f !== X)] || heroCap], crown: 'Proclaim your supremacy', win: `Paramount power of ${base.region || 'the land'}` };
  base._p[X] = sc;
  return sc;
}
/* the sides you can play on a map: the hero side first, then every rival power with a capital */
function playableSides(base) {
  const out = [['S', base.fac.S, base.title]];
  for (const [k, v] of Object.entries(base.fac)) if (k !== 'S' && k !== 'N' && (base.capitals || {})[k] && Object.values(base.init).some(x => x[0] === k)) out.push([k, v, ((base.persp || {})[k] || {}).title || v[2]]);
  return out;
}

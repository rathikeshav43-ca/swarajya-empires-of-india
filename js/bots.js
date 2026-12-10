/* Bots that play through the game rules directly (no clicking). The smart bot takes over a
   multiplayer seat when its player leaves or runs out of time. runTrial() is used by
   tools/balance.py for balance trials. */
'use strict';
(() => {
  const mul = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const B = {
    recruit(id, k, times) { const n = S.nodes[id], U = UN.find(x => x.k === k); for (let i = 0; i < times; i++) { const cp = U.cap(n, id); if (cp - (n.rec[k] || 0) < U.per) return; const c = unitCost(k); if (!canPay(c)) return; pay(c); addTroops(n, { [k]: U.per }, null, n.fat); n.rec[k] = (n.rec[k] || 0) + U.per; } },
    build(id, k) { const n = S.nodes[id], b = BLD.find(x => x.k === k); if (!b || (b.coast && !F[id].coast)) return false; const L = n.lv[k] || 0; if (L >= b.max || n.built === S.turn) return false; const c = buildCost(k, L); if (!canPay(c)) return false; pay(c); n.lv[k] = L + 1; n.built = S.turn; n.lastB = k; return true; },
    research(order, reserve) { if (S.ref.cur) return; for (const k of order) { const x = REF.find(r => r.k === k); if (!x || has(k) || !techOpen(x)) continue; if (S.gold < x.c + reserve) return; S.gold -= x.c; S.ref.cur = k; S.ref.left = x.t; return; } },
    odds(from, to, u) { const s = S.nodes[from], fg = armiesAt(to).reduce((a, x) => a + x.u.gun, 0); return winP(atkStr(u, s.hp, (s.fat || 0) + 12, true, fg, to), enemyDef(to)); },
    canReach(from, to, u) { return !isSea(from, to) || ships() >= lift(u); },
    frontier() { return mine().filter(k => ADJ[k].some(y => S.nodes[y].o !== 'S')); }
  };
  const BOTS = {
    passive() { },
    aggressive() {
      S.tax = 2;
      for (const k of mine()) { B.recruit(k, 'inf', 3); B.recruit(k, 'cav', 2); B.recruit(k, 'arc', 1); }
      const main = mine().sort((a, b) => tot(S.nodes[b]) - tot(S.nodes[a]))[0]; if (main) B.build(main, 'barracks');
      B.research(['drill', 'cannon', ...REF.map(r => r.k)], 0);
      for (const k of mine()) {
        const n = S.nodes[k]; if (sumU(n.u) < 8) continue;
        const c = targets(k).one.filter(id => hostileTo(id) && B.canReach(k, id, n.u)).map(id => [id, B.odds(k, id, n.u)]).filter(x => x[1] >= .35).sort((a, b) => b[1] - a[1])[0];
        if (c) assault(k, c[0], Object.assign({}, n.u), false);
      }
    },
    smart() {
      S.tax = S.loy < 40 ? 0 : 1;
      // counter-espionage: hire an agent if none, hunt where unusual activity is reported, and deal with captives
      if (typeof suspAt === 'function') {
        const rep = mine().filter(k => suspAt(k) && !hunterAt(k));
        if (rep.length && !spiesIdle() && S.agents.length < 4 && S.gold >= 60) { const c = has('spyschool') ? 25 : 40; S.gold -= c; S.agents.push(newAgent()); }
        for (const k of rep) if (spiesIdle() && S.gold >= 40) deployHunter(k);
        while (S.captives && S.captives.length) { const c = S.captives[0]; captiveDo(c, c.loy < 60 && !c.known ? 'ask' : S.gold < 80 ? 'ransom' : 'turn'); }
      }
      const TH = threats(), hot = new Set(TH.filter(t => t.eta <= 2).map(t => t.t));
      for (const k of mine()) { const n = S.nodes[k]; if (n.mor < 40 && S.gold > 60) govern(k, 'fest'); else if (n.mor < 30) govern(k, 'remit'); }
      for (const f of powers()) if (f !== 'L' && alive(f) && S.anger[f] >= TH0() - 12 && envoyLeft() > 0 && S.gold >= 70) sendEnvoy(f);
      const inc = income();
      for (const k of mine()) if (inc.grain < 6 || S.grain < 30) B.build(k, 'fields');
      for (const k of hot) if (S.nodes[k].o === 'S') B.build(k, 'walls');
      const main = mine().sort((a, b) => tot(S.nodes[b]) - tot(S.nodes[a]))[0];
      if (main && S.gold > 90) B.build(main, 'barracks');
      for (const k of mine()) if (F[k].t === 'c' && S.gold > 120) B.build(k, 'market');
      if (SC.goal.keys.some(id => S.nodes[id].o !== 'S' && !bfs(mine()[0] || id, x => x === id, true)) && S.gold > 80) { const c = mine().find(k => F[k].coast); if (c) B.build(c, 'dock'); }
      B.research(['drill', 'survey', 'guilds', 'council', 'cannon', 'engineers', 'healers', ...REF.map(r => r.k)], 60);
      for (const k of B.frontier()) { if (S.gold < 45 || S.grain < 20) break; B.recruit(k, 'inf', 2); if (S.nodes[k].lv.barracks) { B.recruit(k, 'cav', 1); B.recruit(k, 'arc', 1); } }
      // defend
      for (const t of TH) { if (t.eta > 2 || !S.nodes[t.t] || S.nodes[t.t].o !== 'S') continue; for (const y of LADJ[t.t]) { const n = S.nodes[y]; if (n.o !== 'S' || hot.has(y) || sumU(n.u) < 10) continue; march(y, t.t, Object.assign({}, n.u)); } }
      // attack where the odds are good, preferring chiefs and goal forts, not provoking calm empires early
      for (const k of mine()) {
        const n = S.nodes[k]; if (sumU(n.u) < 10 || TH.some(t => t.t === k && t.eta <= 1)) continue;
        let best = null, bv = 0;
        for (const id of targets(k).one) {
          if (!hostileTo(id) || !B.canReach(k, id, n.u)) continue;
          const p = B.odds(k, id, n.u), o = S.nodes[id].o, f = AK[o];
          let v = p + (o === 'N' ? .1 : 0) + (SC.goal.keys.includes(id) ? .1 : 0);
          if (f !== 'L' && S.anger[f] < TH0() - 15 && !SC.goal.keys.includes(id) && mine().length < SC.goal.forts * .5) v -= .15;
          if (p >= .7 && v > bv) { bv = v; best = id; }
        }
        if (best) assault(k, best, Object.assign({}, n.u), false);
      }
      // move idle troops towards the nearest goal fort still to take, else towards the frontier
      const keysLeft = SC.goal.keys.filter(id => S.nodes[id].o !== 'S');
      for (const k of mine()) {
        const n = S.nodes[k]; if (sumU(n.u) < 15 || TH.some(t => t.t === k && t.eta <= 2)) continue;
        if (keysLeft.length && mine().length >= SC.goal.forts * .6) {
          const sea = ships() >= lift(n.u), p = bfs(k, x => keysLeft.includes(x), !sea);
          if (p && p.length > 2 && S.nodes[p[1]].o === 'S' && B.canReach(k, p[1], n.u)) { march(k, p[1], Object.assign({}, n.u)); continue; }
          if (p && p.length >= 2 && S.nodes[p[1]].o !== 'S' && hostileTo(p[1]) && B.canReach(k, p[1], n.u) && B.odds(k, p[1], n.u) >= .55) { assault(k, p[1], Object.assign({}, n.u), false); continue; }
        }
        if (ADJ[k].some(y => S.nodes[y].o !== 'S')) continue;
        const p = bfs(k, x => S.nodes[x].o === 'S' && ADJ[x].some(y => S.nodes[y].o !== 'S'), true);
        if (p && p.length > 1 && S.nodes[p[1]].o === 'S') { const u = Object.assign({}, n.u); u.inf = Math.max(0, u.inf - 5); if (sumU(u)) march(k, p[1], u); }
      }
    }
  };
  window.BOTS = BOTS;
  window.runTrial = ({ map, diff, world, bot, seed, seasons, as }) => {
    const rnd0 = Math.random; Math.random = mul(seed * 7919 + 13);
    try {
      newState(map, { as: as || 'S', diff, world, mode: world === 'open' ? 'endless' : 'conquest', start: world === 'open' ? 'fair' : 'hist', limit: 40, target: 1500 });
      S.cfg.anim = false; VIS = visMap();
      let goalTurn = null, lostTurn = null, peak = mine().length;
      for (let t = 0; t < seasons; t++) {
        VIS = visMap(); BOTS[bot]();
        if (goalTurn === null && goalMet()) goalTurn = S.turn;
        endTurn(); S.battleQ = [];
        peak = Math.max(peak, mine().length);
        if (!mine().length) { lostTurn = S.turn; break; }
      }
      if (goalTurn === null && goalMet()) goalTurn = S.turn;
      return { forts: mine().length, peak, goal: SC.goal.forts, goalTurn, lostTurn, score: score(), turn: S.turn, dead: Object.keys(S.dead).length };
    } finally { Math.random = rnd0; }
  };
})();

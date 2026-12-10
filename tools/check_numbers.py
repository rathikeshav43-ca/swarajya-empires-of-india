#!/usr/bin/env python3
"""Number check: plays every map, side, game type and difficulty with bots and stops at the first unreadable number
(NaN or Infinity) anywhere in the game, naming the phase it appeared in. Usage: python3 tools/check_numbers.py [maps]"""
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8766/index.html?mock=1&u=zed'); pg.wait_for_timeout(500)
    pg.evaluate("""() => { window.findNaN = (o, path, out) => { if (out.length > 8) return out; if (typeof o === 'number' && !isFinite(o)) out.push(path + '=' + o); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) findNaN(v, path + '.' + k, out); return out; }; }""")
    maps = sys.argv[1].split(',') if len(sys.argv) > 1 else pg.evaluate('Object.keys(SCEN)'); bad_runs = 0
    for m in maps:
      sides = pg.evaluate("m => playableSides(SCEN[m]).map(x=>x[0])", m)
      for world in ['story','open']:
        for diff in [1,3]:
          for a in sides[:4]:
            for bot in ['smart','aggressive']:
              r = pg.evaluate("""([m,a,world,diff,bot]) => { closeM(); MPH = new Set(); newState(m, {as:a, diff, world, mode: world==='open'?'endless':'conquest', start: world==='open'?'fair':'hist', limit:60, target:1500}); spyInit(); S.cfg.anim = false;
                const bad0 = findNaN(S, 'S', []); if (bad0.length) return {t: 0, phase: 'start', bad: bad0};
                for (let i = 0; i < 50 && mine().length; i++) {
                  VIS = visMap(); BOTS[bot]();
                  let bad = findNaN(S, 'S', []); if (bad.length) return {t: S.turn, phase: 'bot orders', bad};
                  const P = {player:true, ai:false, world:false}; endTurn(P); bad = findNaN(S, 'S', []); if (bad.length) return {t: S.turn, phase: 'player phase', bad};
                  endTurn({player:false, ai:true, world:false}); bad = findNaN(S, 'S', []); if (bad.length) return {t: S.turn, phase: 'ai phase', bad};
                  endTurn({player:false, ai:false, world:true}); S.battleQ = []; bad = findNaN(S, 'S', []); if (bad.length) return {t: S.turn, phase: 'world phase', bad};
                } return null; }""", [m,a,world,diff,bot])
              if r: print(m, world, diff, a, bot, r); bad_runs += 1 if r else 0
    print('RESULT:', 'ALL PASS' if not bad_runs and not errs else f'{bad_runs} runs with bad numbers', errs[:5])
    sys.exit(1 if bad_runs or errs else 0)

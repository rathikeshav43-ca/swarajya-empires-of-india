#!/usr/bin/env python3
"""Checks that each game type keeps its own rules, pop-ups and features, and that moving between
single-player and online games leaves nothing behind. Uses the built-in test backend.
Usage: python3 tools/sim_modes.py   (game served at http://localhost:8766)"""
import sys
from playwright.sync_api import sync_playwright
URL = 'http://localhost:8766/index.html'
ok_all = True
def check(cond, what):
    global ok_all
    print(('  PASS ' if cond else '  FAIL ') + what); ok_all &= bool(cond)

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 820})
    errs = []
    def page(name):
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
        pg.goto(f'{URL}?mock=1&u={name}'); pg.wait_for_timeout(300)
        pg.evaluate("n => localStorage.setItem('mockbe-profile-u-' + n, JSON.stringify({name: n[0].toUpperCase()+n.slice(1), emblem:'sun', realm:'marathas', ageBand:'18+', tutorialDone:true, createdAt:0, premiumUntil: Date.now()+864e5}))", name)
        pg.evaluate("localStorage.setItem('swarajya-tutorial-done','1')")
        pg.reload(); pg.wait_for_timeout(400); pg.click('#acSign'); pg.wait_for_timeout(600)
        return pg
    A = page('alice')
    modal = lambda pg=A: pg.evaluate("document.getElementById('modal').hidden ? '' : document.getElementById('mbox').innerText")
    menu_items = lambda pg=A: (pg.click('[data-pop="menu"]'), pg.wait_for_timeout(200), pg.evaluate("[...document.querySelectorAll('[data-m]')].map(b=>b.dataset.m)"), pg.click('[data-pop="menu"]'))[2]
    def fresh(map_, cfg):
        A.evaluate("([m, c]) => { closeM(); wipe(m); newState(m, c); enterGame(); }", [map_, cfg]); A.wait_for_timeout(300)

    print('1. Historical storyline (single player)')
    fresh('marathas', {'as': 'S', 'diff': 1, 'world': 'story', 'mode': 'conquest', 'start': 'hist', 'limit': 40, 'target': 1500})
    check(A.evaluate("S.cfg.start") == 'hist' and not A.evaluate("!!S.mp"), 'starts from the historical positions, not online')
    items = menu_items()
    check('restart' in items and 'tut' in items and 'mpleave' not in items, f'single-player menu: restart and tutorial, no online items ({items})')
    check(A.evaluate("getComputedStyle(document.getElementById('mpBar')).display === 'none'") and not A.evaluate("document.getElementById('game').classList.contains('mp')"), 'no online bar or online styling')
    for _ in range(2):
        A.click('#endBtn'); A.wait_for_timeout(2500); A.evaluate("closeM(); document.querySelectorAll('.battle').forEach(x=>x.click())"); A.wait_for_timeout(300)
    story_turn = A.evaluate("S.turn")
    check(story_turn == 3 and A.evaluate("load('marathas').turn") == 3, f'End season works and the campaign is saved (season {story_turn})')

    print('2. Each storyline goal ends the game by its own rule')
    def end_case(cfg, setup, expect, over=True):
        fresh('mewar', cfg); A.evaluate(setup); A.wait_for_timeout(200)
        txt = modal(); check(expect in txt and A.evaluate("!!S.over") == over, f"{cfg['mode']}: {expect!r}")
    base = {'as': 'S', 'diff': 1, 'world': 'story', 'start': 'hist', 'limit': 5, 'target': 1}
    end_case({**base, 'mode': 'limited'}, "S.turn = 6; checkEnd()", 'The chronicle closes')
    end_case({**base, 'mode': 'score', 'target': 1}, "checkEnd()", 'Victory by renown')
    end_case({**base, 'mode': 'conquest'}, "crown()", SC_WIN := A.evaluate("SCEN.mewar.goal.win"))
    fresh('mewar', {**base, 'mode': 'conquest'}); A.evaluate("for (const n of Object.values(S.nodes)) n.o = 'S'; checkPowers(); PEND = []; checkEnd()"); A.wait_for_timeout(200)
    check('Sole master' not in modal() and not A.evaluate('S.over'), 'conquest: wiping out rivals is not a separate win (the crown goal ends it)')
    fresh('mewar', {**base, 'mode': 'score', 'target': 99999}); A.evaluate("for (const k of Object.keys(S.nodes)) S.nodes[k].o = 'X'; checkEnd()"); A.wait_for_timeout(200)
    check('Your realm has fallen' in modal(), 'losing every fort ends a single-player game')

    print('3. Open world (single player)')
    fresh('mewar', {'as': 'S', 'diff': 1, 'world': 'open', 'mode': 'endless', 'start': 'fair', 'limit': 40, 'target': 1500})
    counts = A.evaluate("(()=>{ const c = {}; for (const n of Object.values(S.nodes)) c[n.o] = (c[n.o]||0)+1; return LP().filter(f=>!S.dead[f]).map(f=>c[f]||0).concat([c.S]); })()")
    check(len(set(counts)) == 1, f'every power starts with the same number of forts: {counts}')
    A.evaluate("crown()"); A.wait_for_timeout(200)
    check('campaign goes on' in modal() and not A.evaluate('S.over'), 'meeting the goal crowns you and the game goes on')
    A.evaluate("closeM(); for (const n of Object.values(S.nodes)) n.o = 'S'; checkPowers(); PEND = []; checkEnd()"); A.wait_for_timeout(200)
    check('Sole master' in modal(), 'wiping out every rival ends an open-world game')
    A.evaluate("closeM(); wipe('mewar'); goHome()"); A.wait_for_timeout(300)

    print('4. An online game uses only online rules')
    code = A.evaluate("MP._create({map:'mewar',side:'S',pace:'live',diff:1,world:'open',seasons:16,turnSec:120,turnHours:24,open:false})"); A.wait_for_timeout(1200)
    B = page('bob'); B.evaluate(f"MP.join('{code}','M')"); B.wait_for_timeout(1200)
    A.evaluate("MP._start(false)"); A.wait_for_timeout(2000)
    check(A.evaluate("!!S.mp") and A.evaluate("MP.myTurn()"), 'Alice is in the online game and it is her turn')
    B.wait_for_timeout(1500)
    r = B.evaluate("""(()=>{ const alice = Object.keys(S.nodes).filter(k => MPH.has(S.nodes[k].o) && tot(S.nodes[k]) > 0);
      const mineT = mine().find(k => tot(S.nodes[k]) > 0); const myTag = document.querySelector(`.node[data-f="${mineT}"] .tok rect`);
      const k = alice[0]; clickNode(k); const ctx = document.getElementById('ctx').innerText, march = !!document.querySelector('#ctx [data-c="march"]');
      const tn = troopNodes().filter(x => MPH.has(S.nodes[x].o));
      const seen = alice.filter(x => (VIS[x]||0) === 2), tags = seen.map(x => (document.querySelector(`.node[data-f="${x}"] .tok rect`)||{getAttribute:()=>null}).getAttribute('fill'));
      return { aliceForts: alice.length, myColour: FAC.S[1], myTag: myTag && myTag.getAttribute('fill'), ctxGuests: /guests/i.test(ctx), march, stray: tn.length, aliceColour: FAC[S.nodes[k].o][1], tags }; })()""")
    check(r['aliceForts'] > 0 and not r['ctxGuests'] and not r['march'], f'tapping Alice’s fort shows Bob no march or attack-from option there ({r["aliceForts"]} forts with troops)')
    check(r['stray'] == 0, 'Alice’s soldiers are not counted as Bob’s (upkeep, sight, score)')
    check(r['myTag'] == r['myColour'] != '#f28a2e', f'Bob’s troops are shown in his own colour ({r["myTag"]})')
    check(all(t == r['aliceColour'] for t in r['tags']), f'Alice’s troops, where Bob can see them, are in her colour ({r["tags"]})')
    B.evaluate("S.sel = null; render()")
    items = menu_items()
    check('restart' not in items and 'tut' not in items and 'mpleave' in items, f'online menu: leave, no restart or tutorial ({items})')
    A.evaluate("for (const n of Object.values(S.nodes)) if (n.o !== 'S') n.o = 'S'; after()"); A.wait_for_timeout(300)
    check('Sole master' not in modal() and not A.evaluate('S.over'), 'single-player win checks never fire online')
    A.evaluate("MP.detach(); goHome()"); A.wait_for_timeout(300)
    A.evaluate(f"MP.join('{code}')"); A.wait_for_timeout(1500)
    check(A.evaluate("Object.values(S.nodes).filter(n=>n.o==='S').length") < 10, 'changes made without ending the turn were not sent to the room')
    ver0 = A.evaluate("MP._debug().ver")
    A.click('#endBtn'); A.wait_for_timeout(2500)
    check(A.evaluate("MP._debug().ver") == ver0 + 1 and 'Event' not in modal(), 'End season sends the turn to the room; no single-player random events')
    check(A.evaluate("load('marathas').turn") == story_turn, 'the single-player campaign save is untouched by the online game')

    print('5. A bot turn played on this device leaves nothing behind')
    B.evaluate("MP.leave()"); B.wait_for_timeout(1500)
    A.wait_for_timeout(5000)
    d = A.evaluate("(()=>{const d = MP._debug(); return {turnOf: d.room.turnOf, me: d.me, pend: PEND.length, sme: S.mp && S.mp.me, q: (S.battleQ||[]).length, title: document.title}})()")
    check(d['turnOf'] == 'S' and d['pend'] == 0 and d['sme'] == 'S' and d['q'] == 0, f'after the bot played Bob’s turn, Alice sees her own side with no stray pop-ups: {d}')
    bq = A.evaluate("JSON.parse(localStorage.getItem('mockbe-state-' + MP.roomCode()) ? localStorage.getItem('mockbe-state-' + MP.roomCode()) : 'null')")
    st = A.evaluate("(()=>{ const s = JSON.parse(JSON.parse(localStorage.getItem('mockbe-state-' + MP.roomCode())).s); return Object.values(s.realms).map(r => (r.battleQ||[]).length); })()")
    check(all(x == 0 for x in st), f'battle scenes are not stored in the shared game: {st}')

    print('6. Back to single player: nothing from the online game remains')
    A.click('[data-pop="menu"]'); A.wait_for_timeout(200); A.click('[data-m="home"]'); A.wait_for_timeout(500)
    clean = A.evaluate("({mph: MPH.size, mpClass: document.getElementById('game').classList.contains('mp'), bar: getComputedStyle(document.getElementById('mpBar')).display === 'none', s: S === null || !S.mp})")
    check(clean == {'mph': 0, 'mpClass': False, 'bar': True, 's': True}, f'online state cleared: {clean}')
    A.click('[data-cont="marathas"]'); A.wait_for_timeout(800)
    check(A.evaluate("!S.mp && S.turn") == story_turn and A.evaluate("S.cfg.world") == 'story', 'Continue restores the storyline campaign exactly')
    A.click('#endBtn'); A.wait_for_timeout(2500); A.evaluate("closeM(); document.querySelectorAll('.battle').forEach(x=>x.click())"); A.wait_for_timeout(300)
    check(A.evaluate("S.turn") == story_turn + 1 and A.evaluate("load('marathas').turn") == story_turn + 1, 'End season works again (no online turn lock) and saves')
    A.evaluate("closeM(); goHome()"); A.wait_for_timeout(300)
    A.evaluate(f"MP.join('{code}')"); A.wait_for_timeout(1500)
    check(A.evaluate("!!S.mp") and A.evaluate("S.mp.room") == code, 'and the online game is still there to go back to')

    print('ERRORS:', errs[:8] if errs else 'none')
    print('RESULT:', 'ALL PASS' if ok_all and not errs else 'SOME FAILURES')
    b.close(); sys.exit(0 if ok_all and not errs else 1)

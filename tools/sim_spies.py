#!/usr/bin/env python3
"""Counter-espionage checks: rival spies leave signs, a counter-spy catches them, and each fate works, in single player
and online (another player's spy). Usage: python3 tools/sim_spies.py   (game served at http://localhost:8766)"""
import sys
from playwright.sync_api import sync_playwright
URL = 'http://localhost:8766/index.html'
ok_all = True
def check(cond, what):
    global ok_all
    print(('  PASS ' if cond else '  FAIL ') + what); ok_all &= bool(cond)

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 820}); errs = []
    def page(n):
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{n}: {e}'))
        pg.goto(f'{URL}?mock=1&u={n}'); pg.wait_for_timeout(300)
        pg.evaluate("n => localStorage.setItem('mockbe-profile-u-' + n, JSON.stringify({name: n[0].toUpperCase()+n.slice(1), emblem:'sun', realm:'marathas', ageBand:'18+', tutorialDone:true, createdAt:0, premiumUntil: Date.now()+864e5}))", n)
        pg.evaluate("localStorage.setItem('swarajya-tutorial-done','1')"); pg.reload(); pg.wait_for_timeout(400); pg.click('#acSign'); pg.wait_for_timeout(500)
        return pg
    A = page('alice')
    modal = lambda pg=A: pg.evaluate("document.getElementById('modal').hidden ? '' : document.getElementById('mbox').innerText")
    choose = lambda pg, text: pg.evaluate("t => { const b = [...document.querySelectorAll('#mbox [data-mb]')].find(x => x.innerText.includes(t)); if (b) b.click(); return !!b; }", text)

    print('1. A rival spy leaves signs in your fort')
    A.evaluate("closeM(); wipe('marathas'); newState('marathas', {as:'S', diff:1, world:'story', mode:'conquest', start:'hist', limit:40, target:1500}); enterGame(); closeM(); S.turn = 5; S.gold = 300")
    fort = A.evaluate("mine().find(k => S.nodes[k].lv.walls > 0) || mine()[0]")
    A.evaluate(f"S.moles.push({{id: 900, f: 'A', at: '{fort}', until: S.turn + 6, skill: 30, loy: 40, name: 'Test Spy'}})")
    A.evaluate("(()=>{ const r = Math.random; Math.random = () => 0.1; try { spySeason(); } finally { Math.random = r; } render(); })()")
    check(A.evaluate(f"!!suspAt('{fort}')") and 'Unusual activity' in A.evaluate("S.log[0][0]") + A.evaluate("S.log.slice(0,4).map(x=>x[0]).join(' ')"), 'his sabotage is reported as unusual activity')
    check(A.evaluate(f"(document.querySelector('.node[data-f=\"{fort}\"] .tok circle[fill=\"#c04aa8\"]') || null) !== null"), 'a pink eye marks the fort on the map')
    A.evaluate(f"clickNode('{fort}')"); A.wait_for_timeout(200)
    check('Unusual activity' in A.inner_text('#ctx') and A.evaluate("!!document.querySelector('#ctx [data-c=\"hunt\"]')"), 'the fort card shows the report and offers a counter-spy')

    print('2. Deploy a counter-spy and catch him')
    A.evaluate("S.agents.forEach(a => { a.at = null; a.hunt = false; }); if (S.agents.length < 2) S.agents.push(newAgent())")
    g0 = A.evaluate("S.gold")
    A.evaluate("(()=>{ const r = Math.random; Math.random = () => 0.95; try { document.querySelector('#ctx [data-c=\"hunt\"]').click(); } finally { Math.random = r; } })()"); A.wait_for_timeout(200)
    check(A.evaluate(f"!!hunterAt('{fort}')") and A.evaluate("S.gold") == g0 - 15, 'an agent takes up watch for 15 hon (no catch on this unlucky first search)')
    check(A.evaluate(f"(document.querySelector('.node[data-f=\"{fort}\"] .tok circle[fill=\"#e6bd55\"]') || null) !== null"), 'a gold eye shows your counter-spy')
    A.evaluate(f"(()=>{{ const r = Math.random; Math.random = () => 0.01; try {{ hunt(hunterAt('{fort}'), false); }} finally {{ Math.random = r; }} render(); }})()"); A.wait_for_timeout(300)
    check(A.evaluate("S.captives.length") == 1 and A.evaluate("S.moles.length") == 0, 'the counter-spy catches the spy')
    check('A spy is caught' in modal() and 'Interrogate' in modal(), 'you are asked to decide his fate')

    print('3. Each fate')
    A.evaluate("(()=>{ window._r = Math.random; Math.random = () => 0.01; })()")
    choose(A, 'Interrogate'); A.wait_for_timeout(200)
    check('sent by the' in modal(), f'interrogation names his master: {modal()[:90]!r}')
    choose(A, 'Continue'); A.wait_for_timeout(200)
    check('A spy is caught' in modal() and 'Interrogate' not in modal() and 'sent by' in modal(), 'the captive is still yours to decide, now with his master known')
    cd0 = A.evaluate("S.cd.A || 0")
    choose(A, 'Turn him'); A.wait_for_timeout(200)
    check('agrees to work for you' in modal() and A.evaluate("S.moles.some(m => m.turned)") and A.evaluate("S.cd.A") == cd0 + 2, 'turned: he becomes a double agent and their next army is delayed')
    choose(A, 'Continue')
    A.evaluate("Math.random = window._r")
    def captive():
        A.evaluate(f"S.captives.push({{id: 901, f: 'A', name: 'Second Spy', skill: 40, loy: 50, at: '{fort}', known: false}}); closeM(); render()"); A.wait_for_timeout(200)
    captive(); g1 = A.evaluate("S.gold"); choose(A, 'Ransom'); A.wait_for_timeout(200)
    check('pay 45 hon' in modal() and A.evaluate("S.gold") == g1 + 45, 'ransomed: his master pays 45 hon')
    choose(A, 'Continue'); captive(); l1 = A.evaluate("S.loy"); choose(A, 'Execute'); A.wait_for_timeout(200)
    check('executed' in modal() and A.evaluate("S.loy") == min(100, l1 + 2), 'executed: +2 loyalty')
    choose(A, 'Continue')

    print('4. Computer rivals plant spies over a long game (smart bot, Normal)')
    stats = A.evaluate("""(()=>{ const out = []; for (const world of ['story', 'open']) {
        closeM(); MPH = new Set(); newState('marathas', {as:'S', diff:1, world, mode: world==='open'?'endless':'conquest', start: world==='open'?'fair':'hist', limit:40, target:1500}); spyInit(); S.cfg.anim = false;
        let planted = 0, reports = 0, caught = 0; const seen = new Set();
        const lg = log; window.log = (m, c) => { if (/Unusual activity/.test(m)) reports++; if (/catches a spy/.test(m)) caught++; lg(m, c); };
        for (let i = 0; i < 30 && mine().length; i++) { VIS = visMap(); BOTS.smart(); endTurn(); S.battleQ = []; S.moles.forEach(m => { if (!seen.has(m.id)) { seen.add(m.id); planted++; } }); }
        window.log = lg; out.push({world, planted, reports, caught, forts: mine().length}); } return out; })()""")
    for s in stats: print('   ', s)
    check(all(1 <= s['planted'] <= 15 for s in stats), 'rivals send spies, but not a flood')
    check(sum(s['caught'] for s in stats) >= 1, 'the bot catches some of them with counter-spies')
    A.evaluate("closeM(); wipe('marathas'); goHome()")

    print("5. Online: another player's spy")
    code = A.evaluate("MP._create({map:'marathas',side:'S',pace:'live',diff:1,world:'open',seasons:16,turnSec:120,turnHours:24,open:false})"); A.wait_for_timeout(1000)
    B = page('bob'); B.evaluate(f"MP.join('{code}','M')"); B.wait_for_timeout(1200)
    A.evaluate("MP._start(false)"); A.wait_for_timeout(2000)
    A.click('#endBtn'); A.wait_for_timeout(2500)   # Alice ends; Bob to play
    # a fort without strong walls, so the routine guard check (8% a season behind walls of 2+) cannot catch him first
    target = B.evaluate("(()=>{ const ks = Object.keys(S.nodes).filter(k => MPH.has(S.nodes[k].o)); const k = ks.find(k => S.nodes[k].lv.walls < 2) || ks[0]; S.nodes[k].lv.walls = Math.min(S.nodes[k].lv.walls, 1); sendAgent(k); return k; })()")
    check(B.evaluate("S.ops.length") == 1, 'Bob’s agent in Alice’s fort is listed in the shared game')
    B.evaluate(f"(()=>{{ const r = Math.random, seq = [0.01]; Math.random = () => seq.length ? seq.shift() : 0.99; try {{ runMission('{target}', 'stores'); }} finally {{ Math.random = r; }} }})()")
    check(B.evaluate("S.agents.some(a => a.at)") , 'his mission succeeds and he is not caught (luck rigged)')
    B.click('#endBtn'); B.wait_for_timeout(2500)   # Alice to play
    fortA = A.evaluate(f"(()=>{{ const k = Object.keys(S.nodes).find(k => S.nodes[k].o === 'S' && S.ops.some(o => o.at === k)); return k; }})()")
    check(fortA is not None and A.evaluate(f"!!suspAt('{fortA}')"), 'Alice sees unusual activity in that fort')
    A.evaluate("if (S.agents.every(a => a.at)) S.agents.push(newAgent())")
    A.evaluate(f"(()=>{{ const r = Math.random; Math.random = () => 0.01; try {{ deployHunter('{fortA}'); }} finally {{ Math.random = r; }} render(); }})()"); A.wait_for_timeout(300)
    check(A.evaluate("S.captives.length") == 1 and A.evaluate("S.ops[0].caught") == 'S', 'Alice’s counter-spy catches Bob’s agent')
    check('A spy is caught' in modal(), 'Alice decides his fate on her turn')
    gA = A.evaluate("S.gold"); choose(A, 'Ransom'); A.wait_for_timeout(200); choose(A, 'Continue')
    check(A.evaluate("S.gold") > gA, 'she ransoms him and is paid')
    A.click('#endBtn'); A.wait_for_timeout(2500)
    gB = B.evaluate("S.gold"); ag_at = B.evaluate("S.agents.map(a => a.at)")
    B.click('#endBtn'); B.wait_for_timeout(2500)
    blog = B.evaluate("S.log.slice(0,8).map(x=>x[0]).join(' | ')")
    check('took' in blog and 'send him home' in blog, f'Bob hears his agent was caught and pays the ransom: {blog[:160]!r}')
    check(B.evaluate("S.ops.length") == 0 and not any(B.evaluate("S.agents.map(a => a.at)")), 'his agent is home and the shared record is cleared')

    print('ERRORS:', errs[:6] if errs else 'none')
    print('RESULT:', 'ALL PASS' if ok_all and not errs else 'SOME FAILURES')
    b.close(); sys.exit(0 if ok_all and not errs else 1)

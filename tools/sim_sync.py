#!/usr/bin/env python3
"""Online sync checks: a slow send while a bot plays, your own view during a bot send, and a failed send
that must not count income twice. Usage: python3 tools/sim_sync.py  (game served at http://localhost:8766)"""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1280,'height':820}); errs=[]
    def page(n):
        pg=ctx.new_page(); pg.on('pageerror', lambda e: errs.append(n+': '+str(e)))
        pg.goto(f'http://localhost:8766/index.html?mock=1&u={n}'); pg.wait_for_timeout(300)
        pg.evaluate("n => localStorage.setItem('mockbe-profile-u-' + n, JSON.stringify({name:n, emblem:'sun', realm:'marathas', ageBand:'18+', tutorialDone:true, createdAt:0}))", n)
        pg.evaluate("localStorage.setItem('swarajya-tutorial-done','1')"); pg.reload(); pg.wait_for_timeout(400); pg.click('#acSign'); pg.wait_for_timeout(500); return pg
    A=page('alice'); code=A.evaluate("MP._create({map:'marathas',side:'S',pace:'live',diff:1,world:'open',seasons:16,turnSec:120,turnHours:24,open:false})"); A.wait_for_timeout(1000)
    B=page('bob'); B.evaluate(f"MP.join('{code}','A')"); B.wait_for_timeout(1000)
    Cp=page('carol'); Cp.evaluate(f"MP.join('{code}','M')"); Cp.wait_for_timeout(1000)
    A.evaluate("MP._start(false)"); A.wait_for_timeout(2000)
    print('order', A.evaluate("MP._debug().room.order"))
    B.evaluate("MP.leave()"); B.wait_for_timeout(1200)
    # Alice's connection is slow: her turn takes 6 seconds to send
    A.evaluate("(()=>{ const o = Account.be.commitTurn.bind(Account.be); Account.be.commitTurn = async (...a) => { await o(...a); await new Promise(r => setTimeout(r, 6000)); }; })()")
    A.click('#endBtn'); A.wait_for_timeout(7500)
    for _ in range(6):
        d = A.evaluate("(()=>{ const d = MP._debug(); return {busy: d.busy, mine: S.mp && S.mp.me, turnOf: d.room.turnOf}; })()")
        if d['busy']: print('during a slow bot send, Alice sees side', d['mine']); break
        A.wait_for_timeout(500)
    A.wait_for_timeout(7000)
    r = A.evaluate("""(()=>{ const d = MP._debug(); const sig = s => JSON.stringify(Object.values(s.nodes).map(n=>[n.o, tot(n)])) + '|' + s.armies.length;
       return { ver: d.ver, turnOf: d.room.turnOf, screenMatchesGame: sig(S) === sig(d.C) }; })()""")
    print('Alice after her slow send, bot played meanwhile:', r); ok1 = r['screenMatchesGame']
    # a send that fails must not count income twice when tried again
    for _ in range(20):
        if A.evaluate('MP.myTurn()'): break
        Cp.evaluate('MP.myTurn() && MP.endTurn()'); A.wait_for_timeout(800)
    A.evaluate("(()=>{ Account.be._ct = Account.be.commitTurn; Account.be.commitTurn = async () => { throw new Error('offline'); }; })()")
    print('Alice to play:', A.evaluate('MP.myTurn()'))
    print('before:', A.evaluate("({gold: S.gold, stored: MP._debug().C.realms.S.gold, inc: income().gold, ver: MP._debug().ver, viewVer: MP._debug().viewVer, turn: S.turn, miss: MP._debug().room.seats.S.miss, log: S.log.slice(0,4).map(x=>x[0])})"))
    g0 = A.evaluate('S.gold'); inc = A.evaluate('income().gold'); A.click('#endBtn'); A.wait_for_timeout(1500); g1 = A.evaluate('S.gold')
    print('after failure:', A.evaluate("({gold: S.gold, stored: MP._debug().C.realms.S.gold, my: MP.myTurn(), log: S.log.slice(0,3).map(x=>x[0])})"))
    A.evaluate("void (Account.be.commitTurn = Account.be._ct)"); A.click('#endBtn'); A.wait_for_timeout(2500)
    print('after retry:', A.evaluate("({gold: S.gold, stored: MP._debug().C.realms.S.gold, ver: MP._debug().ver, log: S.log.slice(0,6).map(x=>x[0])})"))
    stored = A.evaluate("MP._debug().C.realms.S.gold")
    print('failed send: gold before', g0, 'after failure', g1, '| sent on retry, stored', stored, '| expected about', g0 + inc)
    ok2 = g1 == g0 and abs(stored - (g0 + inc)) <= 1
    print('RESULT:', 'ALL PASS' if ok1 and ok2 and not errs else 'SOME FAILURES', errs[:4])
    sys.exit(0 if ok1 and ok2 and not errs else 1)

#!/usr/bin/env python3
"""Measures Firestore reads and writes for an online game, the way Firebase bills them, using the
stand-in Firestore in tools/fakefire. Three players, live pace, each taking SECS seconds per turn.
Usage: python3 tools/meter_online.py [rounds] [secs]   (game served at http://localhost:8766)"""
import os, sys, time
from playwright.sync_api import sync_playwright
ROUNDS = int(sys.argv[1]) if len(sys.argv) > 1 else 3
SECS = float(sys.argv[2]) if len(sys.argv) > 2 else 20
FAKE = os.path.join(os.path.dirname(__file__), 'fakefire')
URL = 'http://localhost:8766/index.html'
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 820})
    ctx.route('https://www.gstatic.com/firebasejs/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(FAKE, r.request.url.rsplit('/', 1)[1])).read()))
    errs = []; pages = []
    def page(n, first=False):
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{n}: {e}'))
        pg.goto(f'{URL}?fu={n}'); pg.wait_for_timeout(300)
        if first:
            seed = {f'users/fb-{x}': {'name': x.title(), 'emblem': 'sun', 'realm': 'marathas', 'ageBand': '18+', 'tutorialDone': True, 'createdAt': 0} for x in ['alice', 'bob', 'carol']}
            pg.evaluate("s => { localStorage.setItem('fakefs', JSON.stringify(s)); localStorage.setItem('swarajya-tutorial-done','1'); }", seed)
        pg.click('#acSign'); pg.wait_for_timeout(600); pages.append(pg); return pg
    meter = lambda: pages[0].evaluate("JSON.parse(localStorage.getItem('fakefs-bill') || '{}')")
    reset = lambda: pages[0].evaluate("localStorage.removeItem('fakefs-bill')")
    A = page('alice', True)
    code = A.evaluate("MP._create({map:'marathas',side:'S',pace:'live',diff:1,world:'open',seasons:16,turnSec:120,turnHours:24,open:false})"); A.wait_for_timeout(800)
    B = page('bob'); B.evaluate(f"MP.join('{code}','A')"); B.wait_for_timeout(800)
    C = page('carol'); C.evaluate(f"MP.join('{code}','M')"); C.wait_for_timeout(800)
    setup = meter(); reset()
    A.evaluate("MP._start(false)"); A.wait_for_timeout(1500)
    t0 = time.time(); turns = 0
    while turns < ROUNDS * 3:
        for pg in pages:
            if pg.evaluate('MP.myTurn()'):
                pg.wait_for_timeout(int(SECS * 1000)); pg.click('#endBtn'); pg.wait_for_timeout(800); turns += 1; break
        else: A.wait_for_timeout(300)
    mins = (time.time() - t0) / 60; m = meter()
    print(f'setup (3 sign-ins, create, 2 joins): {setup}')
    print(f'play: {turns} turns in {mins:.1f} min -> {m}')
    print(f"per turn: reads {m.get('reads',0)/turns:.1f}, writes {m.get('writes',0)/turns:.1f} | per minute: reads {m.get('reads',0)/mins:.0f}, writes {m.get('writes',0)/mins:.0f}")
    g = 16 * 3
    print(f"a full 16-season, 3-player game at this pace: about {m.get('reads',0)/turns*g:.0f} reads, {m.get('writes',0)/turns*g:.0f} writes")
    print('ERRORS:', errs[:5] if errs else 'none')
    b.close()

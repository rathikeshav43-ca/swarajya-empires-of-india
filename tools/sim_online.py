#!/usr/bin/env python3
"""Online-play simulation through the real screens, several players in one browser.
Backend 'fire' runs the live site's js/backend-firebase.js against tools/fakefire (a stand-in
Firestore with a copy of the rules' checks); backend 'mock' uses js/backend-mock.js.
Usage: python3 tools/sim_online.py [fire|mock]   (game served at http://localhost:8766)"""
import json, os, sys, time
from playwright.sync_api import sync_playwright
BACK = sys.argv[1] if len(sys.argv) > 1 else 'fire'
FAKE = os.path.join(os.path.dirname(__file__), 'fakefire')
URL = 'http://localhost:8766/index.html'
PEOPLE = {'alice': '18+', 'bob': '18+', 'carol': '18+', 'erin': '18+', 'dev': '13-17', 'frank': '18+', 'george': '18+'}
ok_all = True
def check(cond, what):
    global ok_all
    print(('  PASS ' if cond else '  FAIL ') + what); ok_all &= bool(cond)

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 820})
    if BACK == 'fire':
        ctx.route('https://www.gstatic.com/firebasejs/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(FAKE, r.request.url.rsplit('/', 1)[1])).read()))
    errs = []; pages = {}
    def page(name):
        if name in pages: return pages[name]
        pg = ctx.new_page(); pg.on('pageerror', lambda e, n=name: errs.append(f'{n}: {e}'))
        q = f'?fu={name}' if BACK == 'fire' else f'?mock=1&u={name}'
        pg.goto(URL + q); pg.wait_for_timeout(400)
        if len(pages) == 0:
            seed = {}
            for n, age in PEOPLE.items():
                prof = {'name': n.title(), 'emblem': 'sun', 'realm': 'marathas', 'ageBand': age, 'tutorialDone': True, 'createdAt': 0}
                if age != '18+': prof['consent'] = {'parentUid': 'fb-parent', 'at': 0}
                seed['users/fb-' + n if BACK == 'fire' else n] = prof
            if BACK == 'fire': pg.evaluate("s => localStorage.setItem('fakefs', JSON.stringify(s))", seed)
            else:
                for n, prof in seed.items(): pg.evaluate("([n, p]) => localStorage.setItem('mockbe-profile-u-' + n, JSON.stringify(p))", [n, prof])
            pg.evaluate("localStorage.setItem('swarajya-tutorial-done','1')")
        pg.wait_for_selector('#acSign', timeout=8000); pg.click('#acSign'); pg.wait_for_timeout(700)
        pages[name] = pg; return pg
    st = lambda pg: pg.evaluate("(()=>{const d=MP._debug(); return {code:d.room&&d.room.code, status:d.room&&d.room.status, turnOf:d.room&&d.room.turnOf, me:d.me, ver:d.ver, turn:d.C&&d.C.turn, my:MP.myTurn()}})()")
    modal_text = lambda pg: pg.evaluate("document.getElementById('modal').hidden ? '' : document.getElementById('mbox').innerText")

    print(f'== backend: {BACK}')
    print('1. Create a room through the screens')
    A = page('alice')
    check(A.evaluate('Account.mode') == 'cloud' and A.evaluate('!!Account.profile'), 'Alice signed in with a profile')
    A.click('#mpBtn'); A.wait_for_timeout(200); A.click('#mbox [data-mb="0"]'); A.wait_for_timeout(200)
    A.select_option('#mpMap', 'marathas'); A.select_option('#mpSide', 'S'); A.select_option('#mpSeasons', '16'); A.click('#mbox [data-mb="0"]'); A.wait_for_timeout(1500)
    code = A.evaluate('MP.roomCode()')
    check(bool(code) and 'Invite code' in modal_text(A), f'room created ({code}) and lobby shown')
    if not code: print('   modal says:', modal_text(A)[:300]); print('ERR', errs); sys.exit(1)

    print('2. Friends join with the code and pick sides; taken sides are locked')
    def join_by_code(pg):
        pg.click('#mpBtn'); pg.wait_for_timeout(200); pg.click('[name=mpk][value=join]'); pg.fill('#mpCode', code.lower()); pg.click('#mbox [data-mb="0"]'); pg.wait_for_timeout(1000)
    B = page('bob'); join_by_code(B)
    picks = B.evaluate("[...document.querySelectorAll('[data-pick]')].map(x=>x.dataset.pick)")
    check('S' not in picks and len(picks) >= 3, f'Bob sees the side picker with Alice’s side locked (free: {picks})')
    B.click('[data-pick="A"]'); B.wait_for_timeout(1200)
    check(st(B)['me'] == 'A', 'Bob sits as Bijapur')
    C = page('carol'); join_by_code(C)
    picks = C.evaluate("[...document.querySelectorAll('[data-pick]')].map(x=>x.dataset.pick)")
    check('S' not in picks and 'A' not in picks, f'Carol cannot pick Mewar/Bijapur sides taken by others (free: {picks})')
    C.evaluate(f"MP.join('{code}','A')"); C.wait_for_timeout(1200)
    check(st(C)['me'] is None and 'Choose your side' in modal_text(C), 'forcing a taken side fails and the picker reopens')
    C.click('[data-pick="M"]'); C.wait_for_timeout(1200)
    check(st(C)['me'] == 'M', 'Carol sits as the Mughals')

    print('3. Two players grab the same side at the same moment: only one gets it')
    E = page('erin'); D = page('dev')
    at = int(time.time() * 1000) + 1500
    for pg in (E, D): pg.evaluate(f"setTimeout(()=>MP.join('{code}','D'), {at} - Date.now())")
    A.wait_for_timeout(3500)
    sE, sD = st(E)['me'], st(D)['me']
    check([sE, sD].count('D') == 1, f'exactly one got the Siddis (erin={sE}, dev={sD})')
    loser = E if sE != 'D' else D
    if 'Choose your side' in modal_text(loser): loser.click('[data-pick="E"]'); loser.wait_for_timeout(1200)
    check(st(loser)['me'] == 'E', 'the other picked the English instead')
    seats = A.evaluate("Object.fromEntries(Object.entries(MP._debug().room.seats).map(([k,v])=>[k,v.name]))")
    check(len(set(seats.values())) == len(seats) == 5, f'five players, five different sides: {seats}')

    print('4. In the lobby a player can move to a free side, and nobody can grab a taken one')
    free = loser.evaluate("[...document.querySelectorAll('[data-seat]')].map(b=>b.dataset.seat)")
    if free:
        loser.click(f'[data-seat="{free[0]}"]'); loser.wait_for_timeout(1200)
        seats = A.evaluate("Object.fromEntries(Object.entries(MP._debug().room.seats).map(([k,v])=>[k,v.name]))")
        check(st(loser)['me'] == free[0] and 'E' not in seats, f'moved to {free[0]}; the English are free again: {seats}')
        loser.click('[data-seat="E"]'); loser.wait_for_timeout(1200)
        check(st(loser)['me'] == 'E', 'moved back to the English')
    if BACK == 'fire':
        H = page('frank')
        res = H.evaluate(f"Account.be.updateRoom('{code}', {{'seats.S': {{uid: Account.user.uid, name: 'Frank'}}, members: [...MP._debug().room ? [] : [], 'fb-alice','fb-bob','fb-carol','fb-erin','fb-dev','fb-frank'], joinSeat: 'S'}}).then(()=>'allowed', e=>String(e.message))")
        check('permission' in res.lower(), f'the rules stop an outsider taking Alice’s side by force ({res[:60]})')
        res = H.evaluate(f"(async()=>{{const r=(await Account.be.getRoom('{code}')); return Account.be.updateRoom('{code}', {{'seats.S': {{uid: Account.user.uid, name: 'Frank'}}, members: [...r.members, Account.user.uid], joinSeat: 'S'}}).then(()=>'allowed', e=>String(e.message))}})()")
        check('permission' in res.lower(), f'…even with a correctly formed member list ({res[:60]})')

    print('5. Start and play rounds')
    A.click('#mbox [data-mb="0"]'); A.wait_for_timeout(2500)
    everyone = [A, B, C, E, D]
    check(all(st(pg)['status'] == 'playing' for pg in everyone), 'game started for all five')
    for rnd in range(2):
        for _ in range(6):
            for pg in everyone:
                if pg.evaluate('MP.myTurn()'): pg.click('#endBtn'); pg.wait_for_timeout(1600)
        A.wait_for_timeout(800)
    # real orders on your turn: each one runs the same after-action checks as tapping a button
    acted = 0
    for pg in everyone:
        if pg.evaluate('MP.myTurn()'):
            pg.evaluate("(()=>{ const n = mine()[0]; S.sel = n.id; render(); })()"); pg.wait_for_timeout(300)
            pg.evaluate("after()"); pg.wait_for_timeout(500); acted += 1
            check('Sole master' not in modal_text(pg) and not pg.evaluate('S.over'), 'an order on your turn does not end the online game')
            pg.click('#endBtn'); pg.wait_for_timeout(1600); break
    check(acted == 1, 'one player gave an order on their turn')
    vs = [st(pg) for pg in everyone]
    check(len({(v['ver'], v['turn'], v['turnOf']) for v in vs}) == 1 and vs[0]['turn'] >= 3, f'all five agree on the world (season {vs[0]["turn"]}, version {vs[0]["ver"]})')
    blocked_before = st(B)
    if not B.evaluate('MP.myTurn()'): B.click('#endBtn', force=True); B.wait_for_timeout(400)
    check(st(B)['ver'] == blocked_before['ver'], 'a player cannot end someone else’s turn')
    C.evaluate('MP._say(5)'); A.wait_for_timeout(1500)
    check('Watch your borders' in A.inner_text('#mpMsgs'), 'preset message reaches other players')

    print('6. A player leaves; a bot takes the seat')
    B.click('[data-pop="menu"]'); B.wait_for_timeout(200); B.click('[data-m="mpleave"]'); B.wait_for_timeout(200); B.click('#mbox [data-mb="0"]'); B.wait_for_timeout(1500)
    seat = A.evaluate("MP._debug().room.seats.A")
    check(seat.get('bot') and seat.get('left'), 'Bob’s seat is now a bot')
    for _ in range(80):
        if A.evaluate("MP._debug().room.status") == 'over': break
        for pg in [A, C, E, D]:
            if pg.evaluate('MP.myTurn()'): pg.click('#endBtn'); pg.wait_for_timeout(1200)
        A.wait_for_timeout(700)
    r = A.evaluate("(()=>{const r=MP._debug().room; return {status:r.status, winner:r.winner, reason:r.reason}})()")
    check(r['status'] == 'over', f'game ran to the end with the bot: {r}, season {st(A)["turn"]}')
    check('Main menu' in modal_text(C) or 'won' in modal_text(C).lower(), 'everyone sees the end-of-game screen')

    print('7. Random players (adults) and the under-18 rule')
    Fk = page('frank'); Fk.evaluate("MP.random('live')"); Fk.wait_for_timeout(1500)
    fcode = Fk.evaluate('MP.roomCode()')
    check(bool(fcode) and Fk.evaluate("MP._debug().room.open") is True, f'Frank found no open room and opened one ({fcode})')
    G = page('george'); G.evaluate("MP.random('live')"); G.wait_for_timeout(1500)
    check('Choose your side' in modal_text(G), 'George found Frank’s room and is asked to pick a side')
    G.click('[data-pick]'); G.wait_for_timeout(1200)
    check(G.evaluate('MP.roomCode()') == fcode and st(G)['me'] is not None, 'George joined Frank’s open room')
    Dv = page('dev'); Dv.evaluate("MP.detach(); closeM(); goHome()"); Dv.wait_for_timeout(300); Dv.click('#mpBtn'); Dv.wait_for_timeout(200)
    check(Dv.evaluate("document.querySelector('[name=mpk][value=random]').disabled"), 'random players is disabled for Dev (13 to 17)')
    Dv.evaluate("closeM()"); Dv.evaluate(f"MP.join('{fcode}')"); Dv.wait_for_timeout(1000)
    check('for adults' in modal_text(Dv), 'Dev cannot join an open adult room even with its code')

    print('8. Take-turns-any-time game: a bot plays when time runs out')
    Fk.evaluate("MP.detach(); goHome()"); G.evaluate("MP.detach(); goHome()")
    Fk.evaluate("closeM()"); acode = Fk.evaluate("MP._create({map:'mewar',side:'S',pace:'async',diff:1,world:'open',seasons:10,turnSec:120,turnHours:12,open:false})"); Fk.wait_for_timeout(1200)
    G.evaluate("closeM()"); G.evaluate(f"MP.join('{acode}','M')"); G.wait_for_timeout(1200)
    Fk.evaluate("MP._start(false)"); Fk.wait_for_timeout(2000)
    check(st(Fk)['turnOf'] == 'S' and st(G)['status'] == 'playing', 'async game started, Frank to play')
    Fk.evaluate("MP.detach()")  # Frank goes away
    if BACK == 'fire': G.evaluate(f"(()=>{{const db=JSON.parse(localStorage.getItem('fakefs')); db['rooms/{acode}'].deadline=Date.now()-60000; localStorage.setItem('fakefs', JSON.stringify(db));}})()")
    else: G.evaluate(f"(()=>{{const r=JSON.parse(localStorage.getItem('mockbe-rooms')); r['{acode}'].deadline=Date.now()-60000; localStorage.setItem('mockbe-rooms', JSON.stringify(r));}})()")
    G.wait_for_timeout(5000)
    seatS = G.evaluate("MP._debug().room.seats.S")
    check(st(G)['turnOf'] == 'M' and seatS.get('miss') == 1 and not seatS.get('bot'), f'a bot played Frank’s late turn; Frank keeps his seat (miss {seatS.get("miss")})')

    print('ERRORS:', errs[:8] if errs else 'none')
    print('RESULT:', 'ALL PASS' if ok_all and not errs else 'SOME FAILURES')
    b.close()
    sys.exit(0 if ok_all and not errs else 1)

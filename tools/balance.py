#!/usr/bin/env python3
"""Balance trials: run the passive, aggressive and smart bots on every map, difficulty and game type.
Needs Playwright and the game served at http://localhost:8766. Usage: python3 tools/balance.py [seasons] [seeds] [maps]"""
import json, sys, os
from playwright.sync_api import sync_playwright
SEASONS = int(sys.argv[1]) if len(sys.argv) > 1 else 60
SEEDS = int(sys.argv[2]) if len(sys.argv) > 2 else 3
MAPS = sys.argv[3].split(',') if len(sys.argv) > 3 else ['marathas', 'mewar', 'cholas', 'india1707', 'asia1526', 'world1750']
DIFFS = ['Easy', 'Normal', 'Hard', 'Brutal']
BOTJS = open(os.path.join(os.path.dirname(__file__), '..', 'js', 'bots.js')).read()
rows = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8766/index.html'); pg.wait_for_timeout(400)
    if not pg.evaluate('typeof runTrial === "function"'): pg.add_script_tag(content=BOTJS)
    for m in MAPS:
        for world in ['story', 'open']:
            for d in range(4):
                for bot in ['passive', 'aggressive', 'smart']:
                    rs = [pg.evaluate('a => runTrial(a)', {'map': m, 'diff': d, 'world': world, 'bot': bot, 'seed': s + 1, 'seasons': SEASONS}) for s in range(SEEDS)]
                    win = sum(1 for r in rs if r['goalTurn']) / len(rs); lost = sum(1 for r in rs if r['lostTurn']) / len(rs)
                    gt = [r['goalTurn'] for r in rs if r['goalTurn']]; avgf = sum(r['forts'] for r in rs) / len(rs)
                    rows.append({'map': m, 'world': world, 'diff': DIFFS[d], 'bot': bot, 'win': win, 'lost': lost, 'goalTurn': round(sum(gt) / len(gt)) if gt else None, 'forts': round(avgf, 1), 'goal': rs[0]['goal']})
                    r = rows[-1]; print(f"{m:10} {world:5} {r['diff']:6} {bot:10} win {win:.0%} lost {lost:.0%} goal@{r['goalTurn']} forts {r['forts']}/{r['goal']}", flush=True)
    json.dump(rows, open('/tmp/balance.json', 'w'))
    print('ERR', errs[:3]); b.close()

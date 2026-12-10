#!/usr/bin/env python3
"""Quick difficulty tuner: smart-bot win and loss rates for one map, with trial adjustments applied in the page.
Usage: python3 tools/tune.py MAP WORLD 'ADJ_JSON' [seeds] [bots]
  WORLD: story or open.  ADJ_JSON: {"0": {"army": 1}, "2": {"army": 1.3, "opp": 0.2}} keyed by level 0-3.
  The adjustment replaces the map's entry in js/scenarios/tuning.js for this run only."""
import json, os, sys
from playwright.sync_api import sync_playwright
M, W, ADJ = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
SEEDS = int(sys.argv[4]) if len(sys.argv) > 4 else 6
BOTS = sys.argv[5].split(',') if len(sys.argv) > 5 else ['smart']
BOTJS = open(os.path.join(os.path.dirname(__file__), '..', 'js', 'bots.js')).read()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8766/index.html'); pg.wait_for_timeout(400)
    if not pg.evaluate('typeof runTrial === "function"'): pg.add_script_tag(content=BOTJS)
    pg.evaluate("([m, w, adj]) => { const t = SCEN[m].diffAdj = Object.assign({}, SCEN[m].diffAdj || {}); t[w] = Object.fromEntries(Object.entries(adj).map(([k, v]) => [+k, v])); }", [M, W, ADJ])
    out = []
    for bot in BOTS:
        for d in range(4):
            rs = [pg.evaluate('a => runTrial(a)', {'map': M, 'diff': d, 'world': W, 'bot': bot, 'seed': s + 101, 'seasons': 60}) for s in range(SEEDS)]
            win = sum(1 for r in rs if r['goalTurn']) / SEEDS; lost = sum(1 for r in rs if r['lostTurn']) / SEEDS
            gt = [r['goalTurn'] for r in rs if r['goalTurn']]
            out.append(f"{['E','N','H','B'][d]} {win:.0%}/{lost:.0%}" + (f"@{round(sum(gt)/len(gt))}" if gt else ''))
        print(f"{M} {W} {bot}: " + '  '.join(out[-4:]), flush=True)
    if errs: print('ERR', errs[:3])

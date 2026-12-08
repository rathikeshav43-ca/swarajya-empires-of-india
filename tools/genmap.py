#!/usr/bin/env python3
"""Build a Swarajya scenario file from a compact map spec written in latitude/longitude.

Usage:  python3 tools/genmap.py tools/maps/india1707.py
The spec module defines SPEC (see tools/maps/*.py). The script projects everything onto the
map, works out roads (Gabriel graph over land) and sea lanes (between coastal provinces),
flags coastal provinces, checks spacing and connectivity, and writes js/scenarios/<id>.js.
"""
import importlib.util, json, math, sys, os

def load(path):
    spec = importlib.util.spec_from_file_location('m', path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m.SPEC

def build(S):
    lon0, lon1, lat0, lat1 = S['bounds']; k = S['k']; cx = k * math.cos(math.radians(S.get('latc', (lat0 + lat1) / 2)))
    P = lambda lat, lon: (round((lon - lon0) * cx, 1), round((lat1 - lat) * k, 1))
    W, H = round((lon1 - lon0) * cx), round((lat1 - lat0) * k)
    land = [[P(*p) for p in poly] for poly in S['polys']]
    seas = [[P(*p) for p in poly] for poly in S.get('seas', [])]
    def inpoly(x, y, poly):
        c = False; n = len(poly)
        for i in range(n):
            x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1: c = not c
        return c
    def onland(x, y): return any(inpoly(x, y, p) for p in land) and not any(inpoly(x, y, p) for p in seas)
    # nodes
    nodes, init, res, start = {}, {}, {}, {}
    for nd in S['nodes']:
        nid, name, lat, lon, t, o, g, w = nd[:8]; info = nd[8] if len(nd) > 8 else ''; r = nd[9] if len(nd) > 9 else {}
        x, y = P(lat, lon)
        if not onland(x, y): print(f'  ! {nid} lies in the sea at ({lat},{lon})')
        coast = any(not onland(x + 16 * math.cos(a / 8 * math.pi), y + 16 * math.sin(a / 8 * math.pi)) for a in range(16))
        e = {'n': name, 'x': x, 'y': y}
        if t: e['t'] = t
        if coast or t == 's' or nid in S.get('coastIds', []): e['coast'] = 1
        if info: e['i'] = info
        nodes[nid] = e; init[nid] = [o, g, w]
        if r: res[nid] = r
    for nid, u in S.get('start', {}).items(): start[nid] = u
    ids = list(nodes)
    # spacing
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            d = math.dist((nodes[a]['x'], nodes[a]['y']), (nodes[b]['x'], nodes[b]['y']))
            if d < S.get('minGap', 42): print(f'  ! {a} and {b} are only {d:.0f} apart')
    def frac_land(a, b, n=14):
        (x1, y1), (x2, y2) = (nodes[a]['x'], nodes[a]['y']), (nodes[b]['x'], nodes[b]['y'])
        return sum(onland(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n) for i in range(1, n)) / (n - 1)
    def gabriel(cands):
        out = []
        for a, b in cands:
            (x1, y1), (x2, y2) = (nodes[a]['x'], nodes[a]['y']), (nodes[b]['x'], nodes[b]['y'])
            mx, my, r2 = (x1 + x2) / 2, (y1 + y2) / 2, ((x1 - x2) ** 2 + (y1 - y2) ** 2) / 4
            if all(c in (a, b) or (nodes[c]['x'] - mx) ** 2 + (nodes[c]['y'] - my) ** 2 > r2 * S.get('gabriel', 1.0) for c in ids): out.append((a, b))
        return out
    dist = lambda a, b: math.dist((nodes[a]['x'], nodes[a]['y']), (nodes[b]['x'], nodes[b]['y']))
    pairs = [(a, b) for i, a in enumerate(ids) for b in ids[i + 1:]]
    roads = [(a, b) for a, b in gabriel([p for p in pairs if dist(*p) <= S['maxRoad']]) if frac_land(a, b) >= .86]
    rs = {tuple(sorted(p)) for p in roads}
    for a, b in S.get('noRoad', []): rs.discard(tuple(sorted((a, b))))
    for a, b in S.get('addRoad', []): rs.add(tuple(sorted((a, b))))
    coastal = [i for i in ids if nodes[i].get('coast')]
    cp = [(a, b) for i, a in enumerate(coastal) for b in coastal[i + 1:] if dist(a, b) <= S['maxSea'] and tuple(sorted((a, b))) not in rs and frac_land(a, b) < .86]
    old = ids; ids = coastal  # Gabriel among coastal provinces only
    lanes = {tuple(sorted(p)) for p in gabriel(cp)}
    ids = old
    for a, b in S.get('noSea', []): lanes.discard(tuple(sorted((a, b))))
    for a, b in S.get('addSea', []): lanes.add(tuple(sorted((a, b))))
    # connectivity report
    adj = {i: set() for i in ids}
    for a, b in list(rs) + list(lanes): adj[a].add(b); adj[b].add(a)
    seen, comps = set(), []
    for i in ids:
        if i in seen: continue
        st, comp = [i], []
        while st:
            x = st.pop()
            if x in seen: continue
            seen.add(x); comp.append(x); st.extend(adj[x] - seen)
        comps.append(comp)
    if len(comps) > 1: print('  ! not connected:', [c if len(c) < 6 else c[:3] + ['...'] for c in comps])
    for i in ids:
        if not adj[i]: print(f'  ! {i} has no roads or sea lanes')
    # art
    f = lambda pts: ' '.join(f'{"M" if j == 0 else "L"}{x} {y}' for j, (x, y) in enumerate(pts))
    bg = [f'<rect width="{W}" height="{H}" class="sea"/>']
    bg += [f'<path class="land" d="{f(p)}Z"/>' for p in land]
    bg += [f'<path class="sea" d="{f(p)}Z"/>' for p in seas]
    bg += [f'<path class="coast" d="{f(p)}Z"/>' for p in land + seas]
    smooth = lambda pts: 'M' + ' '.join(f'{x} {y}' for x, y in pts[:1]) + ''.join(f' L{x} {y}' for x, y in pts[1:])
    bg += [f'<path class="river" d="{smooth([P(*p) for p in r])}"/>' for r in S.get('rivers', [])]
    bg += [f'<path class="ridge" d="{smooth([P(*p) for p in r])}"/>' for r in S.get('ridges', [])]
    for lb in S.get('labels', []):
        txt, lat, lon, cls = lb[:4]; rot = lb[4] if len(lb) > 4 else 0; x, y = P(lat, lon)
        bg.append(f'<text class="{cls}" transform="translate({x} {y}) rotate({rot})">{txt}</text>' if rot else f'<text class="{cls}" x="{x}" y="{y}">{txt}</text>')
    out = {k: v for k, v in S.items() if k not in ('bounds', 'k', 'latc', 'polys', 'seas', 'rivers', 'ridges', 'labels', 'nodes', 'start', 'maxRoad', 'maxSea', 'minGap', 'noRoad', 'addRoad', 'noSea', 'addSea', 'gabriel', 'res', 'coastIds')}
    out.update({'view': [0, 0, W, H], 'bg': '\n'.join(bg), 'nodes': nodes, 'roads': sorted(map(list, rs)), 'seaLanes': sorted(map(list, lanes)), 'init': init, 'start': start, 'res': res})
    print(f"  {S['id']}: {len(nodes)} provinces, {len(rs)} roads, {len(lanes)} sea lanes, map {W}x{H}")
    return out

if __name__ == '__main__':
    for path in sys.argv[1:]:
        S = load(path); out = build(S)
        dst = os.path.join(os.path.dirname(__file__), '..', 'js', 'scenarios', S['id'] + '.js')
        with open(dst, 'w') as fh:
            fh.write(f"/* Scenario: {S['title']}. Generated by tools/genmap.py from {os.path.relpath(path, os.path.dirname(dst))}; edit the spec, not this file. */\n")
            fh.write("window.SCEN = window.SCEN || {};\n")
            fh.write(f"SCEN.{S['id']} = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")

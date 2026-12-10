/* Per-map difficulty adjustments, so every map plays at the intended level of difficulty.
   For each game type (story, open) and level (Easy, Normal, Hard, Brutal):
     army: multiplies the level's army size     opp: added to the level's "strong neighbour" pressure
     ang:  multiplies how fast rivals anger      th:  lowers the anger thresholds for war by this many points
   Tuned with tools/tune.py against the three original maps (see tools/balance-latest.txt). Missing = no change. */
'use strict';
const TUNING = {
  asia1526: {
    story: { 0: { army: 1.3 }, 1: { army: 2.0, opp: .5, ang: 1.7, th: 16 }, 2: { army: 1.95, opp: .6, ang: 1.3, th: 8 }, 3: { army: 1.6, opp: .8, ang: 1.3, th: 5 } },
    open: { 0: { army: 1.2 }, 1: { army: 1.6, opp: .3 }, 2: { army: 2.1, opp: .6, ang: 1.2 }, 3: { army: 1.75, opp: .7, ang: 1.2 } }
  },
  india1707: {
    story: { 2: { army: .82, ang: .9, th: -6 } },
    open: { 0: { army: 1.2 }, 1: { army: 1.6, opp: .3 }, 2: { army: 2.0, opp: .6, ang: 1.2 }, 3: { army: 1.5, opp: .5, ang: 1.15 } }
  },
  world1750: {
    story: { 1: { army: 1.12, ang: 1.25, th: 6 }, 2: { army: 1.25, opp: .1, ang: 1.15, th: 4.5 } },
    open: { 2: { army: 1.5, opp: .4 }, 3: { army: 1.15 } }
  }
};
for (const [m, t] of Object.entries(TUNING)) if (SCEN[m]) SCEN[m].diffAdj = t;

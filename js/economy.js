/* Resources, regional production and the open market.
   Every fort yields a little wood and stone; iron, horses and saltpetre come from specific regions
   (scenario field `res`). Output scales with fort morale and technology. Market prices follow the
   supply offered by powers you are not at war with, plus the pressure of your own trading. */
'use strict';
const RES = {
  wood: { n: 'Wood', base: 3, c: '#a4794a' },
  stone: { n: 'Stone', base: 4, c: '#a9a59a' },
  iron: { n: 'Iron', base: 9, c: '#7f93a8' },
  horses: { n: 'Horses', base: 8, c: '#c49a5a' },
  saltpetre: { n: 'Saltpetre', base: 10, c: '#d8d2c4' },
  grain: { n: 'Grain', base: 1.2, c: '#d6b84a' }
};
const GOODS = ['wood', 'stone', 'iron', 'horses', 'saltpetre'];
const BASIC = { wood: 1, stone: 1 };
const morF = m => clamp(.5 + (m ?? 60) / 120, .5, 1.34);
const techF = r => ({ wood: has('forestry') ? 1.5 : 1, stone: has('mining') ? 1.5 : 1, iron: has('mining') ? 1.5 : 1, horses: has('stud') ? 1.5 : 1, saltpetre: has('powder') ? 1.5 : 1 }[r] || 1);
function nodeRes(id) {
  const out = { ...BASIC }, sp = (SC.res && SC.res[id]) || {};
  for (const [k, v] of Object.entries(sp)) out[k] = (out[k] || 0) + v;
  if (!F[id].t) out.stone = (out.stone || 0) + 1;
  if (F[id].t === 's') out.wood = (out.wood || 0) + 1;
  return out;
}
const special = id => Object.keys((SC.res && SC.res[id]) || {});
/* producer buildings: anyone can build them, the right region makes them much better */
const PRODB = { quarry: ['stone', 2, 2], mine: ['iron', 1, 2], studfarm: ['horses', 1.5, 2], nitre: ['saltpetre', 1, 2] };
function bldYield(id, r) {
  const n = S.nodes[id]; let v = 0;
  for (const [k, [res, base, bonus]] of Object.entries(PRODB)) if (res === r) v += (n.lv[k] || 0) * (base + (special(id).includes(r) ? bonus : 0));
  return v;
}
/* what one of your forts yields per season, before the kingdom totals */
function fortYield(id) {
  const n = S.nodes[id], f = morF(n.mor), raw = nodeRes(id), out = {};
  for (const r of GOODS) out[r] = ((raw[r] || 0) + bldYield(id, r)) * f * techF(r);
  return out;
}
function resIncome() { const t = {}; GOODS.forEach(r => t[r] = 0); for (const k of mine()) { if (S.nodes[k].remit === S.turn) continue; const y = fortYield(k); GOODS.forEach(r => t[r] += y[r]); } return t; }
function produce() {
  const t = resIncome(); S.resAcc = S.resAcc || {};
  for (const r of GOODS) { const v = t[r] + (S.resAcc[r] || 0), whole = Math.floor(v); S.res[r] = (S.res[r] || 0) + whole; S.resAcc[r] = v - whole; }
}

/* ---------- costs ---------- */
const UCOST = { inf: { hon: 20 }, arc: { hon: 20, wood: 6 }, cav: { hon: 25, horses: 5 }, ele: { hon: 70 }, gun: { hon: 40, iron: 10, saltpetre: 6 } };
const BCOST = {
  walls: [{ hon: 40, stone: 10 }, { hon: 70, stone: 20 }, { hon: 110, stone: 35 }],
  fields: [{ hon: 30, wood: 5 }, { hon: 55, wood: 10 }, { hon: 85, wood: 15 }],
  market: [{ hon: 40, wood: 10 }, { hon: 80, wood: 20, stone: 10 }],
  barracks: [{ hon: 45, wood: 10, stone: 5 }, { hon: 90, wood: 15, stone: 15 }],
  watch: [{ hon: 35, wood: 10 }],
  dock: [{ hon: 60, wood: 25 }, { hon: 100, wood: 40 }],
  studfarm: [{ hon: 45, wood: 12, grain: 20 }, { hon: 80, wood: 18, grain: 40 }],
  quarry: [{ hon: 30, wood: 8 }, { hon: 60, wood: 14 }],
  mine: [{ hon: 50, wood: 12, stone: 6 }, { hon: 90, wood: 18, stone: 12 }],
  nitre: [{ hon: 55, wood: 10, stone: 6 }, { hon: 95, wood: 16, stone: 12 }]
};
function unitCost(k) { const c = { ...UCOST[k] }; if (k === 'ele' && has('mahouts')) c.hon = 56; return c; }
function buildCost(k, L) { const c = { ...(BCOST[k] || [])[L] }; if (k === 'walls' && has('engineers')) { c.hon = Math.round(c.hon * .7); c.stone = Math.round(c.stone * .7); } return c; }
const have = r => r === 'hon' ? S.gold : r === 'grain' ? S.grain : (S.res[r] || 0);
const canPay = c => Object.entries(c).every(([r, v]) => have(r) >= v);
function pay(c) { for (const [r, v] of Object.entries(c)) { if (r === 'hon') S.gold -= v; else if (r === 'grain') S.grain -= v; else S.res[r] -= v; } }
const costTxt = c => Object.entries(c).map(([r, v]) => `${v} ${r === 'hon' ? 'hon' : RES[r].n.toLowerCase()}`).join(' + ');
const missing = c => Object.entries(c).filter(([r, v]) => have(r) < v).map(([r]) => r === 'hon' ? 'hon' : RES[r].n.toLowerCase());

/* ---------- market ---------- */
const partners = () => powers().filter(f => alive(f) && S.anger[f] < TH0());
function supplyOf(r) {
  let s = 0; const ok = new Set(partners().map(f => f === 'L' ? 'N' : f));
  for (const [id, n] of Object.entries(S.nodes)) { if (n.o === 'S' || !ok.has(n.o)) continue; s += r === 'grain' ? 3 : (nodeRes(id)[r] || 0); }
  if (SC.tradePower && ok.has(SC.tradePower)) s += r === 'grain' ? 4 : 3;
  return s;
}
function marketRef() { const ref = {}; for (const r of Object.keys(RES)) { let s = 0; for (const [id, n] of Object.entries(S.nodes)) if (n.o !== 'S') s += r === 'grain' ? 3 : (nodeRes(id)[r] || 0); ref[r] = s; } return ref; }
const spread = () => partners().filter(f => f !== 'L').length >= 2 ? .12 : .22;
function midPrice(r) { const sup = supplyOf(r), ref = S.mref[r] || 1; return RES[r].base * clamp((ref + 4) / (sup + 4), .6, 3.5) * (1 + (S.press[r] || 0)); }
const buyPrice = r => +(midPrice(r) * (1 + spread())).toFixed(1);
const sellPrice = r => +(midPrice(r) * (1 - spread())).toFixed(1);
const canBuy = r => partners().length > 0 && supplyOf(r) > 0;
const canSell = () => partners().length > 0;
const suppliers = r => partners().filter(f => Object.entries(S.nodes).some(([id, n]) => n.o === (f === 'L' ? 'N' : f) && (r === 'grain' || (nodeRes(id)[r] || 0) > 0)) || (f === SC.tradePower));
function trade(r, qty, side) {
  if (side === 'buy') { if (!canBuy(r)) return false; const cost = Math.ceil(buyPrice(r) * qty); if (S.gold < cost) return false; S.gold -= cost; if (r === 'grain') S.grain += qty; else S.res[r] += qty; S.press[r] = clamp((S.press[r] || 0) + qty / 60, -.5, 2); log(`Bought ${qty} ${RES[r].n.toLowerCase()} for ${cost} hon.`); }
  else { if (!canSell() || have(r) < qty) return false; const got = Math.floor(sellPrice(r) * qty); if (r === 'grain') S.grain -= qty; else S.res[r] -= qty; S.gold += got; S.press[r] = clamp((S.press[r] || 0) - qty / 60, -.5, 2); log(`Sold ${qty} ${RES[r].n.toLowerCase()} for ${got} hon.`); }
  return true;
}
function placeOrder(side, r, qty, limit) {
  if (side === 'buy') { const hold = Math.ceil(limit * qty); if (S.gold < hold) return false; S.gold -= hold; S.orders.push({ id: S.aid++, side, r, qty, limit, hold, until: S.turn + 4 }); }
  else { if (have(r) < qty) return false; if (r === 'grain') S.grain -= qty; else S.res[r] -= qty; S.orders.push({ id: S.aid++, side, r, qty, limit, until: S.turn + 4 }); }
  log(`Order placed: ${side} ${qty} ${RES[r].n.toLowerCase()} at ${side === 'buy' ? 'up to' : 'at least'} ${limit} hon each.`); return true;
}
function cancelOrder(id, why) {
  const o = S.orders.find(x => x.id === id); if (!o) return; S.orders = S.orders.filter(x => x !== o);
  if (o.side === 'buy') S.gold += o.hold; else if (o.r === 'grain') S.grain += o.qty; else S.res[o.r] += o.qty;
  if (why) log(`Order to ${o.side} ${o.qty} ${RES[o.r].n.toLowerCase()} ${why}; goods or hon returned.`);
}
function processOrders() {
  for (const o of [...S.orders]) {
    if (o.side === 'buy' && canBuy(o.r) && buyPrice(o.r) <= o.limit) { const cost = Math.ceil(buyPrice(o.r) * o.qty); S.gold += o.hold - cost; if (o.r === 'grain') S.grain += o.qty; else S.res[o.r] += o.qty; S.press[o.r] = clamp((S.press[o.r] || 0) + o.qty / 60, -.5, 2); S.orders = S.orders.filter(x => x !== o); log(`Order filled: bought ${o.qty} ${RES[o.r].n.toLowerCase()} for ${cost} hon.`, 'g'); continue; }
    if (o.side === 'sell' && canSell() && sellPrice(o.r) >= o.limit) { const got = Math.floor(sellPrice(o.r) * o.qty); S.gold += got; S.press[o.r] = clamp((S.press[o.r] || 0) - o.qty / 60, -.5, 2); S.orders = S.orders.filter(x => x !== o); log(`Order filled: sold ${o.qty} ${RES[o.r].n.toLowerCase()} for ${got} hon.`, 'g'); continue; }
    if (o.until <= S.turn) cancelOrder(o.id, 'expired');
  }
}
function marketSeason() {
  S.lastPrice = {}; for (const r of Object.keys(RES)) S.lastPrice[r] = +midPrice(r).toFixed(1);
  for (const r of Object.keys(RES)) S.press[r] = (S.press[r] || 0) * .7 + rnd(-.06, .06) + (S.armies.length && (r === 'iron' || r === 'horses' || r === 'saltpetre') ? .03 : 0);
  processOrders();
}
function initEconomy() {
  S.res = S.res || { wood: 30, stone: 30, iron: 5, horses: 10, saltpetre: 0 };
  S.press = S.press || {}; S.orders = S.orders || []; S.mref = S.mref || marketRef();
  for (const n of Object.values(S.nodes)) { for (const k of ['studfarm', 'quarry', 'mine', 'nitre']) if (n.lv[k] === undefined) n.lv[k] = 0; if (n.lv.workshop) { n.lv.mine = Math.max(n.lv.mine, n.lv.workshop); } delete n.lv.workshop; }
}

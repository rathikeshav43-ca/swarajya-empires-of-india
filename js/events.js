/* Random events and ruler's dilemmas. {A} {M} {D} {E} {L} {ruler} are replaced by the scenario's names. */
'use strict';
const KIND = { eco: 'Economy', jus: 'Justice', soc: 'Society', mil: 'Military', dip: 'Diplomacy' };
const lo = v => { S.loy = clamp(S.loy + v, has('courts') && v < 0 ? 20 : 0, 100); };
const someFort = () => pick(mine());
const EVENTS = [
  { k: 'eco', title: 'A failed monsoon', text: 'The rains came late and thin. The granaries will run short.', ch: [
    { l: 'Buy grain from distant traders', d: '−40 hon, +30 grain', f: () => { S.gold = Math.max(0, S.gold - 40); S.grain += 30; return 'Carts of grain arrive from afar.'; } },
    { l: 'Tighten belts', d: '−25 grain, −8 loyalty', f: () => { S.grain = Math.max(0, S.grain - 25); lo(-8); return 'The villages grumble through a hungry season.'; } }] },
  { k: 'eco', title: 'A bumper harvest', text: 'Green fields as far as the eye can see.', ch: [
    { l: 'Fill the granaries', d: '+40 grain', f: () => { S.grain += 40; return 'The stores are full.'; } },
    { l: 'Sell the surplus', d: '+50 hon', f: () => { S.gold += 50; return 'Merchants pay well.'; } }] },
  { k: 'eco', title: 'Debasing the coinage', text: 'Your treasurer proposes mixing more base metal into the coins. It would stretch the treasury, for a while.', ch: [
    { l: 'Debase the coins', d: '+70 hon now, −10 loyalty, fort morale −5', f: () => { S.gold += 70; lo(-10); mine().forEach(k => S.nodes[k].mor = Math.max(0, S.nodes[k].mor - 5)); return 'Prices rise in every market.'; } },
    { l: 'Keep the coin honest', d: '+3 loyalty', f: () => { lo(3); return 'Your coin keeps its good name.'; } }] },
  { k: 'eco', title: 'A moneylender’s offer', text: 'A rich banker offers a large loan for your wars, to be repaid with interest.', ch: [
    { l: 'Borrow 100 hon', d: '+100 hon now, −12 hon a season for 10 seasons', f: () => { S.gold += 100; S.debt = (S.debt || 0) + 10; return 'The war chest is full. Repayments start next season.'; } },
    { l: 'Decline', d: 'No change', f: () => 'The banker bows and leaves.' }] },
  { k: 'eco', title: 'A merchant caravan', cond: () => true, text: 'Traders ask for safe passage through your lands.', ch: [
    { l: 'Escort them', d: '+35 hon, chiefs calmer', f: () => { S.gold += 35; anger('L', -4); return 'The caravan pays well.'; } },
    { l: 'Tax them heavily', d: '+70 hon, trade partners angrier', f: () => { S.gold += 70; if (SC.tradePower) anger(SC.tradePower, 10); anger('L', 4); return 'Rich pickings, but traders will remember.'; } }] },
  { k: 'jus', title: 'The soldier who looted', text: 'A decorated cavalry officer is accused of stealing grain and cattle from a village. The villagers are at your gate.', ch: [
    { l: 'Punish him publicly; repay the village', d: '+8 loyalty, −5 cavalry, −15 hon', f: () => { lo(8); const k = mine().sort((a, b) => S.nodes[b].u.cav - S.nodes[a].u.cav)[0]; S.nodes[k].u.cav = Math.max(0, S.nodes[k].u.cav - 5); S.gold = Math.max(0, S.gold - 15); return 'Even heroes answer for the poor here. Some horsemen resent it.'; } },
    { l: 'Quietly fine him', d: '+15 hon, −6 loyalty', f: () => { S.gold += 15; lo(-6); return 'The army is content. The villagers are not.'; } }] },
  { k: 'jus', title: 'A land dispute', text: 'Two powerful families claim the same village. One is an old ally; the other has documents that look genuine.', ch: [
    { l: 'Let the village court judge by the records', d: '{L} anger −5, +4 loyalty', f: () => { S.anger.L = Math.max(0, S.anger.L - 5); lo(4); return 'The court rules by the documents. Others learn to trust your justice.'; } },
    { l: 'Favour your old ally', d: '{L} anger +8, −4 loyalty, +10 infantry', f: () => { anger('L', 8); lo(-4); const k = someFort(); addTroops(S.nodes[k], { inf: 10 }); return 'Your ally sends men in gratitude. The other family spreads stories of injustice.'; } }] },
  { k: 'jus', title: 'A captured enemy commander', cond: () => (SC.landPowers || []).some(alive), text: 'A senior enemy officer is your prisoner. His family offers a ransom; your generals want him executed as a warning.', ch: [
    { l: 'Accept the ransom', d: '+60 hon', f: () => { S.gold += 60; return 'He goes home, richer in gratitude than in loyalty.'; } },
    { l: 'Release him freely', d: 'All rival powers −8 anger', f: () => { (SC.landPowers || []).forEach(f => { if (alive(f)) S.anger[f] = Math.max(0, S.anger[f] - 8); }); return 'Enemy courts talk of your generosity.'; } },
    { l: 'Execute him', d: '+5 loyalty, rival powers +10 anger', f: () => { lo(5); (SC.landPowers || []).forEach(f => anger(f, 10)); return 'Your soldiers are grimly satisfied. Enemy courts call you a savage.'; } }] },
  { k: 'soc', title: 'Refugees from the plains', text: 'Families fleeing war have reached your lands. They need food and land.', ch: [
    { l: 'Settle them on new land', d: '−30 grain, new fields at a fort, +5 loyalty', f: () => { S.grain = Math.max(0, S.grain - 30); const ks = mine().filter(k => S.nodes[k].lv.fields < 3); if (ks.length) S.nodes[pick(ks)].lv.fields++; lo(5); return 'In a few seasons the newcomers plough their own fields.'; } },
    { l: 'Turn them away', d: '−6 loyalty', f: () => { lo(-6); return 'They move on. Your own people are troubled.'; } }] },
  { k: 'soc', title: 'Endowments for every faith', text: 'Temples, mosques and shrines received grants under the old rulers. Your treasurer suggests cutting them to pay the army.', ch: [
    { l: 'Keep every endowment', d: '−25 hon, +8 loyalty, fort morale +5', f: () => { S.gold = Math.max(0, S.gold - 25); lo(8); mine().forEach(k => S.nodes[k].mor = Math.min(100, S.nodes[k].mor + 5)); return 'People of every faith see a ruler who protects them all.'; } },
    { l: 'Cut them', d: '+40 hon, −10 loyalty, fort morale −8', f: () => { S.gold += 40; lo(-10); mine().forEach(k => S.nodes[k].mor = Math.max(0, S.nodes[k].mor - 8)); return 'The treasury breathes. The streets murmur.'; } }] },
  { k: 'soc', title: 'A cattle plague', text: 'Disease is killing plough bullocks across the villages.', ch: [
    { l: 'Buy bullocks for the farmers on credit', d: '−40 hon, +3 loyalty', f: () => { S.gold = Math.max(0, S.gold - 40); lo(3); return 'Ploughing continues.'; } },
    { l: 'Let the villages manage', d: '−30 grain, −4 loyalty', f: () => { S.grain = Math.max(0, S.grain - 30); lo(-4); return 'Fields lie half-ploughed this season.'; } }] },
  { k: 'soc', title: 'Festival season', text: 'The villages ask for a great festival.', ch: [
    { l: 'Fund it generously', d: '−30 hon, +12 loyalty', f: () => { S.gold = Math.max(0, S.gold - 30); lo(12); return 'Drums, lamps and feasting for days.'; } },
    { l: 'A modest one', d: '+4 loyalty', f: () => { lo(4); return 'A quiet celebration.'; } }] },
  { k: 'soc', title: 'Fever in the camps', text: 'Sickness spreads through the crowded forts.', ch: [
    { l: 'Pay for physicians', d: '−35 hon', f: () => { S.gold = Math.max(0, S.gold - 35); return 'The fever passes quickly.'; } },
    { l: 'Let it run its course', d: 'Troops everywhere lose health', f: () => { troopNodes().forEach(k => { const n = S.nodes[k]; UN.forEach(x => n.hp[x.k] = Math.max(30, n.hp[x.k] - 25)); }); return 'Many men lie sick for weeks.'; } }] },
  { k: 'mil', title: 'Veterans demand land', text: 'Old soldiers want hereditary land grants for their service.', ch: [
    { l: 'Pay cash salaries instead', d: '−35 hon, {L} anger +5', f: () => { S.gold = Math.max(0, S.gold - 35); anger('L', 5); return 'Soldiers stay loyal to the state, not to a landlord.'; } },
    { l: 'Grant them hereditary lands', d: '+6 loyalty, −5% hon every season from now on', f: () => { lo(6); S.leak = (S.leak || 0) + .05; return 'The veterans are happy. Their sons will expect the same.'; } }] },
  { k: 'mil', title: 'Deserters from the enemy', text: 'A band of enemy soldiers asks to join you.', ch: [
    { l: 'Welcome them', d: '+15 infantry at a fort, −3 loyalty', f: () => { const k = someFort(); addTroops(S.nodes[k], { inf: 15 }, { inf: 80 }); lo(-3); return `They report for duty at ${F[k].n}. Some of your men distrust them.`; } },
    { l: 'Send them away', d: '+3 loyalty', f: () => { lo(3); return 'Your men approve.'; } }] },
  { k: 'mil', title: 'A master builder arrives', cond: () => mine().some(k => S.nodes[k].lv.walls < 3), text: 'A famous fort-builder offers his services.', ch: [
    { l: 'Hire him', d: '−30 hon, a free wall upgrade', f: () => { const k = pick(mine().filter(k => S.nodes[k].lv.walls < 3)); S.gold = Math.max(0, S.gold - 30); S.nodes[k].lv.walls++; return `New bastions rise at ${F[k].n}.`; } },
    { l: 'Decline', d: 'No change', f: () => 'He travels on to a rival court.' }] },
  { k: 'dip', title: 'A marriage alliance', text: 'A powerful local family proposes a marriage alliance with your house.', ch: [
    { l: 'Accept', d: '{L} anger −15, +10 infantry', f: () => { S.anger.L = Math.max(0, S.anger.L - 15); addTroops(S.nodes[someFort()], { inf: 10 }); return 'The wedding binds a strong clan to you.'; } },
    { l: 'Decline politely', d: '{L} anger +5', f: () => { anger('L', 5); return 'The family feels slighted.'; } }] },
  { k: 'dip', title: '{M} envoy offers a truce', cond: () => alive('M') && S.anger.M >= 45, text: 'An imperial noble proposes peace, for a price.', ch: [
    { l: 'Pay tribute', d: '−60 hon, {M} anger −25', f: () => { S.gold = Math.max(0, S.gold - 60); S.anger.M = Math.max(0, S.anger.M - 25); return 'The enemy camp is quieter, for now.'; } },
    { l: 'Refuse proudly', d: '+6 loyalty, {M} anger +8', f: () => { lo(6); anger('M', 8); return 'Your soldiers cheer. The envoy leaves in a fury.'; } }] },
  { k: 'dip', title: 'Intrigue at the {A} court', cond: () => alive('A'), text: 'Nobles quarrel at court, and its garrisons are unpaid.', ch: [
    { l: 'Strike while they are weak', d: '{A} garrisons −25% (up to 20 men each), {A} anger +10', f: () => { Object.values(S.nodes).forEach(n => { if (n.o === 'A') cutG(n, .25, 2, 20); }); anger('A', 10); return 'Your agents spread gold and rumours. Garrisons thin out.'; } },
    { l: 'Offer friendship to one faction', d: '{A} anger −20', f: () => { S.anger.A = Math.max(0, S.anger.A - 20); if (RIV.A) anger(RIV.A, 5); return 'A grateful noble promises peace on your border.'; } }] },
  { k: 'mil', title: '{D} raiders on the coast', cond: () => SC.seaPower && alive(SC.seaPower) && S.anger[SC.seaPower] >= 40 && mine().some(k => F[k].coast), text: 'Enemy ships are seizing fishing boats and cargoes.', ch: [
    { l: 'Pay them off', d: '−30 hon, {D} anger −10', f: () => { S.gold = Math.max(0, S.gold - 30); S.anger[SC.seaPower] = Math.max(0, S.anger[SC.seaPower] - 10); return 'The raids stop, for now.'; } },
    { l: 'Defy them', d: '+4 loyalty, {D} anger +12', f: () => { lo(4); anger(SC.seaPower, 12); return 'They vow revenge.'; } }] },
  { k: 'soc', title: 'Unrest in a conquered town', cond: () => mine().some(k => S.nodes[k].mor < 45), text: 'People in a recently conquered fort resent your rule.', ch: [
    { l: 'Confirm their old customs and officials', d: 'That fort’s morale +20, −20 hon', f: () => { const k = mine().sort((a, b) => S.nodes[a].mor - S.nodes[b].mor)[0]; S.nodes[k].mor = Math.min(100, S.nodes[k].mor + 20); S.gold = Math.max(0, S.gold - 20); return `${F[k].n} settles down.`; } },
    { l: 'Make an example of the ringleaders', d: 'That fort’s morale +5 now, kingdom loyalty −4', f: () => { const k = mine().sort((a, b) => S.nodes[a].mor - S.nodes[b].mor)[0]; S.nodes[k].mor = Math.min(100, S.nodes[k].mor + 5); lo(-4); return `Fear keeps ${F[k].n} quiet, for now.`; } }] }
];
EVENTS.push(
  { k: 'eco', title: 'A great horse fair', text: 'Horse traders from the north set up a fair. Prices will drop for a while.', ch: [
    { l: 'Let the fair run freely', d: 'Horse prices fall', f: () => { S.press.horses = (S.press.horses || 0) - .5; return 'Strings of horses fill the market.'; } },
    { l: 'Tax the traders', d: '+30 hon, smaller price drop', f: () => { S.gold += 30; S.press.horses = (S.press.horses || 0) - .2; return 'The treasury gains; some traders move on.'; } }] },
  { k: 'eco', title: 'Iron runs short', text: 'Every court is arming. Smiths everywhere are bidding for iron.', ch: [
    { l: 'Sell your iron while it is dear', d: 'Iron prices rise', f: () => { S.press.iron = (S.press.iron || 0) + .7; return 'Iron is suddenly precious. Check the Market.'; } },
    { l: 'Hoard and prepare', d: '+5 iron from royal stores, prices rise', f: () => { S.res.iron = (S.res.iron || 0) + 5; S.press.iron = (S.press.iron || 0) + .7; return 'Your stores are opened to your own smiths.'; } }] },
  { k: 'eco', title: 'Timber from the forests', text: 'A forest chief offers a large stock of seasoned teak.', ch: [
    { l: 'Buy it', d: '\u221230 hon, +25 wood', f: () => { if (S.gold < 30) return 'You cannot afford it this season.'; S.gold -= 30; S.res.wood = (S.res.wood || 0) + 25; return 'Logs arrive by river and road.'; } },
    { l: 'Decline', d: 'No change', f: () => 'He sells to someone else.' }] }
);
function eventPool() { return EVENTS.filter(e => !e.cond || e.cond()); }

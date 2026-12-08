/* Scenario: the Chola empire and its overseas expeditions, from 1012. */
window.SCEN = window.SCEN || {};
SCEN.cholas = {
  id: 'cholas',
  title: 'Cholas: Lords of the Eastern Sea',
  era: 'South India and the Bay of Bengal, from 1012',
  year: 1012,
  blurb: 'From Thanjavur, fight the Chalukyas and Pandyas on land, then build a fleet to carry your armies across the Bay of Bengal to Lanka, the Nicobars and the ports of Srivijaya.',
  sky: ['#16263b', '#2a6f86', '#f0b25a'],
  view: [0, 0, 900, 660],
  land: '#2c3a25', sea: '#0e2c40',
  bg: `<rect width="900" height="660" class="sea"/>
<path d="M0 0 H330 C320 60 290 120 262 170 C240 220 225 280 215 330 C205 380 175 430 140 480 C120 510 100 530 80 520 C60 480 40 420 20 360 C10 300 0 240 0 200Z" class="land"/>
<path d="M175 490 C200 480 225 500 238 530 C246 560 230 600 205 610 C185 600 168 560 165 525Z" class="land"/>
<path d="M520 0 H640 C640 80 620 160 610 230 C605 300 620 360 650 420 C670 460 690 470 700 480 L690 500 C660 500 630 460 610 420 C590 370 570 300 560 240 C550 170 530 90 520 0Z" class="land"/>
<path d="M700 520 C760 540 830 590 900 640 V660 H700 C690 620 690 560 700 520Z" class="land"/>
<ellipse cx="520" cy="470" rx="10" ry="18" class="land"/><ellipse cx="505" cy="380" rx="7" ry="22" class="land"/>
<path class="river" d="M60 300 C100 320 140 320 170 335"/>
<path class="ridge" d="M80 220 L60 300 L70 380 L90 460"/>
<text class="sl" x="360" y="300">Bay of Bengal</text>
<text class="sl" x="740" y="430">Strait of Malacca</text>
<text class="rl" x="70" y="330">Kaveri</text>
<text class="rl" x="196" y="640">Lanka</text>
<text class="rl" x="560" y="120">Ramanna</text>
<text class="rl" x="760" y="610">Suvarnadvipa</text>`,
  fac: {
    S: ['Cholas', '#f28a2e', 'Chola empire'],
    A: ['Pandyas', '#3fa38a', 'Pandya kingdom of Madurai'],
    M: ['Chalukyas', '#5b7fd0', 'Western Chalukyas of Kalyani'],
    D: ['Srivijaya', '#b0587a', 'Srivijaya maritime empire'],
    N: ['Local rulers', '#b49a5a', 'Local kings and chiefs']
  },
  landPowers: ['M', 'A'],
  rivals: { A: 'M', M: 'A' },
  seaPower: 'D', tradePower: null,
  capitals: { A: 'madurai', M: 'kalyani', D: 'palembang' },
  army: { A: [25, 2], M: [40, 3], D: [25, 1.5] },
  mix: { A: { inf: .55, arc: .2, cav: .2, ele: .02 }, M: { inf: .45, arc: .15, cav: .35, ele: .02, gun: .01 }, D: { inf: .65, arc: .35 } },
  fm: { A: 1, M: 1.1, D: 1, N: 1 },
  anger: { A: 50, M: 45, D: 35, L: 30 },
  coalitions: {
    AM: { n: 'Pandya–Chalukya league', a: 'A', b: 'M', at: [65, 65], d: 'North and south move against you together.' },
    MD: { n: 'Chalukya–Srivijaya understanding', a: 'M', b: 'D', at: [60, 55], d: 'Srivijayan fleets raid your coast while the Chalukyas march.' }
  },
  units: { inf: 'Kaikkolar infantry', cav: 'Horse (imported)', gun: 'Siege engines' },
  techNames: { cannon: 'Siege engineers' },
  hillUnit: 'inf',
  ruler: 'Chakravartin',
  goal: { forts: 16, keys: ['kedah', 'anuradhapura'], crown: 'Proclaim the empire', win: 'Chakravartin of the Eastern Sea' },
  gold: 170,
  nodes: {
    kalyani: { n: 'Kalyani', x: 120, y: 40, t: 'c', i: 'Capital of the Western Chalukyas.' },
    vengi: { n: 'Vengi', x: 270, y: 90, t: 'c', i: 'Eastern Chalukya kingdom on the Godavari delta.' },
    banavasi: { n: 'Banavasi', x: 40, y: 170, i: 'An old fortified town of the western plateau.' },
    kanchi: { n: 'Kanchipuram', x: 205, y: 210, t: 'c', i: 'City of a thousand temples and silk weavers.' },
    talakad: { n: 'Talakad', x: 100, y: 255, i: 'Seat of the Gangas, on a bend of the Kaveri.' },
    thanjavur: { n: 'Thanjavur', x: 165, y: 330, t: 'c', i: 'The Chola capital, crowned by the great Brihadeeswara temple.' },
    nagapattinam: { n: 'Nagapattinam', x: 210, y: 345, t: 's', coast: 1, i: 'The great Chola port, where ships leave for the east.' },
    mahodayapuram: { n: 'Mahodayapuram', x: 45, y: 370, coast: 1, i: 'The Chera capital on the pepper coast.' },
    madurai: { n: 'Madurai', x: 130, y: 410, t: 'c', i: 'The Pandya capital around the Meenakshi temple.' },
    kollam: { n: 'Kollam', x: 60, y: 460, coast: 1, i: 'A pepper port trading with Arabia and China.' },
    tirunelveli: { n: 'Tirunelveli', x: 120, y: 480, i: 'A Pandya stronghold near the southern tip.' },
    mantai: { n: 'Mantai', x: 180, y: 500, t: 's', coast: 1, i: 'The northern harbour of Lanka.' },
    anuradhapura: { n: 'Anuradhapura', x: 205, y: 545, t: 'c', i: 'Ancient royal city of Lanka.' },
    polonnaruwa: { n: 'Polonnaruwa', x: 225, y: 590, i: 'A fortified city in eastern Lanka.' },
    nicobar: { n: 'Nakkavaram', x: 520, y: 470, t: 's', coast: 1, i: 'The Nicobar islands, a waystation across the bay.' },
    pegu: { n: 'Ramanna', x: 575, y: 170, coast: 1, i: 'Mon kingdom of lower Burma.' },
    tambralinga: { n: 'Tambralinga', x: 615, y: 330, coast: 1, i: 'A kingdom on the Malay isthmus.' },
    kedah: { n: 'Kadaram', x: 670, y: 450, t: 's', coast: 1, i: 'Kedah, Srivijaya’s great port on the strait.' },
    pannai: { n: 'Pannai', x: 735, y: 540, t: 's', coast: 1, i: 'A Srivijayan river port on Sumatra.' },
    palembang: { n: 'Palembang', x: 830, y: 620, t: 'c', coast: 1, i: 'Capital of the Srivijaya empire.' }
  },
  roads: [['kalyani','vengi'],['kalyani','banavasi'],['banavasi','talakad'],['vengi','kanchi'],['kanchi','talakad'],['kanchi','thanjavur'],['talakad','thanjavur'],['talakad','mahodayapuram'],['thanjavur','nagapattinam'],['thanjavur','madurai'],['madurai','tirunelveli'],['madurai','kollam'],['mahodayapuram','kollam'],['kollam','tirunelveli'],['mantai','anuradhapura'],['anuradhapura','polonnaruwa'],['tambralinga','kedah'],['pegu','tambralinga'],['pannai','palembang']],
  seaLanes: [['nagapattinam','mantai'],['tirunelveli','mantai'],['nagapattinam','nicobar'],['nicobar','kedah'],['nicobar','pegu'],['kedah','pannai'],['polonnaruwa','nicobar'],['kanchi','pegu']],
  init: { thanjavur:['S',0,2], nagapattinam:['S',0,1], kanchi:['N',30,1], vengi:['N',40,1], mahodayapuram:['N',35,1], kollam:['N',30,1], mantai:['N',20,1], anuradhapura:['N',45,2], polonnaruwa:['N',35,1], nicobar:['N',15,0], pegu:['N',40,1], madurai:['A',60,2], tirunelveli:['A',35,1], kalyani:['M',150,3], banavasi:['M',50,1], talakad:['M',40,1], palembang:['D',120,3], kedah:['D',60,2], pannai:['D',35,1], tambralinga:['D',40,1] },
  start: { thanjavur: { inf: 40, cav: 8, arc: 10, ele: 1 }, nagapattinam: { inf: 20, arc: 5 } },
  startBuild: { nagapattinam: { dock: 1 } },
  intro: 'The drums of Thanjavur sound. The fleet waits at Nagapattinam, and the eastern sea lies open.'
};
/* special resources by region (every fort also yields a little wood and stone) */
SCEN.cholas.res = {
  thanjavur: {}, nagapattinam: { wood: 2 }, kanchi: { stone: 2 }, talakad: { wood: 2 }, banavasi: { wood: 3 }, kalyani: { iron: 3, horses: 2 },
  vengi: { horses: 1 }, mahodayapuram: { wood: 4 }, kollam: { saltpetre: 1, wood: 2 }, madurai: { stone: 2 }, tirunelveli: { iron: 1 },
  mantai: { saltpetre: 1 }, anuradhapura: { stone: 2 }, polonnaruwa: { iron: 1 }, nicobar: { wood: 2 }, pegu: { wood: 3, iron: 1 },
  tambralinga: { iron: 2 }, kedah: { iron: 2, saltpetre: 1 }, pannai: { wood: 2 }, palembang: { saltpetre: 2, horses: 1 }
};
/* what really happened, and how each other side plays (see perspective.js) */
Object.assign(SCEN.cholas, {
  region: 'the south and the eastern sea', naval: ['D'],
  hist: 'Rajendra Chola I ruled from 1014. His armies reached the Ganges, he conquered all of Lanka, and in 1025 his fleet raided Srivijaya, sacking Kadaram and other ports. The Cholas stayed the leading power of the south for two centuries.',
  persp: {
    A: { title: 'Pandyas: Throne of Madurai', ruler: 'Pandya king', units: { inf: 'Maravar foot', arc: 'Pandya archers' },
      intro: 'The Cholas hold the south in their grip. Gather your strength and win back the old glory of Madurai.',
      goal: { forts: 12, keys: ['madurai', 'thanjavur'], crown: 'Restore the Pandya throne', win: 'Lord of the south' },
      hist: 'The Pandyas lived under Chola rule for much of the 11th and 12th centuries, but rose again in the 13th century under Jatavarman Sundara Pandya and became the leading power of the south.' },
    M: { title: 'Chalukyas of Kalyani', ruler: 'Chalukya king', units: { inf: 'Karnata foot', cav: 'Chalukya horse' },
      intro: 'The Cholas push north across the Tungabhadra. Defend the Deccan and turn the tide.',
      goal: { forts: 13, keys: ['kalyani', 'thanjavur'], crown: 'Humble the Cholas', win: 'Emperor of the Deccan' },
      hist: 'The Western Chalukyas fought the Cholas for a century over Vengi and the Raichur doab. Battles were won and lost on both sides, and neither empire destroyed the other.' },
    D: { title: 'Srivijaya: Lords of the Straits', ruler: 'Maharaja', units: { inf: 'Malay infantry', arc: 'Malay archers' },
      intro: 'Your ports control the Strait of Malacca and the spice trade. Guard the sea lanes against the Cholas.',
      goal: { forts: 10, keys: ['palembang', 'nagapattinam'], crown: 'Rule the eastern sea', win: 'Master of the Straits' },
      hist: 'The Chola raid of 1025 sacked Srivijaya’s ports and captured its king. Srivijaya survived but never fully recovered, and its power faded over the next two centuries.' }
  }
});

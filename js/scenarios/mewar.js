/* Scenario: Mewar under Maharana Pratap, from 1572. */
window.SCEN = window.SCEN || {};
SCEN.mewar = {
  id: 'mewar',
  title: 'Mewar: The Unbowed Rana',
  era: 'Rajasthan, from 1572',
  year: 1572,
  blurb: 'Chittor has fallen to the Mughals. Hold the Aravalli hills with Rajput horse and Bhil archers, outlast the empire and its Kachwaha allies, and take Chittor back.',
  sky: ['#2b1630', '#b8452a', '#f0b25a'],
  view: [0, 0, 700, 660],
  land: '#3a3324', sea: '#3a3324',
  bg: `<path d="M0 0 H230 C200 140 150 260 120 380 C100 470 60 560 0 640Z" fill="#4a3f29" opacity=".55"/>
<path class="ridge" d="M400 70 L360 170 L320 250 L280 320 L240 400 L190 500 L140 600"/>
<path class="river" d="M260 310 C330 300 420 280 500 260 S620 220 700 200"/>
<path class="river" d="M700 420 C640 360 620 300 640 240 S690 150 700 120"/>
<ellipse cx="292" cy="452" rx="16" ry="8" fill="#2f5566"/>
<text class="rl" x="40" y="230">Thar desert</text>
<text class="rl" transform="translate(330 220) rotate(-58)">Aravalli hills</text>
<text class="rl" x="520" y="250">Banas</text>
<text class="rl" x="640" y="410">Chambal</text>
<text class="rl" x="40" y="640">Gujarat</text>`,
  fac: {
    S: ['Mewar', '#f28a2e', 'Mewar'],
    A: ['Kachwahas', '#c9a43a', 'Kachwahas of Amber'],
    M: ['Mughals', '#5b7fd0', 'Mughal Empire'],
    N: ['Thakurs and Bhils', '#b49a5a', 'Rajput thakurs and Bhil chiefs']
  },
  landPowers: ['M', 'A'],
  rivals: {},
  seaPower: null, tradePower: null,
  capitals: { A: 'amber', M: 'ajmer' },
  army: { A: [25, 2], M: [36, 2.5] },
  mix: { A: { inf: .4, arc: .1, cav: .45, ele: .02, gun: .01 }, M: { inf: .38, arc: .12, cav: .38, ele: .015, gun: .03 } },
  fm: { A: 1.05, M: 1.1, N: 1 },
  anger: { A: 35, M: 40, L: 30 },
  coalitions: {
    AM: { n: 'Mughal–Kachwaha alliance', a: 'A', b: 'M', at: [55, 55], d: 'Amber’s Rajputs ride with the Mughal army: larger armies, mustered faster.' },
    AL: { n: 'Thakurs join the Mughals', a: 'L', b: 'M', at: [60, 60], d: 'Local Rajput houses send men to the imperial army.' }
  },
  units: { inf: 'Rajput foot', arc: 'Bhil archers', cav: 'Rajput horse' },
  hillUnit: 'arc',
  ruler: 'Maharana',
  goal: { forts: 13, keys: ['chittor', 'kumbhalgarh'], crown: 'Return to Chittor', win: 'Chittor restored' },
  gold: 160,
  nodes: {
    jodhpur: { n: 'Jodhpur', x: 160, y: 80, t: 'c', i: 'The Rathore capital on its rock above the Thar.' },
    merta: { n: 'Merta', x: 300, y: 60, i: 'A Rathore stronghold on the road to Ajmer.' },
    ajmer: { n: 'Ajmer', x: 400, y: 110, t: 'c', i: 'The Mughal base for Rajasthan, at the foot of Taragarh.' },
    amber: { n: 'Amber', x: 600, y: 50, t: 'c', i: 'Hilltop capital of the Kachwahas, close allies of the Mughals.' },
    ranthambore: { n: 'Ranthambore', x: 650, y: 210, i: 'A great fort in the jungle, long a prize of empires.' },
    deogarh: { n: 'Deogarh', x: 360, y: 230, i: 'A thakur’s fort on the northern edge of Mewar.' },
    kumbhalgarh: { n: 'Kumbhalgarh', x: 240, y: 300, i: 'Its walls run for miles over the hills. Few have ever taken it.' },
    haldighati: { n: 'Haldighati', x: 318, y: 330, t: 'p', i: 'A narrow yellow-earth pass: a few can hold it against many.' },
    gogunda: { n: 'Gogunda', x: 262, y: 390, i: 'A hill town and refuge deep in the Aravallis.' },
    udaipur: { n: 'Udaipur', x: 312, y: 452, t: 'c', i: 'The new lake city of the Ranas.' },
    mandalgarh: { n: 'Mandalgarh', x: 520, y: 300, i: 'A fort on the plateau east of Chittor.' },
    chittor: { n: 'Chittorgarh', x: 470, y: 400, i: 'The ancient seat of Mewar, now in Mughal hands.' },
    bundi: { n: 'Bundi', x: 620, y: 330, t: 'c', i: 'The Hada Rajput capital, a Mughal vassal.' },
    sirohi: { n: 'Sirohi', x: 110, y: 330, i: 'A Deora Rajput fort guarding the road to Gujarat.' },
    chavand: { n: 'Chavand', x: 300, y: 530, i: 'A hidden hill fort in the southern forests.' },
    idar: { n: 'Idar', x: 170, y: 520, i: 'A rocky fort on the Gujarat frontier.' },
    dungarpur: { n: 'Dungarpur', x: 330, y: 610, i: 'Hill capital of the Rawals of Vagad.' },
    banswara: { n: 'Banswara', x: 470, y: 580, i: 'A forest kingdom on the Mahi river.' },
    ahmedabad: { n: 'Ahmedabad', x: 70, y: 610, t: 'c', i: 'The great city of Gujarat, newly taken by the Mughals.' }
  },
  roads: [['jodhpur','merta'],['merta','ajmer'],['ajmer','amber'],['ajmer','deogarh'],['ajmer','mandalgarh'],['amber','ranthambore'],['ranthambore','bundi'],['bundi','mandalgarh'],['bundi','chittor'],['mandalgarh','chittor'],['jodhpur','kumbhalgarh'],['jodhpur','sirohi'],['sirohi','kumbhalgarh'],['sirohi','idar'],['deogarh','kumbhalgarh'],['deogarh','haldighati'],['kumbhalgarh','haldighati'],['kumbhalgarh','gogunda'],['haldighati','gogunda'],['gogunda','udaipur'],['haldighati','chittor'],['udaipur','chittor'],['udaipur','chavand'],['chavand','idar'],['chavand','dungarpur'],['chavand','banswara'],['dungarpur','idar'],['dungarpur','banswara'],['banswara','chittor'],['idar','ahmedabad'],['sirohi','ahmedabad']],
  seaLanes: [],
  init: { kumbhalgarh:['S',0,3], gogunda:['S',0,1], udaipur:['S',0,0], haldighati:['N',15,0], deogarh:['N',25,1], sirohi:['N',30,1], idar:['N',30,1], dungarpur:['N',25,1], banswara:['N',25,1], chavand:['N',20,1], jodhpur:['N',50,2], merta:['M',40,1], ajmer:['M',160,2], mandalgarh:['M',45,2], chittor:['M',75,3], ranthambore:['M',80,3], ahmedabad:['M',90,1], amber:['A',120,3], bundi:['A',50,2] },
  start: { kumbhalgarh: { inf: 25, cav: 12, arc: 10 }, gogunda: { inf: 15, arc: 10 }, udaipur: { inf: 10 } },
  intro: 'From the walls of Kumbhalgarh you swear never to bow to the emperor, and never to rest until Chittor is free.'
};
/* special resources by region (every fort also yields a little wood and stone) */
SCEN.mewar.res = {
  kumbhalgarh: { stone: 3 }, gogunda: { wood: 2 }, udaipur: {}, haldighati: { wood: 1 }, chavand: { wood: 3 },
  jodhpur: { horses: 4 }, merta: { horses: 2 }, ajmer: { saltpetre: 2 }, amber: { iron: 3 }, ranthambore: { wood: 3 },
  chittor: { stone: 3, iron: 1 }, mandalgarh: { stone: 2 }, bundi: { saltpetre: 2 }, deogarh: { iron: 1 }, sirohi: { iron: 2 },
  idar: { stone: 2 }, dungarpur: { wood: 3 }, banswara: { wood: 3 }, ahmedabad: { saltpetre: 3, horses: 2 }
};
/* what really happened, and how each other side plays (see perspective.js) */
Object.assign(SCEN.mewar, {
  region: 'Rajputana',
  hist: 'Maharana Pratap fought the Mughal army at Haldighati in 1576. The battle was lost but Pratap escaped, and from his hill capital at Chavand he won back most of Mewar before his death in 1597. Chittor itself stayed in Mughal hands.',
  persp: {
    A: { title: 'Amber: The Kachwaha Rajas', ruler: 'Raja', units: { inf: 'Kachwaha foot', cav: 'Kachwaha horse' },
      intro: 'Bound to the emperor by marriage, Amber rises. Grow in imperial service, or strike out on your own.',
      goal: { forts: 12, keys: ['amber', 'kumbhalgarh'], crown: 'Raise Amber above all Rajputana', win: 'First of the Rajputs' },
      hist: 'Raja Man Singh of Amber commanded the Mughal army at Haldighati in 1576 and became one of Akbar’s greatest generals. Amber grew rich in imperial service; Jaipur was founded nearby in 1727.' },
    M: { title: 'Mughals: Akbar in Rajputana', ruler: 'Emperor', units: { inf: 'Mughal foot', cav: 'Mughal horse', gun: 'Imperial artillery' },
      intro: 'Chittor is yours. Only Mewar refuses to submit. Bring the Rana to court, by war or by alliance.',
      goal: { forts: 15, keys: ['kumbhalgarh', 'gogunda'], crown: 'Receive the submission of Rajputana', win: 'Emperor of Rajputana' },
      hist: 'Akbar took Chittor in 1568 after a long siege and won over most Rajput kings by alliance. Mewar never submitted in his lifetime; peace came only in 1615, when Amar Singh made a treaty with Jahangir.' }
  }
});

/* Scenario: the Marathas in the Deccan, 1650s.
   See README.md ("Adding a scenario") for the meaning of each field. */
window.SCEN = window.SCEN || {};
SCEN.marathas = {
  id: 'marathas',
  title: 'Swarajya: Rise of the Marathas',
  era: 'The Deccan, from 1650',
  year: 1650,
  blurb: 'Start with two hill forts in the Sahyadri. Play Bijapur, the Mughals, the Siddis and the English against each other and build a kingdom of forts.',
  sky: ['#3b1d2c', '#c2552a', '#f2a04a'],
  view: [0, 0, 600, 860],
  land: '#25332a', sea: '#0f2a39',
  bg: `<path class="sea" d="M0 0 H122 L130 60 L116 130 L100 200 L86 280 L90 340 L100 400 L106 450 L110 520 L120 600 L126 680 L116 760 L126 860 H0Z"/>
<path class="coast" d="M122 0 L130 60 L116 130 L100 200 L86 280 L90 340 L100 400 L106 450 L110 520 L120 600 L126 680 L116 760 L126 860"/>
<path class="river" d="M300 372 C370 440 460 520 600 600"/>
<path class="river" d="M236 610 C300 650 330 700 420 740 S540 772 600 784"/>
<path class="ridge" d="M196 70 L206 220 L190 330 L200 440 L182 560 L192 680 L176 860"/>
<text class="sl" transform="translate(44 640) rotate(-90)">Arabian Sea</text>
<text class="rl" x="420" y="240">Mughal Deccan</text>
<text class="rl" x="430" y="660">Adilshahi lands</text>
<text class="rl" transform="translate(142 700) rotate(-84)">Konkan</text>`,
  fac: {
    S: ['Swarajya', '#f28a2e', 'Swarajya'],
    A: ['Bijapur', '#3fa38a', 'Adilshahi Sultanate of Bijapur'],
    M: ['Mughals', '#5b7fd0', 'Mughal Empire'],
    D: ['Siddis', '#9a8f80', 'Siddis of Janjira'],
    E: ['English', '#c84848', 'English Company at Bombay'],
    N: ['Local chiefs', '#b49a5a', 'Deshmukhs and local chiefs']
  },
  landPowers: ['A', 'M'],
  rivals: { A: 'M', M: 'A' },
  seaPower: 'D', tradePower: 'E',
  capitals: { A: 'bijapur', M: 'aurangabad', D: 'janjira', E: 'mumbai' },
  army: { A: [25, 2], M: [35, 3], D: [20, 1.5] },
  mix: { A: { inf: .5, arc: .15, cav: .3, ele: .012, gun: .015 }, M: { inf: .42, arc: .12, cav: .36, ele: .01, gun: .03 }, D: { inf: .7, arc: .3 } },
  fm: { A: 1, M: 1.1, D: 1, E: 1.1, N: 1 },
  anger: { A: 40, M: 30, D: 45, E: 20, L: 35 },
  coalitions: {
    MD: { n: 'Mughal–Siddi pact', a: 'M', b: 'D', at: [60, 50], d: 'Siddi fleets raid more often and Mughal armies bring extra guns.' },
    AM: { n: 'Bijapur–Mughal truce', a: 'A', b: 'M', at: [70, 70], d: 'Your two great enemies stop fighting each other. Their armies muster faster and larger.' },
    AL: { n: 'Chiefs side with Bijapur', a: 'L', b: 'A', at: [60, 55], d: 'Local chiefs send men to Bijapur’s armies.' }
  },
  units: { inf: 'Mavle infantry' },
  hillUnit: 'inf',
  ruler: 'Chhatrapati',
  goal: { forts: 14, keys: ['raigad', 'panhala'], crown: 'Claim the crown', win: 'Crowned Chhatrapati' },
  gold: 150,
  nodes: {
    surat: { n: 'Surat', x: 150, y: 40, t: 'c', coast: 1, i: 'The richest Mughal port. Its customs house is famous across the Indian Ocean.' },
    salher: { n: 'Salher', x: 258, y: 112, i: 'One of the highest forts of the Sahyadri, watching the northern passes.' },
    aurangabad: { n: 'Aurangabad', x: 470, y: 160, t: 'c', i: 'Mughal headquarters in the Deccan.' },
    shivneri: { n: 'Shivneri', x: 278, y: 282, i: 'A steep fort above Junnar, with rock-cut cisterns and seven gates.' },
    mumbai: { n: 'Bombay', x: 66, y: 322, t: 'c', coast: 1, i: 'An island trading post of the English Company.' },
    chakan: { n: 'Chakan', x: 318, y: 338, i: 'A plains fort guarding the northern road to Pune.' },
    lohagad: { n: 'Lohagad', x: 222, y: 360, i: 'The iron fort, guarding the pass down to the Konkan.' },
    pune: { n: 'Pune', x: 306, y: 398, t: 'c', i: 'A market town on the Mula and Mutha rivers.' },
    kondana: { n: 'Kondana', x: 268, y: 442, i: 'A towering fort overlooking Pune; later called Sinhagad.' },
    purandar: { n: 'Purandar', x: 350, y: 470, i: 'A twin-peaked fort with an upper and lower citadel.' },
    torna: { n: 'Torna', x: 212, y: 478, i: 'A high, narrow fort on a long ridge.' },
    rajgad: { n: 'Rajgad', x: 268, y: 508, i: 'A vast fort with three spurs, ideal as a capital.' },
    janjira: { n: 'Janjira', x: 72, y: 456, t: 's', coast: 1, i: 'The island fortress of the Siddis, rising straight out of the sea.' },
    raigad: { n: 'Raigad', x: 150, y: 500, coast: 1, i: 'A huge flat-topped fort with cliffs on every side.' },
    javli: { n: 'Javli', x: 224, y: 584, i: 'Dense forest valleys, the gateway to the Konkan.' },
    pratapgad: { n: 'Pratapgad', x: 160, y: 606, i: 'A forest fort on a ridge above the Konkan road.' },
    wai: { n: 'Wai', x: 300, y: 592, t: 'c', i: 'A temple town on the Krishna river.' },
    vishalgad: { n: 'Vishalgad', x: 206, y: 716, i: 'A remote fort on the edge of the ghats.' },
    panhala: { n: 'Panhala', x: 306, y: 722, i: 'One of the largest forts in the Deccan, holding the Kolhapur plain.' },
    bijapur: { n: 'Bijapur', x: 520, y: 722, t: 'c', i: 'Capital of the Adilshahi Sultanate, home of the great Gol Gumbaz.' },
    sindhudurg: { n: 'Sindhudurg', x: 92, y: 808, t: 's', coast: 1, i: 'An island sea fort off Malvan.' }
  },
  roads: [['surat','salher'],['salher','aurangabad'],['salher','shivneri'],['shivneri','aurangabad'],['shivneri','chakan'],['aurangabad','chakan'],['chakan','pune'],['chakan','lohagad'],['lohagad','raigad'],['lohagad','kondana'],['pune','kondana'],['pune','purandar'],['kondana','torna'],['kondana','rajgad'],['torna','rajgad'],['rajgad','purandar'],['torna','raigad'],['raigad','javli'],['rajgad','javli'],['javli','pratapgad'],['javli','wai'],['purandar','wai'],['pratapgad','vishalgad'],['wai','panhala'],['panhala','vishalgad'],['vishalgad','sindhudurg'],['panhala','bijapur'],['wai','bijapur'],['purandar','aurangabad']],
  seaLanes: [['raigad','janjira'],['janjira','mumbai'],['lohagad','mumbai'],['janjira','sindhudurg']],
  init: { torna:['S',0,1], pune:['S',0,0], javli:['N',25,1], raigad:['N',30,2], pratapgad:['N',20,1], sindhudurg:['N',15,1], rajgad:['A',25,1], kondana:['A',35,2], purandar:['A',40,2], wai:['A',25,0], lohagad:['A',30,1], chakan:['A',25,1], panhala:['A',55,2], vishalgad:['A',35,1], bijapur:['A',140,3], shivneri:['M',45,2], salher:['M',50,2], aurangabad:['M',160,3], surat:['M',70,1], janjira:['D',100,3], mumbai:['E',90,2] },
  start: { torna: { inf: 30, cav: 6, arc: 5 }, pune: { inf: 15 } },
  intro: 'You raise the saffron flag over Torna and Pune. Swarajya begins.'
};
/* special resources by region (every fort also yields a little wood and stone) */
SCEN.marathas.res = {
  javli: { wood: 4 }, pratapgad: { wood: 3 }, raigad: { stone: 2 }, rajgad: { stone: 2 }, torna: { stone: 1 },
  lohagad: { iron: 2 }, panhala: { iron: 2, stone: 2 }, vishalgad: { wood: 2 }, sindhudurg: { saltpetre: 1, wood: 1 },
  chakan: { horses: 2 }, shivneri: { stone: 2 }, salher: { iron: 1 }, aurangabad: { horses: 4, iron: 1 }, bijapur: { horses: 3, iron: 2 },
  surat: { saltpetre: 3 }, mumbai: { saltpetre: 2, iron: 1 }, janjira: { wood: 2 }, wai: { horses: 1 }, pune: {}, kondana: { stone: 1 }, purandar: { stone: 1 }
};
/* what really happened, and how each other side plays (see perspective.js) */
Object.assign(SCEN.marathas, {
  region: 'the Deccan', naval: ['D'],
  hist: 'Shivaji took Torna in 1646, killed Afzal Khan at Pratapgad in 1659 and raided Surat in 1664. He gave up 23 forts in the Treaty of Purandar (1665), escaped from Agra, won them back, and was crowned Chhatrapati at Raigad in 1674. He died in 1680 holding about 300 forts.',
  persp: {
    A: { title: 'Bijapur: The Adilshahi Crown', ruler: 'Sultan', units: { inf: 'Deccani foot', cav: 'Deccani horse' },
      intro: 'From the city of the Gol Gumbaz you rule the southern Deccan. A rebel stirs in the western hills and Mughal armies wait to the north. Keep the sultanate whole.',
      goal: { forts: 15, keys: ['bijapur', 'aurangabad'], crown: 'Restore the sultanate', win: 'Master of the Deccan' },
      hist: 'The Adilshahi sultanate sent Afzal Khan against Shivaji in 1659 and lost him at Pratapgad. Worn down by Maratha raids and Mughal wars, Bijapur fell to Aurangzeb in 1686 after a long siege, and the sultanate ended.' },
    M: { title: 'Mughals: The Deccan Campaign', ruler: 'Viceroy', units: { inf: 'Mughal foot', cav: 'Mughal horse', gun: 'Imperial artillery' },
      intro: 'As the emperor’s viceroy in the Deccan you hold Aurangabad and the northern forts. Bring Bijapur and the hill rebels to heel.',
      goal: { forts: 16, keys: ['bijapur', 'raigad'], crown: 'Report victory to the emperor', win: 'Conqueror of the Deccan' },
      hist: 'Shaista Khan and Jai Singh led Mughal armies against Shivaji; Jai Singh forced the Treaty of Purandar in 1665. Aurangzeb came south himself in 1681 and took Bijapur (1686) and Golconda (1687), but never crushed the Marathas. He died at Ahmednagar in 1707.' },
    D: { title: 'Siddis: Lords of Janjira', ruler: 'Siddi admiral', units: { inf: 'Siddi marines', arc: 'Siddi archers' },
      intro: 'Your island fortress has never fallen. Rule the Konkan coast from the sea.',
      goal: { forts: 8, keys: ['janjira', 'raigad'], crown: 'Claim the Konkan', win: 'Admiral of the western sea' },
      hist: 'Janjira was never captured. The Siddis, of African descent, served Bijapur and then the Mughals as admirals and held out against Shivaji and Sambhaji, who built the sea fort Padmadurg nearby to challenge them.' },
    E: { title: 'English Company: Bombay', ruler: 'President', units: { inf: 'Company sepoys', gun: 'Company guns' },
      intro: 'Bombay is a small island, newly in English hands. Trade, fortify and grow.',
      goal: { forts: 7, keys: ['mumbai', 'surat'], crown: 'Make Bombay the capital of the west', win: 'Masters of the western coast' },
      hist: 'Bombay passed from Portugal to England in 1661 and to the East India Company in 1668. The English mostly traded and kept out of the Maratha–Mughal wars; their power in India grew only in the 1700s.' }
  }
});

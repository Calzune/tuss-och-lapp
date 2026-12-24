// Alla banor. Världen är 1600 x 800, golvet ligger på y = 720.
// Tuss är rund och Lapp är fyrkantig, båda 146 breda.
// Ett hopp är ungefär 170 högt.
import { worldPts, tussPts, lappPts } from './sim.js';
import { cutPoly, boxPts } from './geom.js';

const F = 720;
const floor = (x = 0, w = 1600) => ({ x, y: F, w, h: 200, style: 'wood' });
const box = (x, y, w, h, style = 'denim', extra = {}) => ({ x, y, w, h, style, ...extra });
const both = (a, b) => [a, b];

// Halv Tuss med den raka kanten nedåt respektive uppåt
const halfDown = (x, y) => cutPoly(worldPts(tussPts(), x, y, 0), boxPts(x - 200, y, 400, 200)).main;
const halfUp = (x, y) => cutPoly(worldPts(tussPts(), x, y, 0), boxPts(x - 200, y - 200, 400, 200)).main;

// Lapp med ett runt bett upptill och utan nederdel: två örontofsar
const ears = (x, y) => cutPoly(cutPoly(worldPts(lappPts(), x, y, 0), boxPts(x - 100, y - 4, 200, 100)).main, worldPts(tussPts(75), x, y - 103, 0)).main;

// Lapp klippt på snedden: trekant med den långa sidan nedåt respektive åt höger
const tri = (x, y) => [x - 103, y, x, y - 103, x + 103, y];
const tail = (x, y) => [x - 103, y, x, y - 103, x, y + 103];
const TABLE = '#57406f';

export const LEVELS = [
  {
    name: 'Vakna i lådan',
    tips: ['Hoppa upp på linjalen för den första guldpaljetten.', 'Den högsta når ni bara om en står stilla och den andra hoppar från kompisens huvud.'],
    text: 'Samla alla paljetter! Turkosa är Tuss, korallröda är Lapps och guld kan vem som helst ta.',
    spawn: both([170, 640], [340, 640]),
    solids: [floor(), box(620, 586, 360, 40, 'ruler')],
    sequins: [
      { x: 800, y: 470 },
      { x: 1170, y: 660, who: 1 },
      { x: 1390, y: 540, who: 0 },
      { x: 1500, y: 325 },
    ],
    hints: [
      { x: 800, y: 410, text: 'Hoppa upp här' },
      { x: 1330, y: 262, text: 'Hoppa från kompisens huvud!' },
    ],
  },
  {
    name: 'Halvmånen',
    tips: ['Lapp ska täcka precis halva Tuss innan Lapp klipper.', 'Snurra Tuss så att den raka kanten hamnar nedåt och ställ dig i månen.'],
    text: 'Fyll mönstret! Ställ er i varandra. Den som trycker på saxen klipper bort biten ur sin kompis.',
    spawn: both([260, 640], [520, 640]),
    solids: [floor()],
    target: { polys: [halfDown(1180, F)], cov: 0.82, spill: 0.2 },
    hints: [
      { x: 420, y: 400, text: '1. Ställ er halvt i varandra' },
      { x: 420, y: 446, text: '2. Lapp klipper' },
      { x: 1180, y: 520, text: '3. Snurra Tuss och fyll månen' },
    ],
  },
  {
    name: 'Under strykjärnet',
    tips: ['Klipp Tuss på mitten och snurra så att den raka sidan ligger mot golvet.', 'Halva Tuss får plats under järnet. Knappen på andra sidan lyfter det.'],
    text: 'Bara den som är låg kommer under. Håll inne lagaknappen för att bli hel igen.',
    spawn: both([170, 640], [350, 640]),
    solids: [floor()],
    movers: [{ x: 620, y: 330, w: 420, h: 298, dx: 0, dy: -170, speed: 0.012, sw: [0], style: 'iron' }],
    switches: [{ x: 1200, y: F, w: 90, latch: true, color: 0 }],
    sequins: [{ x: 1390, y: 600, who: 0 }, { x: 1490, y: 600, who: 1 }],
    hints: [
      { x: 300, y: 430, text: 'Klipp någon låg och platt' },
      { x: 1200, y: 520, text: 'Tryck på knappen' },
    ],
  },
  {
    name: 'Pärlbäraren', pearlHome: true,
    tips: ['Tuss klipper ett runt bett ur Lapps sida. Snurra Lapp så att bettet blir en skål.', 'Ställ skålen under linjalens högra ände och knuffa ner pärlan.', 'Hoppa över nålarna, luta skålen över kanten och häll.'],
    text: 'Få pärlan till koppen. En klippt skål håller den på plats.',
    spawn: both([235, 640], [600, 640]),
    solids: [
      floor(0, 830), floor(1000, 600), box(830, 760, 170, 160, 'wood'),
      box(0, 610, 150, 110, 'denim'), box(320, 500, 180, 40, 'ruler'),
      box(1180, 610, 420, 110, 'denim'),
      box(1330, 574, 22, 36, 'tin'), box(1500, 574, 22, 36, 'tin'),
    ],
    hazards: [{ x: 836, y: 736, w: 158, h: 24 }],
    objs: [{ x: 440, y: 474, r: 25 }],
    cups: [{ x: 1352, y: 540, w: 148, h: 70 }],
    hints: [
      { x: 560, y: 330, text: 'Knuffa ner pärlan till kompisen' },
      { x: 1426, y: 440, text: 'Häll i den här' },
    ],
  },
  {
    name: 'Svampen',
    tips: ['Klipp Tuss på mitten först. Den raka kanten kan sedan skära Lapp smal.', 'Skär Lapp från båda sidor, så blir Lapp en fot. Halva Tuss är hatten.'],
    text: 'En smal fot och en rund hatt. Vem blir vad?',
    spawn: both([240, 640], [480, 640]),
    solids: [floor(), box(920, 638, 150, 82, 'denim'), box(1142, 638, 150, 82, 'denim')],
    target: { polys: [halfDown(1106, 638.5), boxPts(1074, 638, 64, 82)], cov: 0.84, spill: 0.18 },
    hints: [{ x: 1106, y: 430, text: 'Gapet är smalt' }, { x: 380, y: 430, text: 'En halv Tuss klipper rakt!' }],
  },
  {
    name: 'Nålsögat',
    tips: ['Någon måste bli smal nog för hålet mellan tygtravarna.', 'En halv Tuss skär Lapp smal från två håll. Lapp hoppar ner och trycker, Tuss springer igenom.'],
    text: 'Dragkedjan är öppen så länge knappen hålls nere.',
    spawn: both([300, 540], [700, 500]),
    solids: [
      floor(), box(0, 600, 470, 120, 'denim'), box(528, 600, 290, 120, 'denim'),
      box(1010, 0, 50, 420, 'denim'),
    ],
    movers: [{ x: 1015, y: 420, w: 40, h: 300, dx: 0, dy: -290, speed: 0.03, back: 0.016, sw: [0, 1], style: 'zip' }],
    switches: [{ x: 499, y: F, w: 56, color: 0 }, { x: 1300, y: F, w: 90, latch: true, color: 0 }],
    sequins: [{ x: 1490, y: 560, who: 0 }, { x: 1490, y: 440, who: 1 }],
    hints: [{ x: 499, y: 370, text: 'Smal som en nål?' }, { x: 1300, y: 570, text: 'Släpp in kompisen' }],
  },
  {
    name: 'Nåla fast',
    tips: ['Ställ dig på kompisens huvud. Kompisen hoppar och drar spaken rakt ner högst upp.', 'När kompisen sitter fast i luften hoppar du vidare upp på hyllan. Byt sedan roller.'],
    text: 'Dra styrspaken rakt ner för att nåla fast dig, även i luften!',
    spawn: both([640, 640], [900, 640]),
    solids: [floor(), box(0, 296, 250, 40, 'ruler'), box(1350, 296, 250, 40, 'ruler')],
    sequins: [{ x: 90, y: 225, who: 0 }, { x: 1510, y: 225, who: 1 }],
    hints: [
      { x: 800, y: 250, text: 'Hoppa med kompisen på huvudet,' },
      { x: 800, y: 296, text: 'nåla fast dig högst upp' },
      { x: 800, y: 342, text: 'och låt kompisen hoppa vidare' },
    ],
  },
  {
    name: 'Måttbandet', pearlHome: true,
    tips: ['En springer åt vänster på måttbandet hela tiden. Den andra åker hiss.', 'Den som åker hiss måste vara låg. Klipp på mitten innan ni börjar.'],
    text: 'Spring på måttbandet så lyfter hissen.',
    spawn: both([560, 640], [715, 640]),
    solids: [
      floor(0, 130), { x: 130, y: F, w: 330, h: 200, style: 'belt', belt: 0 }, floor(460, 1140),
      box(1010, 340, 390, 40, 'ruler'),
      box(1190, 0, 130, 248, 'denim'),
      box(1385, 640, 20, 80, 'tin'),
    ],
    belts: [{ x: 130, w: 330, dir: -1 }],
    movers: [{ x: 800, y: 717.5, w: 200, h: 26, dx: 0, dy: -377.5, speed: 0.0065, back: 0.0025, belt: 0, style: 'lift' }],
    objs: [{ x: 1100, y: 314, r: 25 }],
    cups: [{ x: 1405, y: 630, w: 195, h: 90 }],
    hints: [{ x: 295, y: 500, text: 'Spring här!' }, { x: 900, y: 460, text: 'Åk med hissen' }, { x: 1090, y: 200, text: 'Lågt i tak' }],
  },
  {
    name: 'Segelbåten',
    tips: ['Halva Tuss med den raka kanten uppåt är skrovet.', 'Snurra Tuss 45 grader och skär Lapp på snedden. Det tar två klipp.', 'Seglet ska stå ovanpå skrovet.'],
    text: 'Skrovet är runt undertill. Seglet är en trekant.',
    spawn: both([260, 640], [520, 640]),
    solids: [floor()],
    target: { polys: [halfUp(1140, 647), [1067, 501, 1213, 647, 1067, 647]], cov: 0.84, spill: 0.18 },
    hints: [{ x: 400, y: 420, text: 'Räcker inte ett klipp? Ta två!' }],
  },
  {
    name: 'Locket', pearlHome: true,
    tips: ['Gör en skål av Lapp och fånga båda pärlorna i den.', 'En håller knappen nere så att locket lyfter medan den andra häller.'],
    text: 'Två pärlor, en burk och ett lock som bara öppnas när någon trycker.',
    spawn: both([235, 640], [600, 640]),
    solids: [
      floor(0, 760), floor(980, 620), box(760, 760, 220, 160, 'wood'),
      box(850, 640, 50, 120, 'tin'),
      box(0, 610, 150, 110, 'denim'), box(320, 500, 230, 40, 'ruler'),
      box(1220, 610, 380, 110, 'denim'),
      box(1360, 570, 20, 40, 'tin'), box(1540, 570, 20, 40, 'tin'),
    ],
    hazards: [{ x: 766, y: 736, w: 84, h: 24 }, { x: 900, y: 736, w: 76, h: 24 }],
    movers: [{ x: 1346, y: 548, w: 228, h: 20, dx: 0, dy: -270, speed: 0.03, back: 0.02, sw: [0], style: 'lid' }],
    switches: [{ x: 1080, y: F, w: 100, color: 0 }],
    objs: [{ x: 440, y: 476, r: 23 }, { x: 500, y: 476, r: 23 }],
    cups: [{ x: 1380, y: 540, w: 160, h: 70 }],
    hints: [{ x: 1080, y: 570, text: 'Öppnar locket' }],
  },
  {
    name: 'Ugglan',
    tips: ['Tuss är huvudet. Lapp är öronen bakom.', 'Snurra Lapp 45 grader och låt Tuss bita av de två nedersta hörnen.', 'Sista bettet tar Tuss mitt upptill på Lapp, så att det blir två spetsar.'],
    text: 'Runt huvud och två spetsiga örontofsar. Nedtill får inget sticka ut!',
    spawn: both([240, 640], [480, 640]),
    solids: [floor(), box(960, 640, 400, 80, 'denim')],
    target: { polys: [worldPts(tussPts(), 1160, 567, 0), ears(1160, 567)], cov: 0.92, spill: 0.1, deco: 'owl', at: [1160, 567] },
    hints: [{ x: 1160, y: 410, text: 'Ho-hoo?' }, { x: 380, y: 420, text: 'Tuss klipper runda bett' }],
  },
  {
    name: 'Ut ur lådan',
    tips: ['Gör en smal Lapp som håller knappen i hålet medan Tuss går igenom.', 'Spring åt vänster på måttbandet så hålls dragkedjan öppen för kompisen.', 'Rid, hoppa och nåla fast för att nå hyllan. Knappen där startar hissen.'],
    text: 'Allt ni har lärt er på en gång. Ta er upp i ljuset!',
    spawn: both([110, 540], [380, 540]),
    solids: [
      floor(0, 790), { x: 790, y: F, w: 240, h: 200, style: 'belt', belt: 0 }, floor(1030, 570),
      box(0, 600, 220, 120, 'denim'), box(278, 600, 180, 120, 'denim'),
      box(690, 0, 50, 420, 'denim'),
      box(1240, 300, 360, 40, 'ruler'),
    ],
    belts: [{ x: 790, w: 240, dir: -1 }],
    movers: [
      { x: 695, y: 420, w: 40, h: 300, dx: 0, dy: -290, speed: 0.03, back: 0.012, sw: [0], belt: 0, style: 'zip' },
      { x: 1050, y: 717.5, w: 170, h: 26, dx: 0, dy: -417.5, speed: 0.006, sw: [1], cycle: true, wait: 90, style: 'lift' },
    ],
    switches: [{ x: 249, y: F, w: 56, color: 0 }, { x: 1520, y: 300, w: 80, latch: true, color: 1 }],
    hazards: [{ x: 1290, y: 700, w: 310, h: 20 }],
    sequins: [{ x: 1340, y: 235, who: 0 }, { x: 1430, y: 235, who: 1 }],
    hints: [
      { x: 249, y: 380, text: 'Håll öppet' },
      { x: 910, y: 480, text: 'Spring åt vänster' },
      { x: 1010, y: 220, text: 'Nåla fast' },
    ],
  },
  {
    name: 'Hårtorken', theme: TABLE,
    tips: ['Ställ dig i blåsten så lyfter du. Styr åt sidan högst upp.', 'Är du klippt väger du för lite för att blåsten ska få tag i dig. Laga dig först.'],
    text: 'Ni är ute på sybordet! Blåsten lyfter den som är hel.',
    spawn: both([200, 640], [400, 640]),
    solids: [floor(), box(0, 300, 550, 40, 'ruler'), box(950, 300, 650, 40, 'ruler')],
    fans: [{ x: 640, y: 130, w: 220 }],
    sequins: [{ x: 120, y: 225, who: 0 }, { x: 1440, y: 225, who: 1 }],
    hints: [{ x: 750, y: 420, text: 'Uppåt!' }],
  },
  {
    name: 'Lagom', theme: TABLE,
    tips: ['Springan är smalare än ni. Skär bort en bit i sidan, men inte för mycket.', 'Skär bort ungefär en tredjedel. Blåsten orkar inte lyfta en halv figur.'],
    text: 'Smal nog för springan, men stor nog för blåsten.',
    spawn: both([200, 640], [430, 640]),
    solids: [floor(), box(0, 340, 830, 40, 'denim'), box(942, 340, 658, 40, 'denim')],
    fans: [{ x: 800, y: 90, w: 172 }],
    sequins: [{ x: 420, y: 265, who: 0 }, { x: 1350, y: 265, who: 1 }],
    hints: [{ x: 1200, y: 540, text: 'Halva räcker inte' }],
  },
  {
    name: 'Granen', theme: TABLE,
    tips: ['Lapp är själva granen och Tuss är stammen.', 'Klipp Tuss på mitten, skär Lapp på snedden med två klipp och laga sedan Tuss.', 'Använd Lapps långa raka kant för att skära Tuss smal från båda sidor.'],
    text: 'En bred gran på en smal stam, mitt emellan paketen.',
    spawn: both([240, 640], [480, 640]),
    solids: [floor(), box(960, 656, 160, 64, 'gift'), box(1192, 656, 160, 64, 'gift')],
    target: { polys: [boxPts(1125, 640, 62, 80), tri(1156, 656)], cov: 0.82, spill: 0.17 },
    hints: [{ x: 1156, y: 370, text: 'Tomten kommer snart' }],
  },
  {
    name: 'Gungbrädan', theme: TABLE,
    tips: ['Den som står längst ut väger mest. Var motvikt åt kompisen.', 'En står längst ut till vänster. Den andra går åt höger, men inte ända ut, och hoppar upp på hyllan.'],
    text: 'Var motvikt åt varandra så når ni hyllorna.',
    spawn: both([140, 640], [320, 640]),
    solids: [floor(), box(0, 372, 390, 40, 'ruler'), box(1210, 372, 390, 40, 'ruler')],
    boards: [{ x: 800, y: 610, half: 330, th: 24, a0: 0 }],
    sequins: [{ x: 120, y: 300, who: 0 }, { x: 1480, y: 300, who: 1 }],
    hints: [{ x: 800, y: 400, text: 'Längst ut väger mest' }],
  },
  {
    name: 'Pärlfontänen', theme: TABLE,
    tips: ['Knuffa in pärlorna i blåsten, en från varje håll, så flyger de upp.', 'Flyg upp själv och knuffa pärlan åt höger när den svävar.'],
    text: 'Pärlor kan också flyga. Få båda till hyllan.',
    spawn: both([170, 640], [340, 640]),
    solids: [floor(), box(900, 350, 480, 40, 'ruler'), box(1340, 306, 20, 44, 'tin')],
    fans: [{ x: 660, y: 150, w: 210 }],
    objs: [{ x: 500, y: 695, r: 24 }, { x: 1230, y: 695, r: 24 }],
    cups: [{ x: 1000, y: 280, w: 340, h: 72 }],
    hints: [{ x: 1170, y: 230, text: 'Hit upp' }],
  },
  {
    name: 'Flygfisken', theme: TABLE,
    tips: ['Tuss är hel och blir kroppen. Lapp blir stjärtfenan.', 'Skär Lapp på snedden med två klipp av en halv Tuss. Laga sedan Tuss.', 'En trekantig Lapp är för liten för blåsten, men kan åka på Tuss huvud.'],
    text: 'Fisken bor högt upp. Hur får ni dit stjärtfenan?',
    spawn: both([200, 640], [430, 640]),
    solids: [floor(), box(940, 420, 660, 40, 'denim'), box(1140, 390, 110, 30, 'denim')],
    fans: [{ x: 690, y: 110, w: 210 }],
    target: { polys: [worldPts(tussPts(), 1195, 317, 0), tail(1354, 317)], cov: 0.86, spill: 0.15 },
    hints: [{ x: 350, y: 430, text: 'Klipp klart här nere' }],
  },
  {
    name: 'Rullbanan', theme: TABLE, pearlHome: true,
    tips: ['Ställ dig långt ut till höger så lutar brädan mot koppen.', 'Kompisen knuffar ner pärlan från linjalen. Hoppa när pärlan kommer rullande!'],
    text: 'Pärlan ska rulla över brädan. Hoppa när den kommer!',
    spawn: both([200, 520], [900, 480]),
    solids: [floor(), box(0, 590, 150, 130, 'denim'), box(310, 440, 160, 30, 'ruler'), box(1330, 650, 20, 70, 'tin')],
    boards: [{ x: 800, y: 620, half: 330, th: 24, a0: 0.12 }],
    objs: [{ x: 420, y: 415, r: 24 }],
    cups: [{ x: 1140, y: 640, w: 190, h: 80 }],
    hints: [{ x: 1235, y: 560, text: 'Kopp' }, { x: 800, y: 400, text: 'Tippa åt höger' }],
  },
  {
    name: 'Sista stygnet', theme: TABLE,
    tips: ['En skär sig lagom smal, flyger upp genom springan och trycker på knappen.', 'Knappen öppnar dragkedjan. Hoppa ner igen och gå igenom båda två.', 'Laga er och turas om att vara motvikt på gungbrädan.'],
    text: 'Blåst, springa, dragkedja och gungbräda. Nu syr ni ihop det!',
    spawn: both([420, 640], [600, 640]),
    solids: [
      floor(), box(0, 340, 184, 40, 'denim'), box(296, 340, 304, 40, 'denim'),
      box(760, 0, 50, 420, 'denim'), box(1440, 380, 160, 40, 'ruler'),
    ],
    fans: [{ x: 154, y: 90, w: 172 }],
    movers: [{ x: 765, y: 420, w: 40, h: 300, dx: 0, dy: -290, speed: 0.03, back: 0.012, sw: [0], style: 'zip' }],
    switches: [{ x: 500, y: 340, w: 90, latch: true, color: 0 }],
    boards: [{ x: 1130, y: 610, half: 270, th: 24, a0: 0 }],
    sequins: [{ x: 1500, y: 310 }, { x: 935, y: 228 }],
    hints: [{ x: 240, y: 560, text: 'Lagom smal' }, { x: 1130, y: 470, text: 'Motvikt!' }],
  },
];

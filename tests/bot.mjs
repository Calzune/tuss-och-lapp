// Spelar igenom alla banor med skriptade knapptryckningar och kontrollerar att de går att klara.
import { LEVELS } from '../js/levels.js';
import { buildLevel, initState, step, IN, hashState, worldPts } from '../js/sim.js';

const T = 0, P = 1; // Tuss, Lapp
export class Bot {
  constructor(level) {
    this.w = buildLevel(LEVELS[level]); this.s = initState(this.w, level); this.log = []; this.inputs = [];
    this.keep = [0, 0]; this.maxMs = 0;
  }
  tick(a = 0, b = 0) {
    const i = [a | this.keep[0], b | this.keep[1]];
    this.inputs.push(i[0], i[1]);
    const ev = step(this.w, this.s, i);
    for (const e of ev) if (!['land', 'jump', 'mover', 'swoff', 'unpin'].includes(e.t)) this.log.push(this.s.f + ':' + e.t + e.i);
    return ev;
  }
  one(i, b) { return i ? this.tick(0, b) : this.tick(b, 0); }
  wait(n) { while (n-- > 0) this.tick(); return this; }
  c(i) { return this.s.ch[i]; }
  walk(i, x, max = 400, tol = 3) {
    for (let k = 0; k < max; k++) {
      const d = x - this.c(i).x, v = this.c(i).vx;
      const stop = (v * Math.abs(v)) / (2 * 3400);
      if (Math.abs(d) < tol && Math.abs(v) < 60) { this.wait(3); for (let q = 0; q < 90 && this.c(i).gr < 5; q++) this.tick(); return this; }
      const e = d - stop;
      this.one(i, Math.abs(e) < 1 ? 0 : e > 0 ? IN.R : IN.L);
    }
    throw new Error(`walk ${i} -> ${x} stannade vid ${this.c(i).x.toFixed(0)},${this.c(i).y.toFixed(0)}`);
  }
  hop(i, x, hold = 40, max = 160) { // hoppa mot x
    let air = false;
    for (let k = 0; k < max; k++) {
      const d = x - this.c(i).x, v = this.c(i).vx, stop = (v * Math.abs(v)) / (2 * 2300);
      const e = d - stop;
      this.one(i, (k < hold ? IN.JUMP : 0) | (Math.abs(e) < 2 ? 0 : e > 0 ? IN.R : IN.L));
      if (k > 3 && this.c(i).gr < 5) air = true;
      if (air && this.c(i).gr >= 5) return this;
    }
    return this;
  }
  drift(i, x, max = 300) { // styr i luften tills figuren landat
    for (let k = 0; k < max; k++) {
      const c = this.c(i), e = x - c.x - (c.vx * Math.abs(c.vx)) / 4600;
      this.one(i, Math.abs(e) < 3 ? 0 : e > 0 ? IN.R : IN.L);
      if (k > 10 && (c.hg || (c.gr >= 5 && Math.abs(x - c.x) < 90))) return this;
    }
    throw new Error(`drift ${i} hamnade vid ${this.c(i).x.toFixed(0)},${this.c(i).y.toFixed(0)}`);
  }
  leap(i, from, to) { // spring och hoppa när x = from
    const dir = to > from ? 1 : -1;
    for (let k = 0; k < 300 && (from - this.c(i).x) * dir > 0; k++) this.one(i, dir > 0 ? IN.R : IN.L);
    return this.hop(i, to);
  }
  rot(i, deg, max = 300) {
    const goal = (deg * Math.PI) / 180;
    for (let k = 0; k < max; k++) {
      let d = goal - this.c(i).a;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      if (Math.abs(d) < 0.05) return this.wait(12);
      this.one(i, d > 0 ? IN.ROTR : IN.ROTL);
      if (Math.abs(d) < 0.35) this.tick();
    }
    throw new Error(`rot ${i} ${deg} fastnade vid ${((this.c(i).a * 180) / Math.PI).toFixed(0)}`);
  }
  cut(i) { this.one(i, IN.CUT); return this.wait(12); }
  mend(i) { for (let k = 0; k < 22; k++) this.one(i, IN.MEND); return this.wait(20); }
  info() { return this.s.ch.map((c) => `(${c.x.toFixed(0)},${c.y.toFixed(0)} a${((c.a * 180) / Math.PI).toFixed(0)} A${c.sh.area.toFixed(0)})`).join(' ') + ` fyllt ${(this.s.fill * 100).toFixed(0)}% spill ${(this.s.spill * 100).toFixed(0)}% ob ${this.s.ob.map((o) => o.x.toFixed(0) + ',' + o.y.toFixed(0)).join(' ')} win ${this.s.win}`; }
}

// Halvera Tuss mot Lapp. Lapp står på x, Tuss kommer från vänster. Resultat: vänster halva kvar.
function halveTuss(b, x) {
  b.walk(P, x); b.walk(T, x - 73, 400, 1.5); b.cut(P);
}

// Tuss klipper en skål ur Lapp och Lapp vrider öppningen uppåt
function bowl(b, x) { b.walk(P, x); b.walk(T, x - 80, 400, 2); b.cut(T); b.rot(P, 90); }
// Tuss klättrar upp på hyllan till vänster och knuffar ner pärlan
function pushPearl(b, j = 0) {
  b.walk(T, 235); b.hop(T, 73); b.wait(4); b.walk(T, 130); b.hop(T, 310); b.wait(5);
  for (let k = 0; k < 200 && b.s.ob[j].y < 510; k++) b.tick(k % 3 ? IN.R : 0, 0);
  b.wait(50);
}
// Lapp lutar skålen 45 grader, går fram över kanten och häller
function pour(b) {
  b.rot(P, 130); for (let k = 0; k < 30; k++) b.tick(0, IN.R);
  b.rot(P, 165); b.wait(50);
}
// Sväva vid x, vänta tills figuren nått höjden y
function fly(b, i, x, y, max = 400, tol = 30) {
  for (let k = 0; k < max; k++) {
    const c = b.c(i), d = x - c.x, e = d - (c.vx * Math.abs(c.vx)) / 4600;
    if (c.y < y && Math.abs(d) < tol + 20) return;
    b.one(i, (k < 4 ? 0 : 0) | (Math.abs(e) < 2 ? 0 : e > 0 ? IN.R : IN.L));
  }
  throw new Error(`fly ${i} nådde bara ${b.c(i).x.toFixed(0)},${b.c(i).y.toFixed(0)}`);
}
// Spring från x, hoppa och ta tag i öglan k
function grab(b, i, from, k = 0) {
  const h = b.w.hooks[k], dir = h.x > from ? 1 : -1;
  for (let q = 0; q < 200 && (from - b.c(i).x) * dir > 0; q++) b.one(i, dir > 0 ? IN.R : IN.L);
  for (let q = 0; q < 70 && !b.c(i).hg; q++) { const e = h.x - b.c(i).x; b.one(i, IN.JUMP | (e > 8 ? IN.R : e < -8 ? IN.L : 0)); }
  if (b.c(i).hg !== k + 1) throw new Error(`grab ${i} missade öglan ${k}: ${b.info()}`);
}
// Gunga i takt tills figuren är förbi x på väg uppåt, släpp och styr mot goal
function swing(b, i, x, goal, max = 900) {
  const h = b.w.hooks[b.c(i).hg - 1], dir = goal > h.x ? 1 : -1;
  for (let q = 0; q < max; q++) {
    const c = b.c(i);
    if ((c.x - x) * dir > 0 && c.vx * dir > 0 && c.vy < 0) { for (let k = 0; k < 14; k++) b.one(i, IN.JUMP | (dir > 0 ? IN.R : IN.L)); return b.drift(i, goal); }
    b.one(i, (Math.abs(c.vx) < 5 ? dir > 0 : c.vx > 0) ? IN.R : IN.L);
  }
  throw new Error(`swing ${i} nådde inte ${x}: ${b.info()}`);
}
// Lapp blir en trekant: halv Tuss skär två gånger på snedden, sedan lagas Tuss
function triLapp(b, away = 800) {
  halveTuss(b, 560); b.rot(T, 135); b.walk(T, 581, 300, 1); b.cut(T); b.walk(T, 380);
  b.rot(P, -90); b.rot(T, 45); b.walk(T, 539, 300, 1); b.cut(T); b.walk(T, away); b.mend(T);
}
export const PLAYS = [
  (b) => {
    b.walk(T, 530); b.hop(T, 800); b.walk(T, 900); b.hop(T, 1100); b.walk(T, 1390); b.hop(T, 1390); b.walk(T, 1300);
    b.walk(P, 530); b.hop(P, 700); b.walk(P, 900); b.hop(P, 1100);
    b.walk(P, 1480); b.hop(T, 1480); b.wait(5); b.hop(T, 1480);
  },
  (b) => { halveTuss(b, 560); b.walk(P, 300); b.rot(T, 90); b.walk(T, 1180, 400, 2); b.wait(60); },
  (b) => {
    halveTuss(b, 350); b.rot(T, 90); b.walk(T, 1200); b.wait(120); b.walk(P, 1300); b.hop(P, 1490); b.wait(5);
    b.walk(T, 1390); b.mend(T); b.hop(T, 1390); b.wait(10);
  },
  (b) => {
    bowl(b, 640); b.walk(P, 578, 400, 2); pushPearl(b);
    b.walk(P, 700); b.leap(P, 850, 1080); b.wait(20); b.walk(P, 1090); b.hop(P, 1240); b.wait(20); b.walk(P, 1250);
    pour(b); b.wait(60);
  },
  (b) => {
    halveTuss(b, 560); // vänster halva, rak kant åt höger
    b.walk(T, 530, 300, 1); b.cut(T); b.walk(T, 400); b.rot(P, 180); b.walk(T, 530, 300, 1); b.cut(T);
    b.walk(T, 380); b.walk(P, 840); b.hop(P, 990); b.walk(P, 1106, 200, 2.5); b.wait(20);
    b.rot(T, 90); b.walk(T, 830); b.hop(T, 960); b.walk(T, 1106, 200, 2); b.wait(60);
  },
  (b) => { // Nålsögat: Tuss halveras och klipper Lapp smal, Lapp hoppar ner i brunnen
    b.walk(P, 800); b.walk(T, 380); b.hop(T, 590, 20); b.wait(5); b.walk(P, 690);
    b.walk(T, 617, 300, 1.5); b.cut(P);
    b.walk(T, 690 - 24, 300, 1); b.cut(T); b.walk(T, 590); b.rot(P, 180); b.walk(T, 690 - 24, 300, 1); b.cut(T);
    b.walk(T, 900); b.walk(P, 499, 300, 2); b.wait(60);
    b.walk(T, 1300); b.wait(5); b.walk(T, 1200);
    b.hop(P, 600); b.walk(P, 900); b.walk(P, 1490); b.hop(P, 1490, 40);
    b.mend(T); b.walk(T, 1490); b.hop(T, 1490); b.wait(5);
    if (!b.s.sq[1]) { b.mend(P); b.hop(P, 1490); }
  },
  (b) => { // Nåla fast: rid, hoppa, nåla, hoppa vidare - åt båda hållen
    const lift = (base, top, x, goal) => {
      const o = (i, m) => (i ? [0, m] : [m, 0]);
      b.walk(base, x); b.walk(top, x + (goal < x ? 175 : -175)); b.hop(top, x); b.wait(10);
      for (let k = 0; k < 22; k++) b.tick(...o(base, IN.JUMP));
      b.keep = o(base, IN.PIN); b.wait(12);
      b.hop(top, goal); b.wait(10); b.walk(top, goal); b.keep = [0, 0]; b.wait(30);
    };
    lift(P, T, 335, 100); b.walk(T, 330); b.wait(40); lift(T, P, 1265, 1500); b.wait(10);
  },
  (b) => { // Måttbandet: halv Tuss åker hiss, Lapp springer
    halveTuss(b, 720); b.rot(T, 90); b.walk(T, 900);
    for (let k = 0; k < 220; k++) b.tick(0, IN.L);
    b.keep = [0, IN.L];
    for (let k = 0; k < 500 && b.s.ob[0].x < 1405; k++) b.tick(b.c(T).x > b.s.ob[0].x - 95 && k % 4 === 0 ? 0 : IN.R, 0);
    b.keep = [0, 0]; b.wait(150);
  },
  (b) => { // Segelbåten: två sneda klipp ger seglet
    halveTuss(b, 560); b.rot(T, 135); b.walk(T, 581, 300, 1); b.cut(T); b.walk(T, 380);
    b.rot(P, -90); b.rot(T, 45); b.walk(T, 539, 300, 1); b.cut(T);
    b.walk(T, 900); b.rot(T, -90); b.walk(T, 1140, 300, 1.5); b.rot(P, 0);
    b.walk(P, 850); b.leap(P, 900, 1140); b.wait(5); b.walk(P, 1140, 200, 2); b.wait(60);
  },
  (b) => { // Locket
    bowl(b, 690); b.walk(P, 628, 400, 2); pushPearl(b, 1);
    for (let k = 0; k < 200 && b.s.ob[0].y < 510; k++) b.tick(k % 3 ? IN.R : 0, 0);
    b.wait(40); b.walk(P, 560); b.leap(P, 770, 1060); b.wait(20); b.walk(P, 1130); b.hop(P, 1275); b.wait(20);
    b.walk(T, 640); b.leap(T, 780, 1080); b.walk(T, 1080); b.wait(60);
    b.walk(P, 1280, 200); pour(b); b.wait(60);
  },
  (b) => { // Ugglan: klipp av två hörn och ta ett bett upptill
    for (const a of [-45, -135]) { b.walk(T, 800); b.walk(P, 560); b.rot(P, a); b.walk(T, 698, 300, 1); b.cut(T); }
    b.walk(T, 800); b.rot(P, 90); b.walk(T, 560 + 103, 300, 1.5); b.cut(T);
    b.walk(T, 850); b.rot(P, 0); b.walk(T, 400); b.walk(P, 850); b.hop(P, 1160); b.walk(P, 1160, 200, 1.5);
    b.walk(T, 860); b.hop(T, 1010); b.walk(T, 1160, 200, 1.5); b.wait(60);
  },
  (b) => { // Ut ur lådan
    b.walk(P, 616); b.walk(T, 543, 300, 1); b.cut(P); // Tuss halv, rak kant åt höger
    b.walk(T, 586, 300, 1); b.cut(T); b.walk(T, 535); b.rot(P, 180); b.walk(T, 586, 300, 1); b.cut(T);
    b.walk(T, 640); b.walk(P, 540); b.hop(P, 390); b.wait(5); b.walk(P, 249, 300, 2); b.wait(60);
    b.walk(T, 860); for (let k = 0; k < 40; k++) b.tick(IN.L, 0);
    b.keep = [IN.L, 0]; b.hop(P, 380); b.wait(4); b.walk(P, 1100); b.keep = [0, 0]; b.wait(30);
    b.walk(T, 1000); b.mend(T); b.mend(P); b.walk(P, 1150); b.walk(T, 1070); b.hop(T, 1150); b.wait(10);
    for (let k = 0; k < 22; k++) b.tick(0, IN.JUMP);
    b.keep = [0, IN.PIN]; b.wait(12); b.hop(T, 1400); b.wait(10); b.walk(T, 1500); b.keep = [0, 0]; b.wait(20);
    b.walk(P, 980);
    for (let k = 0; k < 900 && !(b.s.mv[1].t < 0.01 && b.s.mv[1].z > 70); k++) b.tick();
    b.walk(P, 1135);
    for (let k = 0; k < 900 && b.s.mv[1].t < 0.999; k++) b.tick();
    b.walk(P, 1430); b.walk(T, 1340); b.wait(20);
  },
  (b) => { // Hårtorken
    fly(b, T, 750, 215); b.drift(T, 330); b.walk(T, 120); b.walk(P, 560); fly(b, P, 750, 215); b.drift(P, 1160); b.walk(P, 1440); b.wait(20);
  },
  (b) => { // Lagom: båda klipps till ungefär två tredjedelar
    halveTuss(b, 560); b.walk(T, 530, 300, 1); b.cut(T); b.walk(T, 380); b.mend(T); // Lapp ca 70 %
    b.walk(T, 560 - 59, 300, 1.5); b.cut(P); b.walk(T, 380); // Tuss ca 74 %
    const mid = (i) => { const v = b.c(i).sh.p, c = Math.cos(b.c(i).a), s = Math.sin(b.c(i).a); let lo = 1e9, hi = -1e9; for (let k = 0; k < v.length; k += 2) { const x = c * v[k] - s * v[k + 1]; lo = Math.min(lo, x); hi = Math.max(hi, x); } return [(lo + hi) / 2, hi - lo]; };
    for (const [i, out] of [[P, 1350], [T, 420]]) { const x = 886 - mid(i)[0]; b.walk(i, i === P ? 780 : 740); fly(b, i, x, 215, 400, 3); b.drift(i, out > 900 ? 1060 : 700); b.walk(i, out); }
    b.wait(20);
  },
  (b) => { // Granen
    triLapp(b); b.rot(P, 45); b.walk(P, 560); b.walk(T, 591, 300, 1); b.cut(P); b.walk(T, 700); b.rot(T, 180); b.walk(T, 591, 300, 1); b.cut(P);
    b.walk(T, 800); b.rot(T, 90); b.rot(T, 0); b.walk(T, 890); b.hop(T, 1040); b.walk(T, 1156, 200, 2);
    b.rot(P, 135); b.walk(P, 830); b.hop(P, 985); b.walk(P, 1156, 300, 2); b.wait(60);
  },
  (b) => { // Gungbrädan
    b.walk(P, 380); b.hop(P, 560); b.walk(P, 800); b.walk(T, 380); b.hop(T, 520); b.walk(T, 500); b.wait(20);
    b.walk(P, 1060); b.wait(20); b.hop(P, 1290); b.walk(P, 1480); b.walk(P, 1190); b.wait(60);
    b.walk(P, 1180); b.hop(P, 1090); b.walk(P, 1115); b.walk(T, 560); b.wait(70); b.hop(T, 310); b.walk(T, 120); b.wait(20);
  },
  (b) => { // Pärlfontänen
    fly(b, T, 760, 230, 500, 10); b.drift(T, 980); b.walk(T, 1200); b.hop(T, 1440); b.walk(T, 1450);
    for (let k = 0; k < 400 && b.s.ob[1].x > 790; k++) b.tick(k % 3 ? IN.L : 0, 0);
    b.walk(T, 1000, 200, 20);
    for (let k = 0; k < 400 && b.s.ob[0].x < 740; k++) b.tick(0, k % 3 ? IN.R : 0);
    b.walk(P, 560, 200, 20); b.wait(60);
    for (let k = 0; k < 2400 && !b.s.win; k++) { // Lapp flyger upp till vänster om pärlorna och knuffar åt höger
      const c = b.c(P), left = b.s.ob.filter((o) => !o.inn);
      if (!left.length) { b.tick(); continue; }
      const o = left[0];
      let m = 0;
      if (c.x > 900) m = IN.R; // av hyllan och runt
      else if (c.y > 260) m = c.x < 668 ? IN.R : c.x > 690 ? IN.L : 0;
      else m = o.y < 420 ? IN.R : 0;
      if (c.x > 1235 && c.y < 300) m = IN.R | (k % 40 < 30 ? IN.JUMP : 0);
      if (c.x > 900 && c.y > 400) m = IN.L;
      b.tick(0, m);
    }
  },
  (b) => { // Flygfisken
    triLapp(b, 300); b.rot(P, 135); b.rot(T, 0); b.walk(T, 590); b.walk(P, 440); b.hop(P, 590); b.wait(10); fly(b, T, 795, 190, 500, 6); b.drift(T, 1010); b.wait(20);
    b.walk(P, 1090); b.hop(P, 1260); b.walk(P, 1450); b.rot(P, 45); b.hop(T, 1195); b.walk(T, 1195, 200, 2); b.walk(P, 1354, 200, 2); b.wait(60);
  },
  (b) => { // Rullbanan
    b.walk(P, 1050); b.wait(30); b.walk(T, 230); b.hop(T, 80); b.walk(T, 130); b.hop(T, 300); b.wait(5);
    for (let k = 0; k < 200 && b.s.ob[0].y < 450; k++) b.tick(k % 3 ? IN.R : 0, 0);
    for (let k = 0; k < 400 && b.s.ob[0].x < b.c(P).x - 175; k++) b.tick();
    b.hop(P, 1050); b.wait(120);
  },
  (b) => { // Sista stygnet
    b.walk(P, 600); b.walk(T, 497, 300, 1.5); b.cut(P); b.walk(T, 380); fly(b, T, 255, 215, 500, 3); b.drift(T, 390); b.walk(T, 500); b.wait(20);
    b.walk(T, 680, 300, 8); b.mend(T); b.walk(P, 780); b.hop(P, 950); b.walk(P, 1130); b.walk(T, 780); b.hop(T, 900); b.walk(T, 885); b.wait(30);
    b.walk(P, 1330); b.wait(20); b.hop(P, 1510); b.wait(5); b.walk(P, 1352, 300, 6); b.wait(5); b.walk(T, 925); b.wait(80); b.walk(P, 1385, 300, 6); b.wait(80); b.hop(T, 930); b.wait(20);
  },
  (b) => { // Garngungan
    b.walk(P, 470); grab(b, P, 580); swing(b, P, 520, 170); b.walk(P, 110);
    b.walk(T, 470); grab(b, T, 580); swing(b, T, 960, 1170); if (!b.c(T).hg) { b.walk(T, 1090); grab(b, T, 1100, 1); } swing(b, T, 1400, 1500); b.wait(20);
  },
  (b) => { // Lättast upp
    const both = () => {
      for (let k = 0; k < 60 && !(b.c(T).hg && b.c(P).hg); k++) b.tick(b.c(T).hg ? 0 : IN.JUMP, b.c(P).hg ? 0 : IN.JUMP);
      b.wait(150);
    };
    halveTuss(b, 560); b.walk(T, 600); b.walk(P, 1010); b.walk(T, 610); both(); for (let k = 0; k < 40; k++) b.tick(k < 30 ? IN.JUMP : 0, 0);
    b.wait(60); for (let k = 0; k < 3; k++) b.tick(IN.JUMP | IN.R, IN.JUMP | IN.L); for (let k = 0; k < 60; k++) b.tick(IN.R, IN.L); b.wait(40);
    b.walk(T, 480, 400, 20); b.wait(20); b.walk(P, 880); b.walk(T, 850, 300, 2); b.cut(T); b.walk(T, 600); b.mend(T); b.walk(T, 590); b.walk(P, 1000); both();
    for (let k = 0; k < 40; k++) b.tick(0, k < 30 ? IN.JUMP : 0); b.wait(20);
  },
  (b) => { // Knapphålet
    for (const i of [T, P]) { for (let k = 0; k < 200 && b.c(i).x < 800; k++) b.one(i, IN.R); b.drift(i, 1100); }
    for (let k = 0; k < 90; k++) b.tick(0, b.c(P).x > 900 ? (b.c(P).x < 1310 ? IN.R : IN.L) : 0);
    b.wait(30); b.walk(P, 250); b.leap(T, 1160, 1420); b.walk(T, 1520); b.wait(20);
  },
  (b) => { // Magnetkranen
    halveTuss(b, 440); b.rot(T, 90); b.walk(T, 100, 400, 8); b.wait(60);
    b.walk(P, 820); b.wait(200);
    for (let k = 0; k < 40; k++) b.tick(IN.R, 0);
    b.wait(120);
  },
  (b) => { // Ficklampan
    b.leap(P, 380, 700); b.wait(5); b.walk(P, 720); b.leap(P, 790, 1060); b.walk(P, 1110); b.leap(P, 1125, 1400); b.walk(P, 1524);
    b.walk(T, 300); b.leap(T, 325, 600); b.walk(T, 650); b.leap(T, 685, 960); for (let k = 0; k < 90; k++) b.tick(b.c(T).x < 1100 ? IN.R : 0, 0); b.walk(T, 1400 - 290, 200, 12); b.leap(T, 1125, 1390); b.walk(T, 1375); b.wait(20);
  },
  (b) => { // Fel storlek: halva Tuss platt genom väggen, på högkant genom golvet
    halveTuss(b, 390); b.rot(T, 90); for (let k = 0; k < 200 && b.c(T).x < 560; k++) b.tick(IN.L, 0);
    b.drift(T, 720); b.walk(T, 720); b.rot(T, 180); b.leap(T, 745, 990); b.wait(40); b.walk(T, 880, 300, 10);
    for (let k = 0; k < 100 && b.c(T).x < 1000; k++) b.tick(b.c(T).x > 850 ? IN.L : IN.R, 0);
    b.drift(T, 1300); b.walk(T, 1230); b.wait(30); b.walk(T, 1380); b.mend(T); b.hop(T, 1380);
    b.walk(P, 720); b.leap(P, 730, 980); b.walk(P, 1500); b.hop(P, 1500); b.wait(20);
  },
  (b) => { // Plus och minus
    b.walk(T, 330); b.walk(P, 420); for (let k = 0; k < 300 && b.s.ob[0].x < 640; k++) b.tick(0, k % 3 ? IN.R : 0);
    b.walk(P, 480, 200, 20); b.wait(90); b.walk(T, 120); b.wait(90);
    b.walk(P, 1285); b.walk(T, 1170); b.hop(T, 1270); b.wait(5); b.hop(T, 1480); b.walk(T, 1520); b.wait(100);
  },
  (b) => { // Skuggtrappan: Tuss lyser på nästa steg, Lapp hoppar
    const aim = (x, y) => { b.rot(T, (Math.atan2(y - b.c(T).y, x - b.c(T).x) * 180) / Math.PI - 180); };
    const st = [[405, 601], [575, 458], [800, 318], [1025, 458], [1195, 601]];
    b.walk(P, 180); b.walk(T, 800);
    aim(...st[0]); b.leap(P, 200, 405);
    for (let k = 1; k < 5; k++) { // sikta och hoppa samtidigt
      const goal = Math.atan2(st[k][1] - b.c(T).y, st[k][0] - b.c(T).x) - Math.PI;
      let left = 0;
      for (let q = 0; q < 70; q++) {
        let d = goal - b.c(T).a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        const r = Math.abs(d) < 0.06 ? 0 : d > 0 ? IN.ROTR : IN.ROTL;
        const c = b.c(P), e = st[k][0] - c.x - (c.vx * Math.abs(c.vx)) / 4600;
        if (Math.abs(d) < 0.35) left++;
        b.tick(r, left ? (left < 34 ? IN.JUMP : 0) | (Math.abs(e) < 3 ? 0 : e > 0 ? IN.R : IN.L) : 0);
        if (left > 12 && c.gr >= 5) break;
      }
    }
    b.hop(P, 1430); b.walk(P, 1430); b.wait(60); b.walk(P, 1515); b.hop(P, 1520); b.walk(T, 1300); b.walk(T, 1480); b.wait(20);
  },
  (b) => { // Nyckelhålet
    halveTuss(b, 560); b.rot(T, 15); b.walk(T, 516, 300, 1); b.cut(T); b.walk(T, 360);
    b.walk(T, 760 - 80, 400, 8); // över till andra sidan om Lapp
    b.rot(T, 165); b.walk(T, 604, 300, 1); b.cut(T);
    b.rot(T, 90); b.rot(P, 90); b.walk(P, 660, 300, 8);
    for (const i of [P, T]) { for (let k = 0; k < 200 && b.c(i).x < 840; k++) b.one(i, IN.R); b.drift(i, 1010); }
    b.rot(P, 0); b.leap(P, 1040, 1230); b.walk(P, 1290, 300, 2); b.mend(T); b.rot(T, 0); b.walk(T, 1060); b.hop(T, 1190); b.wait(6); b.hop(T, 1290); b.walk(T, 1290, 200, 2); b.wait(60);
  },
  (b) => { // Ut genom dörren
    b.walk(P, 170); grab(b, P, 235); swing(b, P, 590, 800); b.walk(P, 885); b.walk(T, 170); grab(b, T, 235);
    for (let k = 0; k < 900; k++) { const c = b.c(T); if (c.x > 555 && c.vx > 0 && c.vy < 0) break; b.tick(c.vx >= 0 ? IN.R : IN.L, 0); }
    for (let k = 0; k < 200 && !(k > 10 && b.c(T).gr >= 5); k++) { const c = b.c(T); b.tick((k < 14 ? IN.JUMP : 0) | (c.x + (c.vx * Math.abs(c.vx)) / 4600 < 715 ? IN.R : IN.L), 0); }
    b.wait(20); b.walk(T, 808, 300, 2); b.cut(P); // vänster halva på högkant
    for (let k = 0; k < 200 && b.c(T).x < 1000; k++) b.tick(b.c(T).x > 890 ? IN.L : IN.R, 0);
    b.drift(T, 1200); b.walk(T, 1490, 300, 20); b.wait(20); b.mend(T); b.walk(T, 1100); b.walk(P, 1040); b.rot(P, -22);
    b.hop(T, 1240); b.wait(4); b.walk(T, 1250, 200, 8); b.hop(T, 1355); b.wait(4); b.walk(T, 1345, 100, 8);
    for (let k = 0; k < 90 && b.s.lt[2] < 40; k++) b.tick(0, IN.ROTL);
    b.hop(T, 1245); b.wait(3); b.leap(T, 1280, 1500); b.wait(5); b.walk(T, 1522, 200, 10); b.rot(P, 0);
    b.walk(P, 1095, 200, 8); for (let k = 0; k < 900 && b.c(P).y > 145; k++) b.tick();
    b.walk(T, 1526, 100, 8); if (!b.s.sk) { b.hop(P, 1090, 12); b.wait(3); } b.rot(P, 60); b.leap(P, 1120, 1250); b.leap(P, 1270, 1500); b.wait(5); b.walk(P, 1480, 200, 20); b.hop(P, 1500); b.wait(30);
  },
];

// Gömda knappar: Lapp står på x, Tuss hoppar från huvudet
const stack = (x, from = -170) => (b) => { b.walk(P, x, 600, 8); b.walk(T, x + from, 600, 8); b.hop(T, x); b.wait(5); b.hop(T, x); b.wait(10); };
const climbLeft = (b) => { b.walk(T, 235); b.hop(T, 73); b.wait(5); };
export const SECRETS = [
  stack(90, 170), stack(800), stack(440), (b) => { climbLeft(b); b.hop(T, 73); }, stack(700),
  (b) => { b.walk(T, 380); b.hop(T, 560); b.wait(5); stack(700)(b); },
  (b) => {
    b.walk(P, 800); b.walk(T, 630); b.hop(T, 800); b.wait(10); for (let k = 0; k < 22; k++) b.tick(0, IN.JUMP);
    b.keep = [0, IN.PIN]; b.wait(12); b.hop(T, 800); b.wait(5);
  },
  (b) => { b.leap(T, 1230, 1480); b.wait(5); b.walk(T, 1524, 300, 8); b.hop(T, 1524); b.wait(5); },
  stack(1520),
  (b) => { climbLeft(b); b.walk(T, 120); b.hop(T, 330); b.wait(5); b.leap(T, 570, 760); },
  stack(90, 170),
  (b) => { b.walk(T, 130); b.walk(P, 330); b.walk(P, 130); b.walk(T, 330); b.hop(T, 130); b.wait(5); b.hop(T, 130); b.wait(5); },
  (b) => { fly(b, T, 750, 215); b.drift(T, 1160); b.walk(T, 1524, 400, 8); b.hop(T, 1524); b.wait(5); },
  (b) => {
    halveTuss(b, 560); b.walk(T, 530, 300, 1); b.cut(T); b.walk(T, 380); b.mend(T); b.walk(T, 501, 300, 1.5); b.cut(P); b.walk(T, 380);
    b.walk(T, 740); fly(b, T, 900, 215, 400, 3); b.drift(T, 700); b.walk(T, 90, 400, 8); b.hop(T, 90); b.wait(5);
  },
  (b) => { for (const i of [P, T]) { b.walk(i, i ? 830 : 800); b.hop(i, 1030); b.wait(5); b.walk(i, 1090, 300, 10); b.hop(i, 1270); b.wait(5); b.walk(i, 1300, 300, 10); b.hop(i, i ? 1480 : 1440); b.wait(5); } stack(1520, -160)(b); },
  (b) => { b.walk(P, 380); b.hop(P, 560); b.walk(P, 800); b.walk(T, 380); b.hop(T, 520); b.walk(T, 500); b.wait(20); b.walk(P, 1060); b.wait(20); b.hop(P, 1290); b.walk(P, 1524, 400, 8); b.hop(P, 1524); b.wait(5); },
  (b) => { fly(b, T, 760, 230, 500, 10); b.drift(T, 980); b.walk(T, 1180, 300, 10); b.leap(T, 1290, 1500); },
  (b) => { fly(b, T, 795, 190, 500, 6); b.drift(T, 1010); b.walk(T, 1040); b.hop(T, 1190); b.wait(5); b.walk(T, 1230, 200, 10); b.hop(T, 1330); b.walk(T, 1524, 300, 8); b.hop(T, 1524); b.wait(5); },
  (b) => { b.walk(T, 230); b.hop(T, 80); b.walk(T, 130); b.hop(T, 380); b.wait(5); b.hop(T, 385); b.wait(5); },
  (b) => { b.walk(P, 600); b.walk(T, 497, 300, 1.5); b.cut(P); b.walk(T, 380); fly(b, T, 255, 215, 500, 3); b.drift(T, 110); b.walk(T, 90, 200, 8); b.hop(T, 90); b.wait(5); },
  (b) => { b.walk(P, 470); grab(b, P, 580); swing(b, P, 520, 170); b.walk(P, 90); b.hop(P, 90); b.wait(5); },
  stack(800),
  (b) => { for (let k = 0; k < 200 && b.c(T).x < 800; k++) b.one(T, IN.R); for (let k = 0; k < 200 && b.c(T).x > 500; k++) b.one(T, b.c(T).x < 1310 ? IN.R : IN.L); b.wait(40); b.walk(T, 200); b.leap(T, 330, 560); },
  (b) => { b.walk(P, 330, 300, 8); b.walk(T, 480, 300, 8); b.hop(T, 330); b.wait(5); b.hop(T, 110); b.walk(T, 100, 200, 10); b.wait(5); },
  (b) => { b.walk(T, 300); b.leap(T, 325, 600); b.walk(T, 650); b.leap(T, 685, 960); b.leap(T, 1150, 1480); b.wait(5); },
  stack(440), (b) => { b.walk(P, 1285, 600); b.walk(T, 1170, 600); b.hop(T, 1270); b.wait(5); b.hop(T, 1480); b.walk(T, 1524, 200, 8); b.hop(T, 1524); b.wait(5); },
  (b) => {
    const aim = (x, y) => b.rot(T, (Math.atan2(y - b.c(T).y, x - b.c(T).x) * 180) / Math.PI - 180);
    b.walk(P, 180); aim(405, 601); b.leap(P, 200, 405);
    for (const [x, y] of [[575, 458], [800, 318]]) { for (let k = 0; k < 40 && !b.s.lt[y < 400 ? 2 : 1]; k++) b.tick(IN.ROTR, 0); b.tick(IN.ROTR, 0); b.hop(P, x); }
    b.wait(3); b.hop(P, 800);
  },
  stack(90, 170),
  (b) => { PLAYS[29](b); },
];

if (process.argv[1].endsWith('bot.mjs')) {
  const secrets = process.argv[2] === 'gomda';
  const only = secrets ? LEVELS.map((_, i) => i) : process.argv[2] ? [Number(process.argv[2]) - 1] : LEVELS.map((_, i) => i);
  let fail = 0;
  for (const i of only) {
    if (secrets) {
      const b = new Bot(i); let err = '';
      try { b.wait(30); SECRETS[i](b); } catch (e) { err = e.message; }
      if (!b.s.sk) { fail++; console.log(`FEL  ${i + 1}. ${LEVELS[i].name}: gömda knappen ${LEVELS[i].secret} nåddes inte. ${err} ${b.info()}`); }
      continue;
    }
    if (!PLAYS[i]) { console.log(`${i + 1}. ${LEVELS[i].name}: inget skript`); fail++; continue; }
    const b = new Bot(i);
    const t0 = performance.now();
    let err = '';
    try { b.wait(30); PLAYS[i](b); } catch (e) { err = e.message; }
    const sec = Math.round((b.s.f - b.s.win) / 60), par = LEVELS[i].par || [99, 999];
    if (b.s.win > 0 && (b.s.nc > par[0] || sec > par[1])) err += ` stjärnorna är för svåra: ${b.s.nc} klipp, ${sec} s`;
    const ok = b.s.win > 0 && !err;
    if (!ok) fail++;
    console.log(`${ok ? 'OK  ' : 'FEL '} ${i + 1}. ${LEVELS[i].name}  ${(b.s.f / 60).toFixed(0)} s speltid, ${((performance.now() - t0) / b.s.f).toFixed(3)} ms/steg, hash ${hashState(b.s)} ${err}`);
    if (!ok || process.argv[3]) console.log('     ' + b.info() + '\n     ' + b.log.join(' '));
  }
  if (secrets && !fail) console.log(`OK   alla ${LEVELS.length} gömda knappar går att nå`);
  process.exit(fail ? 1 : 0);
}
void worldPts;

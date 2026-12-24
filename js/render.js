// Ritar spelvärlden: en skärmatta i en sylåda, med figurer av filt.
import { W, H, BASE, moverPos } from './sim.js';
import { distToPoly2, pointInPoly } from './geom.js';
import { bodyColor, drawFabric, drawHat } from './looks.js';
import { PAIR, clothes, buttonhole, magnetBlock, sign, yarns, fields, floorMagnet, crane, plank, metalButton, glows, torch, Dark, secretButton } from './props.js';

export const COL = { tuss: '#33c9b0', tussD: '#167f70', lapp: '#ff7d6c', lappD: '#bb423f', gold: '#ffcb47', mat: '#34436a', chalk: '#f4f1e8' };
const BODY = [COL.tuss, COL.lapp], DARK = [COL.tussD, COL.lappD];
export const SAY = ['Nu!', 'Vänta!', 'Klipp!', '♥'];
const FOLD = ['#e8b65a', '#a7597f', '#f0e2c6', '#6d9a78', '#d98b5f', '#7d6fae'];
const TAU = Math.PI * 2;
const now = new Date();
export const JUL = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6); // pynt i juletid
const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const visCache = new WeakMap();
// Bild-data för en form: kontur, stygn längs originalkanter, råa klippkanter, plats för ansiktet.
function vis(sh, i) {
  let v = visCache.get(sh);
  if (v) return v;
  const p = sh.p, path = new Path2D(), stitch = new Path2D(), raw = new Path2D();
  for (let k = 0; k < p.length; k += 2) k ? path.lineTo(p[k], p[k + 1]) : path.moveTo(p[k], p[k + 1]);
  path.closePath();
  const base = BASE[i].p;
  let run = 5;
  for (let k = 0; k < p.length; k += 2) {
    const j = (k + 2) % p.length, ex = p[j] - p[k], ey = p[j + 1] - p[k + 1], l = Math.hypot(ex, ey) || 1;
    const nx = -ey / l, ny = ex / l; // inåt
    const mx = (p[k] + p[j]) / 2, my = (p[k + 1] + p[j + 1]) / 2;
    if (distToPoly2(base, mx, my) < 3) {
      for (; run < l; run += 13) {
        const x = p[k] + (ex / l) * run, y = p[k + 1] + (ey / l) * run;
        stitch.moveTo(x, y); stitch.lineTo(x + nx * 9, y + ny * 9);
      }
      run -= l;
      stitch.moveTo(p[k], p[k + 1]); stitch.lineTo(p[j], p[j + 1]);
    } else {
      run = 6;
      const n = Math.max(1, Math.round(l / 7));
      for (let q = 0; q < n; q++) {
        const a = (q + 0.5) / n, x = p[k] + ex * a, y = p[k + 1] + ey * a;
        raw.moveTo(x, y); raw.lineTo(x + nx * (3 + ((q * 7) % 4)), y + ny * (3 + ((q * 5) % 3)));
      }
    }
  }
  // Ansiktet hamnar där det finns mest filt
  let best = -1, fx = 0, fy = 0;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); y0 = Math.min(y0, p[k + 1]); y1 = Math.max(y1, p[k + 1]); }
  for (let y = y0 + 4; y < y1; y += 6) for (let x = x0 + 4; x < x1; x += 6) {
    if (!pointInPoly(p, x, y)) continue;
    const d = Math.sqrt(distToPoly2(p, x, y)) - 0.04 * Math.hypot(x, y);
    if (d > best) { best = d; fx = x; fy = y; }
  }
  v = { path, stitch, raw, fx, fy, fr: Math.max(9, Math.min(44, best)) };
  visCache.set(sh, v);
  return v;
}

function tile(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function feltTile() {
  return tile(160, 160, (g) => {
    for (let k = 0; k < 900; k++) {
      const x = Math.random() * 160, y = Math.random() * 160, a = Math.random() * TAU, l = 3 + Math.random() * 7;
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.07)';
      g.lineWidth = 0.6 + Math.random() * 0.7;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.8) * l * 1.5, y + Math.sin(a + 0.8) * l * 1.5); g.stroke();
    }
  });
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false });
    this.bg = document.createElement('canvas'); this.world = null; this.parts = []; this.marks = []; this.says = [null, null]; this.showParts = false;
    this.flakes = JUL && !CALM ? Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 3.6, v: 22 + Math.random() * 34, p: Math.random() * 6 })) : [];
    this.felt = this.g.createPattern(feltTile(), 'repeat');
    this.hatch = this.g.createPattern(tile(12, 12, (g) => { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); for (let k = -12; k <= 12; k += 6) { g.moveTo(k, 12); g.lineTo(k + 12, 0); } g.stroke(); }), 'repeat');
    this.look = [0, 1].map(() => ({ x: 0, sq: 0, sqv: 0, shock: 0, joy: 0, blink: 2 + Math.random() * 3, fx: 0, fy: 0, fr: 40, bob: 0 }));
    this.looks = [[0, 0], [0, 0]]; this.night = new Dark(); this.beltOff = []; this.swv = []; this.time = 0; this.quality = 2; this.slow = 0; this.shake = 0;
  }

  resize(w, h, touch = this.touch) {
    this.touch = touch;
    const d = Math.min(window.devicePixelRatio || 1, this.quality);
    this.cw = w; this.chh = h; this.dpr = d;
    this.cv.width = this.bg.width = Math.round(w * d); this.cv.height = this.bg.height = Math.round(h * d);
    // Med pekknappar lämnas plats i sidled så att de inte täcker banan
    const k0 = Math.min(w / W, h / H), below = (h - H * k0) / 2;
    const m = touch && below < 170 ? 94 : 0;
    this.k = Math.min((w - 2 * m) / W, h / H); this.ox = (w - W * this.k) / 2; this.oy = (h - H * this.k) / 2;
    if (this.world) this.paintBg();
  }
  toWorld(x, y) { return [(x - this.ox) / this.k, (y - this.oy) / this.k]; }
  setWorld(world) {
    this.world = world; this.parts = []; this.marks = []; this.showParts = false; this.mat = world.def.theme || COL.mat;
    this.beltOff = world.belts.map(() => 0); this.swv = world.switches.map(() => 0);
    for (const l of this.look) { l.joy = 0; l.shock = 0; }
    this.paintBg();
  }

  base(g) { g.setTransform(this.dpr * this.k, 0, 0, this.dpr * this.k, this.dpr * this.ox, this.dpr * this.oy); }

  // ---------- Stillastående bakgrund ----------
  paintBg() {
    const g = this.bg.getContext('2d'), L = this.world.def;
    this.base(g);
    const x0 = -this.ox / this.k - 2, x1 = W - x0, y0 = -this.oy / this.k - 2, y1 = H - y0;
    g.fillStyle = this.mat; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    // skärmattans rutnät
    for (let x = 0; x <= W; x += 40) { g.fillStyle = x % 200 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.12)'; g.fillRect(x - 0.8, y0, 1.6, y1 - y0); }
    for (let y = -400; y <= H; y += 40) { g.fillStyle = y % 200 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.12)'; g.fillRect(0, y - 0.8, W, 1.6); }
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; g.beginPath(); g.moveTo(80, 720); g.lineTo(800, 0); g.moveTo(800, 720); g.lineTo(1520, 0); g.stroke();
    const v = g.createRadialGradient(W / 2, 330, 200, W / 2, 400, 1050);
    v.addColorStop(0, 'rgba(255,240,210,.10)'); v.addColorStop(1, 'rgba(10,12,34,.42)');
    g.fillStyle = v; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    // lådans träsidor
    for (const [a, b] of [[x0, 0], [W, x1]]) {
      if (b - a < 1) continue;
      this.wood(g, a, y0, b - a, y1 - y0, true);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(a ? a : b - 0, y0, 0, 0);
    }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y0, 10, y1 - y0); g.fillRect(W - 10, y0, 10, y1 - y0);
    if (this.world.hooks.length || this.world.holes.length || this.world.magnets.length || this.world.lamp || L.closet) clothes(g);
    if (this.world.target) this.targetBase(g);
    for (const c of L.cups || []) this.cupBack(g, c);
    // hinder
    for (const s of L.solids) {
      if (s.style === 'belt' || s.lit) continue;
      const h = s.y >= 700 ? y1 - s.y : s.h, y = s.y <= 0 ? y0 : s.y, hh = s.y <= 0 ? s.y + s.h - y0 : h;
      if (s.style !== 'wood') { g.fillStyle = 'rgba(8,10,30,.28)'; g.fillRect(s.x + 7, y + 9, s.w, hh); }
      if (s.style === 'wood') this.wood(g, s.x, y, s.w, hh, false);
      else if (s.style === 'gift') this.gift(g, s.x, y, s.w, hh);
      else if (s.style === 'ruler') this.ruler(g, s.x, y, s.w, hh);
      else if (s.style === 'tin') this.tin(g, s.x, y, s.w, hh);
      else if (s.style === 'magnet') magnetBlock(g, s.x, y, s.w, hh);
      else this.folds(g, s.x, y, s.w, hh);
    }
    for (const h of this.world.holes) buttonhole(g, h);
    for (const m of this.world.magnets) if (m.floor) floorMagnet(g, m);
    for (const q of this.world.switches) if (q.sign) sign(g, q);
    for (const h of L.hazards || []) this.needles(g, h);
    for (const f of L.fans || []) this.dryer(g, f);
    // krittexter
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const t of L.hints || []) {
      g.font = '500 31px Fredoka, system-ui, sans-serif';
      g.fillStyle = 'rgba(244,241,232,.88)'; g.fillText(t.text, t.x, t.y);
    }
  }
  wood(g, x, y, w, h, vertical) {
    const gr = vertical ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, vertical ? '#8a5a3c' : '#c98f5c'); gr.addColorStop(vertical ? 1 : 0.12, '#a26b45'); gr.addColorStop(1, '#6d432e');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = 'rgba(70,35,20,.22)'; g.lineWidth = 2.4;
    if (vertical) for (let k = 12; k < w; k += 23) { g.beginPath(); g.moveTo(x + k, y); g.bezierCurveTo(x + k + 7, y + h * 0.3, x + k - 7, y + h * 0.6, x + k + 3, y + h); g.stroke(); }
    else for (let k = 16; k < h; k += 19) { g.beginPath(); g.moveTo(x, y + k); for (let q = 0; q <= w; q += 80) g.lineTo(x + q, y + k + Math.sin((x + q) * 0.011 + k) * 4); g.stroke(); }
    g.restore();
    if (!vertical) { g.fillStyle = 'rgba(255,232,196,.55)'; g.fillRect(x, y, w, 4); }
  }
  folds(g, x, y, w, h) { // en trave vikta tyger
    const n = Math.max(1, Math.round(h / 27)), s = h / n;
    const off = Math.floor(x / 37);
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 5); g.clip();
    for (let k = 0; k < n; k++) {
      const yy = y + k * s;
      g.fillStyle = FOLD[(k * 5 + off) % FOLD.length]; g.fillRect(x, yy, w, s + 1);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x, yy + 2, w, 3);
      g.fillStyle = 'rgba(40,20,40,.26)'; g.fillRect(x, yy + s - 4, w, 4);
      if ((k + off) % 2) { g.fillStyle = 'rgba(255,255,255,.28)'; for (let q = 10 + ((k * 7) % 9); q < w - 6; q += 22) { g.beginPath(); g.arc(x + q, yy + s / 2, 3, 0, TAU); g.fill(); } }
      else { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(x + 6, yy + s / 2); g.lineTo(x + w - 6, yy + s / 2); g.stroke(); g.setLineDash([]); }
    }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 3, y, w - 6, 3);
  }
  ruler(g, x, y, w, h) {
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#f6d58c'); gr.addColorStop(1, '#d9a955');
    g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill();
    g.fillStyle = '#6b4a22';
    for (let k = 1; k * 10 < w - 4; k++) g.fillRect(x + k * 10 - 0.8, y, 1.6, k % 10 === 0 ? 18 : k % 5 === 0 ? 13 : 8);
    g.font = '500 14px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (h > 28) for (let k = 1; k * 100 < w - 10; k++) g.fillText(String(k), x + k * 100, y + 28);
  }
  gift(g, x, y, w, h) { // inslaget paket
    g.fillStyle = '#c9484f'; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.16)'; for (let k = 14; k < w; k += 26) g.fillRect(x + k, y, 8, h);
    g.fillStyle = COL.gold; g.fillRect(x + w / 2 - 9, y, 18, h); g.fillRect(x, y + h / 2 - 6, w, 12);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 3, y, w - 6, 3);
  }
  dryer(g, f) { // hårtork som ligger under bordet och blåser uppåt
    const x = f.x, w = f.w;
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#d9688a'); gr.addColorStop(0.45, '#f59ab4'); gr.addColorStop(1, '#b84a6e');
    g.fillStyle = gr; g.beginPath(); g.roundRect(x - 6, 722, w + 12, 110, 12); g.fill();
    g.fillStyle = '#2a2238'; g.beginPath(); g.roundRect(x, 720, w, 15, 7); g.fill();
    g.strokeStyle = '#8f86a8'; g.lineWidth = 3; for (let k = 12; k < w - 4; k += 14) { g.beginPath(); g.moveTo(x + k, 722); g.lineTo(x + k, 733); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.roundRect(x + 14, 748, w - 28, 9, 5); g.fill();
  }
  wind(g, f, T) {
    const top = f.y + 60, h = 716 - top;
    const gr = g.createLinearGradient(0, top, 0, 716); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.13)');
    g.fillStyle = gr; g.fillRect(f.x, top, f.w, h);
    g.lineCap = 'round'; g.lineWidth = 4;
    const n = Math.round(f.w / 24);
    for (let k = 0; k < n; k++) {
      const x = f.x + ((k + 0.5) / n) * f.w, q = (T * (0.55 + (k % 3) * 0.13) + k * 0.37) % 1, y = 716 - q * h;
      g.strokeStyle = `rgba(255,255,255,${(0.5 * Math.sin(q * Math.PI)).toFixed(3)})`;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.sin(T * 3 + k) * 6, y - 22, x, y - 46); g.stroke();
    }
    g.lineCap = 'butt';
  }
  board(g, b, a) { // linjal på en trådrulle
    const y0 = b.y + b.th / 2, h = 720 - y0;
    g.fillStyle = 'rgba(8,10,30,.25)'; g.fillRect(b.x - 30, y0 + 6, 76, h - 4);
    g.fillStyle = '#c98f5c'; g.beginPath(); g.roundRect(b.x - 42, 720 - 16, 84, 16, 4); g.fill(); g.beginPath(); g.roundRect(b.x - 34, y0 - 4, 68, 14, 4); g.fill();
    g.fillStyle = '#33a58f'; g.fillRect(b.x - 27, y0 + 10, 54, h - 26);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (let y = y0 + 15; y < 702; y += 7) { g.beginPath(); g.moveTo(b.x - 27, y); g.lineTo(b.x + 27, y + 3); g.stroke(); }
    g.save(); g.translate(b.x, b.y); g.rotate(a);
    g.fillStyle = 'rgba(8,10,30,.25)'; g.fillRect(-b.half + 6, -b.th / 2 + 9, 2 * b.half, b.th);
    this.ruler(g, -b.half, -b.th / 2, 2 * b.half, b.th);
    g.fillStyle = '#8f7be0'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill();
    g.restore();
  }
  tin(g, x, y, w, h) {
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#9fb0bf'); gr.addColorStop(0.4, '#eef3f6'); gr.addColorStop(1, '#8496a6');
    g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill();
  }
  cupBack(g, c) {
    const b = c.y + c.h;
    g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(c.x - 4, c.y + 6, c.w + 8, c.h - 6);
    g.strokeStyle = 'rgba(255,203,71,.75)'; g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(c.x + 6, c.y + 12, c.w - 12, c.h - 16); g.setLineDash([]);
    void b;
  }
  needles(g, h) {
    g.fillStyle = '#7d2f4e'; g.beginPath(); g.roundRect(h.x - 2, h.y + h.h - 9, h.w + 4, 16, 6); g.fill();
    for (let x = h.x + 7, k = 0; x < h.x + h.w - 3; x += 13, k++) {
      const top = h.y - 5 - (k % 3) * 4;
      g.strokeStyle = '#dfe7ef'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, h.y + h.h - 4); g.lineTo(x, top + 4); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 0.8, h.y + h.h - 8); g.lineTo(x - 0.8, top); g.stroke();
    }
    g.lineCap = 'butt';
  }
  targetBase(g) {
    if (!this.world.tp) {
      this.world.tp = this.world.target.polys.map((p) => { const q = new Path2D(); for (let k = 0; k < p.length; k += 2) k ? q.lineTo(p[k], p[k + 1]) : q.moveTo(p[k], p[k + 1]); q.closePath(); return q; });
    }
    // gemensam ytterkontur: rita streckad kant och fyll över insidan
    g.lineJoin = 'round';
    for (const p of this.world.tp) { g.strokeStyle = COL.chalk; g.lineWidth = 9; g.setLineDash([15, 10]); g.stroke(p); }
    g.setLineDash([]);
    for (const p of this.world.tp) { g.fillStyle = { '#57406f': '#7a6193', '#2f5148': '#4f8172' }[this.world.def.theme] || '#51618c'; g.fill(p); }
    if (this.world.target.deco === 'owl') {
      const [x, y] = this.world.target.at; g.strokeStyle = 'rgba(244,241,232,.5)'; g.lineWidth = 4;
      for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 25, y - 8, 19, 0, TAU); g.stroke(); g.fillStyle = 'rgba(244,241,232,.5)'; g.beginPath(); g.arc(x + s * 25, y - 8, 6, 0, TAU); g.fill(); }
      g.beginPath(); g.moveTo(x - 8, y + 16); g.lineTo(x + 8, y + 16); g.lineTo(x, y + 30); g.closePath(); g.fill();
    }
  }

  // ---------- Partiklar och händelser ----------
  onEvent(e, opts = {}) {
    const P = this.parts;
    const puff = (x, y, n, col, sp = 260) => { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); P.push({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, r: 3 + Math.random() * 6, col, l: 0.5 + Math.random() * 0.4, t: 0 }); } };
    if (e.t === 'cut') {
      const v = 1 - e.i, c = Math.cos(e.a), s = Math.sin(e.a);
      this.look[v].shock = 0.9; this.look[e.i].joy = 0.7;
      // den bortklippta biten: gamla formen minus det som blev kvar syns som fallande filt
      const loc = [];
      for (let k = 0; k < e.by.length; k += 2) { const dx = e.by[k] - e.x, dy = e.by[k + 1] - e.y; loc.push(c * dx + s * dy, -s * dx + c * dy); }
      P.push({ k: 'scrap', x: e.x, y: e.y, a: e.a, vx: (Math.random() - 0.5) * 120, vy: -170, w: (Math.random() - 0.5) * 3, sh: vis(e.old, v).path, by: poly(loc), i: v, col: bodyColor(this.looks[v][1], v), l: 1.1, t: 0 });
      for (const q of e.scraps) P.push({ k: 'scrap', x: e.x, y: e.y, a: e.a, vx: (Math.random() - 0.5) * 300, vy: -240, w: (Math.random() - 0.5) * 6, sh: poly(q), i: v, col: bodyColor(this.looks[v][1], v), l: 1.1, t: 0 });
      puff(e.x, e.y, 12, BODY[v]);
    } else if (e.t === 'mend' || e.t === 'undo') { this.look[e.i].joy = 0.8; puff(e.x, e.y, 10, '#fff', 180); this.look[e.i].sqv = 5; }
    else if (e.t === 'sequin') { puff(e.x, e.y, 16, COL.gold); this.look[e.i].joy = 1; }
    else if (e.t === 'cup') { puff(e.x, e.y, 14, COL.gold); this.look[0].joy = this.look[1].joy = 1; }
    else if (e.t === 'poof') { puff(e.x, e.y, 20, e.i < 2 ? BODY[e.i] : '#fff', 330); if (e.i < 2) this.look[e.i].shock = 1; }
    else if (e.t === 'land') { this.look[e.i].sqv = Math.min(7, e.v / 110); if (e.v > 600) puff(e.x, e.y + 50, 4, 'rgba(255,255,255,.6)', 120); }
    else if (e.t === 'jump') this.look[e.i].sqv = -4;
    else if (e.t === 'miss') this.look[e.i].shock = 0.25;
    else if (e.t === 'grab') { this.look[e.i].joy = 0.6; puff(e.x, e.y, 6, '#f49a5c', 140); }
    else if (e.t === 'port') { const h = this.world.holes.find((q) => q.x === e.tx && q.y === e.ty), col = PAIR[h ? h.c % PAIR.length : 0]; puff(e.x, e.y, 12, col, 220); puff(e.tx, e.ty, 14, col, 300); if (e.i < 2) this.look[e.i].joy = 0.8; }
    else if (e.t === 'secret') { puff(e.x, e.y, 34, '#ffd95e', 380); this.look[0].joy = this.look[1].joy = 1.5; }
    else if (e.t === 'lit') puff(e.x, e.y, 5, '#8df5b0', 110);
    else if (e.t === 'win') {
      for (let k = 0; k < 90; k++) P.push({ k: 'conf', x: Math.random() * W, y: -40 - Math.random() * 500, vx: (Math.random() - 0.5) * 80, vy: 160 + Math.random() * 180, a: Math.random() * TAU, w: (Math.random() - 0.5) * 8, r: 9 + Math.random() * 9, col: FOLD[k % FOLD.length], b: k % 3, l: 6, t: 0 });
      this.look[0].joy = this.look[1].joy = 8;
    }
    void opts;
  }
  mark(x, y, i) { this.marks.push({ x, y, i, t: 0 }); }

  // ---------- En bildruta ----------
  draw(s0, s1, al, fix, fixO, dt, me, opts = {}) {
    const g = this.g, w = this.world, T = (this.time += dt);
    // sänk upplösningen om mobilen inte hinner med
    if (dt > 0.024 && dt < 0.2) this.slow++; else if (this.slow > 0) this.slow -= 0.25;
    if (this.slow > 45 && this.quality > 1) { this.quality = this.quality > 1.5 ? 1.5 : 1; this.slow = 0; this.resize(this.cw, this.chh); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0);
    this.base(g);
    const mix = (a, b) => a + (b - a) * al;

    for (const q of this.flakes) {
      q.y += q.v * dt; q.p += dt; if (q.y > 716) { q.y = -10; q.x = Math.random() * W; }
      g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.arc(q.x + Math.sin(q.p) * 14, q.y, q.r, 0, TAU); g.fill();
    }
    // tips: visa vem som ska vara vilken del
    if (this.showParts && w.tp && !s1.win) w.tp.forEach((p, k) => { g.globalAlpha = 0.5 + 0.15 * Math.sin(T * 4); g.fillStyle = BODY[k]; g.fill(p); g.globalAlpha = 1; });
    for (const f of w.fans) this.wind(g, f, T);
    w.boards.forEach((b, k) => this.board(g, b, mix(s0.bd[k].a, s1.bd[k].a)));
    // måttband
    w.belts.forEach((b, k) => { this.beltOff[k] += s1.bv[k] * dt; this.belt(g, b, this.beltOff[k], s1.bv[k]); });
    // knappar
    w.switches.forEach((q, k) => { this.swv[k] += ((s1.sw[k] ? 1 : 0) - this.swv[k]) * Math.min(1, dt * 18); this.button(g, q, this.swv[k]); });
    // rörliga delar
    const mvp = w.movers.map((m, k) => moverPos(m, mix(s0.mv[k].t, s1.mv[k].t)));
    if (w.magnets.length) fields(g, w, s1, mvp, T);
    w.movers.forEach((m, k) => this.mover(g, m, mvp[k][0], mvp[k][1]));
    // mål: hur väl mönstret är fyllt
    if (w.target) {
      const ok = s1.fill >= w.target.cov && s1.spill <= w.target.spill;
      if (ok || s1.win) { g.globalAlpha = 0.55 + 0.35 * Math.sin(T * 12); g.strokeStyle = COL.gold; g.lineWidth = 8; g.lineJoin = 'round'; for (const p of w.tp) g.stroke(p); g.globalAlpha = 1; }
    }

    const pos = [0, 1].map((i) => {
      const a = s0.ch[i], b = s1.ch[i];
      const far = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 200;
      let da = b.a - a.a; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
      return { x: (far ? b.x : mix(a.x, b.x)) + fix[i][0], y: (far ? b.y : mix(a.y, b.y)) + fix[i][1], a: a.a + da * al, c: b };
    });
    // pärlor bakom figurernas framkant, paljetter framför
    w.sequins.forEach((q, k) => { if (!s1.sq[k]) this.sequin(g, q, T + k); });
    if (w.hooks.length) yarns(g, w, s1, pos, T, (k) => mix(s0.pu[k].o, s1.pu[k].o));
    const order = me === 1 ? [0, 1] : [1, 0];
    for (const i of order) this.char(g, i, pos[i], dt, T, i === me);
    if (w.target && !s1.win && s1.fill > 0.25) this.spill(g, w, pos);
    this.overlap(g, pos, order);
    s1.ob.forEach((o, j) => { const p = s0.ob[j], far = Math.abs(p.x - o.x) + Math.abs(p.y - o.y) > 200; this.pearl(g, (far ? o.x : mix(p.x, o.x)) + fixO[j][0], (far ? o.y : mix(p.y, o.y)) + fixO[j][1], w.objs[j].r, o.a, w.objs[j].metal); });
    // målad överkant så man ser mönstret även när man står i det
    if (w.target && !s1.win) {
      g.globalAlpha = 0.5; g.strokeStyle = COL.chalk; g.lineWidth = 2.5; g.setLineDash([8, 8]); for (const p of w.tp) g.stroke(p); g.setLineDash([]); g.globalAlpha = 1;
      if (s1.fill > 0.25) this.gauge(g, w.target, s1);
    }
    if (w.def.dark) { const vx = -this.ox / this.k - 2, vy = -this.oy / this.k - 2; this.night.draw(g, w, s1, pos, T, { x0: vx, y0: vy, x1: W - vx, y1: H - vy }); }
    if (w.lits.length) glows(g, w, s1, T);
    secretButton(g, s1, w.def.secret, T);
    this.bubbles(g, pos, dt);
    if (me >= 0 && !s1.win && !this.says[me]) this.arrow(g, pos[me], me, T, opts);
    this.particles(g, dt);
    this.markers(g, dt);
  }

  char(g, i, p, dt, T) {
    const c = p.c, L = this.look[i], v = vis(c.sh, i);
    // fjädring
    L.sqv += (-L.sq * 260 - L.sqv * 14) * dt * 1; L.sq += L.sqv * dt;
    const sq = Math.max(-0.12, Math.min(0.14, L.sq));
    const moving = c.gr > 3 && Math.abs(c.vx - c.gv) > 60 && !c.pin;
    L.bob = moving ? L.bob + dt * 17 : 0;
    const tilt = moving ? Math.sin(L.bob) * 0.035 : 0, hop = moving ? -Math.abs(Math.sin(L.bob)) * 4 : 0;
    g.save();
    g.translate(p.x, p.y + hop);
    if (Math.abs(sq) > 0.004) { g.translate(0, 60); g.scale(1 + sq * 0.7, 1 - sq); g.translate(0, -60); }
    // skugga och tjocklek
    g.save(); g.translate(8, 11); g.rotate(p.a + tilt); g.fillStyle = 'rgba(8,10,30,.26)'; g.fill(v.path); g.restore();
    g.save(); g.translate(0, 5); g.rotate(p.a + tilt); g.fillStyle = DARK[i]; g.fill(v.path); g.restore();
    g.save(); g.rotate(p.a + tilt);
    const [hatId, fab] = this.looks[i];
    g.fillStyle = bodyColor(fab, i); g.fill(v.path);
    g.save(); g.clip(v.path);
    if (fab) drawFabric(g, fab, i, T);
    else if (i === 0) { // Tuss: broderad snurra
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 5; g.setLineDash([9, 8]); g.lineCap = 'round';
      g.beginPath(); for (let k = 0; k < 60; k++) { const a = k * 0.27, r = 8 + k * 0.92; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.setLineDash([]);
    } else { // Lapp: rutigt tyg
      g.fillStyle = 'rgba(255,255,255,.17)'; for (const q of [-46, 0, 46]) { g.fillRect(q - 9, -80, 18, 160); g.fillRect(-80, q - 9, 160, 18); }
      g.fillStyle = 'rgba(120,20,40,.13)'; for (const q of [-23, 23]) { g.fillRect(q - 3, -80, 6, 160); g.fillRect(-80, q - 3, 160, 6); }
    }
    g.fillStyle = this.felt; g.fillRect(-120, -120, 240, 240);
    if (fab) { g.strokeStyle = BODY[i]; g.lineWidth = 13; g.stroke(v.path); } // kanten visar alltid vem det är
    g.restore();
    g.lineCap = 'round'; g.strokeStyle = i ? '#ffe1b8' : '#e9fff6'; g.lineWidth = 2.6; g.stroke(v.stitch);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.6; g.stroke(v.raw);
    // kännetecken: Tuss garntofs, Lapps etikett
    if (i === 0 && !JUL && !hatId && pointInPoly(c.sh.p, 0, -66)) {
      g.strokeStyle = '#ffcb47'; g.lineWidth = 5;
      for (const q of [-1, 0, 1]) { g.beginPath(); g.moveTo(q * 3, -68); g.quadraticCurveTo(q * 7, -88, q * 17 + Math.sin(T * 3 + q) * 2, -92 + Math.abs(q) * 5); g.stroke(); }
    }
    if (i === 1 && pointInPoly(c.sh.p, 66, -38)) {
      g.fillStyle = '#fff6e2'; g.fillRect(69, -52, 17, 26); g.fillStyle = '#bb423f'; g.fillRect(73, -46, 9, 2.5); g.fillRect(73, -40, 9, 2.5);
    }
    g.lineCap = 'butt';
    g.restore();
    // ansikte (alltid rättvänt)
    const ca = Math.cos(p.a), sa = Math.sin(p.a), k = Math.min(1, dt * 14);
    L.fx += (v.fx - L.fx) * k; L.fy += (v.fy - L.fy) * k; L.fr += (v.fr - L.fr) * k;
    const fx = ca * L.fx - sa * L.fy, fy = sa * L.fx + ca * L.fy, pale = fab === 4;
    if (fab > 1) { g.fillStyle = pale ? 'rgba(255,255,255,.55)' : BODY[i]; g.globalAlpha = 0.82; g.beginPath(); g.ellipse(fx, fy + L.fr * 0.04, L.fr * 0.86, L.fr * 0.68, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
    this.face(g, fx, fy, L.fr, c, L, dt, i);
    if (hatId) drawHat(g, hatId, i, fx, fy, L.fr, T);
    else if (JUL) this.hat(g, ca * L.fx - sa * L.fy, sa * L.fx + ca * L.fy - L.fr * 0.62, L.fr, T + i);
    if (c.pin) this.pin(g, ca * L.fx - sa * L.fy, sa * L.fx + ca * L.fy - L.fr * 0.9);
    const lamp = this.world && this.world.lamp;
    if (lamp && lamp.who === i && !this.still) torch(g, p.a + lamp.a0, 60);
    if (c.mt > 2 && c.mt < 18) { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 92, -Math.PI / 2, -Math.PI / 2 + (TAU * c.mt) / 18); g.stroke(); }
    g.restore();
  }

  face(g, x, y, r, c, L, dt, i) {
    L.shock = Math.max(0, L.shock - dt); L.joy = Math.max(0, L.joy - dt); L.blink -= dt;
    if (L.blink < -0.12) L.blink = 1.6 + Math.random() * 3.2;
    const tx = Math.max(-1, Math.min(1, c.vx / 260 + c.dir * 0.35));
    L.x += (tx - L.x) * Math.min(1, dt * 10);
    const ex = r * 0.4, er = r * 0.25 * (L.shock > 0 ? 1.25 : 1), lx = L.x * r * 0.13, ly = Math.max(-1, Math.min(1, c.vy / 700)) * r * 0.1;
    const cy = y - r * 0.08;
    for (const s of [-1, 1]) {
      const px = x + s * ex + L.x * r * 0.08;
      if (L.joy > 0) { g.strokeStyle = '#2a2238'; g.lineWidth = r * 0.12; g.lineCap = 'round'; g.beginPath(); g.arc(px, cy + r * 0.08, er * 0.8, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); continue; }
      const sh = L.blink < 0 ? 0.12 : c.pin ? 0.55 : 1;
      g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(px, cy, er, er * 1.15 * sh, 0, 0, TAU); g.fill();
      if (sh > 0.2) {
        g.fillStyle = '#2a2238'; g.beginPath(); g.ellipse(px + lx, cy + ly, er * 0.56, er * 0.64 * Math.min(1, sh * 1.3), 0, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(px + lx - er * 0.18, cy + ly - er * 0.24, er * 0.18, 0, TAU); g.fill();
      }
    }
    g.fillStyle = i ? 'rgba(190,40,60,.35)' : 'rgba(255,140,130,.5)';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r * 0.66, y + r * 0.3, r * 0.13, r * 0.09, 0, 0, TAU); g.fill(); }
    g.strokeStyle = '#2a2238'; g.fillStyle = '#2a2238'; g.lineWidth = Math.max(1.6, r * 0.075); g.lineCap = 'round';
    const mx = x + L.x * r * 0.1, my = y + r * 0.34;
    g.beginPath();
    if (L.shock > 0) { g.ellipse(mx, my + r * 0.08, r * 0.11, r * 0.15, 0, 0, TAU); g.fill(); }
    else if (L.joy > 0) { g.arc(mx, my - r * 0.02, r * 0.21, 0.05, Math.PI - 0.05); g.closePath(); g.fill(); }
    else if (c.pin) { g.moveTo(mx - r * 0.14, my + r * 0.05); g.lineTo(mx - r * 0.05, my - r * 0.02); g.lineTo(mx + r * 0.05, my + r * 0.05); g.lineTo(mx + r * 0.14, my - r * 0.02); g.stroke(); }
    else { g.arc(mx, my - r * 0.08, r * 0.19, 0.35, Math.PI - 0.35); g.stroke(); }
    g.lineCap = 'butt';
  }
  hat(g, x, y, r, T) { // stickad luva i juletid
    const sw = Math.sin(T * 2.2) * 0.05;
    g.save(); g.translate(x, y); g.rotate(-0.12 + sw); const k = r / 44; g.scale(k, k);
    g.fillStyle = '#d43c4a'; g.beginPath(); g.moveTo(-35, 0); g.quadraticCurveTo(-22, -46, 12, -52); g.quadraticCurveTo(38, -50, 47, -27); g.quadraticCurveTo(32, -36, 27, -22); g.quadraticCurveTo(34, -12, 35, 0); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2.5; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(-24, -14); g.quadraticCurveTo(0, -21, 27, -15); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(-41, -7, 82, 16, 8); g.fill(); g.beginPath(); g.arc(48, -23, 10, 0, TAU); g.fill();
    g.restore();
  }
  pin(g, x, y) { // knappnål med kulhuvud
    g.strokeStyle = '#e8eef4'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 15, y - 24); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = COL.gold; g.beginPath(); g.arc(x + 17, y - 28, 10, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x + 14, y - 31, 3, 0, TAU); g.fill();
  }

  say(i, k) { this.says[i] = { k, t: 0 }; }
  bubbles(g, pos, dt) {
    for (let i = 0; i < 2; i++) {
      const q = this.says[i];
      if (!q) continue;
      q.t += dt;
      if (q.t > 2.4) { this.says[i] = null; continue; }
      const z = Math.min(1, q.t * 7) * Math.min(1, (2.4 - q.t) * 6), txt = SAY[q.k];
      g.font = '700 34px Fredoka, system-ui, sans-serif';
      const w = q.k === 3 ? 78 : g.measureText(txt).width + 44, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, pos[i].x)), y = Math.max(44, pos[i].y - Math.min(135, pos[i].c.sh.rad + 50));
      g.save(); g.translate(x, y); g.scale(z, z);
      g.fillStyle = COL.chalk; g.strokeStyle = BODY[i]; g.lineWidth = 5; g.lineJoin = 'round';
      g.beginPath(); g.roundRect(-w / 2, -30, w, 58, 22); g.stroke(); g.fill();
      g.beginPath(); g.moveTo(-10, 26); g.lineTo(12, 26); g.lineTo(0, 44); g.closePath(); g.fill();
      if (q.k === 3) { g.fillStyle = '#e4505f'; g.beginPath(); g.moveTo(0, 17); g.bezierCurveTo(-32, -4, -17, -26, 0, -10); g.bezierCurveTo(17, -26, 32, -4, 0, 17); g.fill(); }
      else { g.fillStyle = '#20284a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 1); }
      g.restore();
    }
  }
  // Rödmarkera filt som sticker ut utanför mönstret
  spill(g, w, pos) {
    if (!w.outside) w.outside = w.target.polys.map((p) => { const q = new Path2D(); q.rect(-400, -400, W + 800, H + 800); for (let k = 0; k < p.length; k += 2) k ? q.lineTo(p[k], p[k + 1]) : q.moveTo(p[k], p[k + 1]); q.closePath(); return q; });
    const b = w.target.box;
    g.save(); for (const p of w.outside) g.clip(p, 'evenodd');
    pos.forEach((p, i) => {
      const r = p.c.sh.rad;
      if (p.x + r < b[0] || p.x - r > b[2] || p.y + r < b[1] || p.y - r > b[3]) return;
      // mörkröda ränder syns på både turkost och korallrött
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.clip(vis(p.c.sh, i).path); g.rotate(-p.a);
      g.fillStyle = 'rgba(90,0,34,.32)'; g.fillRect(-r, -r, 2 * r, 2 * r);
      g.strokeStyle = 'rgba(90,0,34,.72)'; g.lineWidth = 6; g.beginPath();
      for (let k = -2 * r; k < 2 * r; k += 18) { g.moveTo(k - r, r); g.lineTo(k + r, -r); }
      g.stroke(); g.restore();
    });
    g.restore();
  }

  // Den del som försvinner om någon klipper nu
  overlap(g, pos, order) {
    const [i, j] = order, a = pos[i], b = pos[j];
    const rr = a.c.sh.rad + b.c.sh.rad;
    if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > rr * rr) return;
    const va = vis(a.c.sh, i), vb = vis(b.c.sh, j);
    const under = (p, path, draw) => { g.save(); g.translate(p.x, p.y); g.rotate(p.a); draw(path); g.restore(); };
    g.save();
    g.translate(a.x, a.y); g.rotate(a.a); g.clip(va.path); g.rotate(-a.a); g.translate(-a.x, -a.y);
    under(b, vb.path, (p) => { g.globalAlpha = 0.3; g.fillStyle = this.hatch; g.fill(p); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([11, 9]); g.lineDashOffset = -this.time * 26; g.stroke(p); });
    g.restore();
    g.save();
    g.translate(b.x, b.y); g.rotate(b.a); g.clip(vb.path); g.rotate(-b.a); g.translate(-b.x, -b.y);
    under(a, va.path, (p) => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([11, 9]); g.lineDashOffset = -this.time * 26; g.stroke(p); });
    g.restore(); g.setLineDash([]); g.lineDashOffset = 0;
  }

  arrow(g, p, me, T, o) {
    const y = p.y - Math.min(118, p.c.sh.rad + 34) + Math.sin(T * 4) * 4;
    g.fillStyle = BODY[me]; g.strokeStyle = 'rgba(20,20,45,.55)'; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(p.x - 13, y - 14); g.lineTo(p.x + 13, y - 14); g.lineTo(p.x, y + 3); g.closePath(); g.stroke(); g.fill();
    void o;
  }
  gauge(g, t, s) {
    const x = (t.box[0] + t.box[2]) / 2, y = t.box[1] - 46;
    const ok = s.fill >= t.cov && s.spill <= t.spill;
    const good = Math.max(0, Math.min(1, s.fill - Math.max(0, s.spill - t.spill)));
    g.fillStyle = 'rgba(20,24,50,.72)'; g.beginPath(); g.roundRect(x - 92, y - 21, 184, 42, 21); g.fill();
    g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.roundRect(x - 78, y - 8, 156, 16, 8); g.fill();
    g.fillStyle = ok ? COL.gold : '#9fe3d6'; g.beginPath(); g.roundRect(x - 78, y - 8, Math.max(16, 156 * good), 16, 8); g.fill();
    if (s.spill > t.spill && s.fill > 0.5) { g.font = '500 25px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = COL.chalk; g.fillText('Det sticker ut!', x, y - 42); }
  }

  sequin(g, q, T) {
    const r = 21 + Math.sin(T * 3) * 1.2, sx = Math.cos(T * 1.3) * 0.12 + 0.9;
    const col = q.who === undefined ? COL.gold : BODY[q.who], dk = q.who === undefined ? '#c98a17' : DARK[q.who];
    g.save(); g.translate(q.x, q.y + Math.sin(T * 2) * 3); g.scale(sx, 1);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(0, 0, r + 9, 0, TAU); g.fill();
    if (q.who === 1) { // Lapps är fyrkantiga, precis som Lapp
      const a = r * 0.92;
      g.fillStyle = dk; g.beginPath(); g.roundRect(-a, -a + 2.5, 2 * a, 2 * a, 6); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(-a, -a, 2 * a, 2 * a, 6); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-a * 0.66, a * 0.2); g.lineTo(-a * 0.66, -a * 0.66); g.lineTo(a * 0.2, -a * 0.66); g.stroke();
    } else {
      g.fillStyle = dk; g.beginPath(); g.arc(0, 2.5, r, 0, TAU); g.fill();
      g.fillStyle = col; g.beginPath(); for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU, rr = r * (k % 2 ? 0.93 : 1.04); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r * 0.68, 3.5, 5.1); g.stroke();
    }
    g.fillStyle = this.mat; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.fill();
    g.restore();
  }
  pearl(g, x, y, r, a, metal) {
    if (metal) { metalButton(g, x, y, r, a); return; }
    g.fillStyle = 'rgba(8,10,30,.25)'; g.beginPath(); g.arc(x + 5, y + 7, r, 0, TAU); g.fill();
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#f7e9f4'); gr.addColorStop(0.8, '#d3bfe4'); gr.addColorStop(1, '#a58dc4');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(80,60,110,.55)'; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.13, 0, TAU); g.fill();
  }
  button(g, q, v) { // stor skjortknapp
    const h = 13 * (1 - v * 0.75), col = q.latch ? '#e8a33d' : '#8f7be0', dk = q.latch ? '#a96c17' : '#5e4bae';
    g.fillStyle = '#23294a'; g.beginPath(); g.roundRect(q.x - q.w / 2, q.y - 4, q.w, 7, 3); g.fill();
    g.fillStyle = dk; g.beginPath(); g.roundRect(q.x - q.w * 0.44, q.y - h - 1, q.w * 0.88, h + 1, 5); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(q.x, q.y - h, q.w * 0.44, 6.5, 0, 0, TAU); g.fill();
    g.fillStyle = dk; for (const [a, b] of [[-0.09, -1.4], [0.09, -1.4], [-0.09, 1.4], [0.09, 1.4]]) { g.beginPath(); g.ellipse(q.x + a * q.w, q.y - h + b, 3, 1.3, 0, 0, TAU); g.fill(); }
  }
  mover(g, m, x, y) {
    const { w, h } = m;
    if (m.style === 'zip') {
      // dragkedja: tänder och en löpare längst ner
      const top = Math.min(y, m.y);
      g.fillStyle = '#5c4a86'; g.fillRect(x + 2, y, w - 4, h);
      g.fillStyle = '#4a3a70'; g.fillRect(x + w / 2 - 7, y, 14, h);
      g.fillStyle = '#ffcb47'; for (let k = 4; k < h - 6; k += 12) { g.fillRect(x + w / 2 - 8, y + k, 9, 5); g.fillRect(x + w / 2 - 1, y + k + 6, 9, 5); }
      g.fillStyle = '#e8eef4'; g.beginPath(); g.roundRect(x + w / 2 - 14, y + h - 34, 28, 30, 7); g.fill();
      g.strokeStyle = '#9fb0bf'; g.lineWidth = 4; g.beginPath(); g.roundRect(x + w / 2 - 6, y + h - 20, 12, 26, 6); g.stroke();
      void top;
    } else if (m.style === 'iron') {
      g.fillStyle = 'rgba(8,10,30,.28)'; g.beginPath(); g.roundRect(x + 8, y + 90, w, h - 82, 14); g.fill();
      g.strokeStyle = '#2b3350'; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 74, y + 110); g.quadraticCurveTo(x + 70, y + 32, x + 150, y + 32); g.lineTo(x + w - 120, y + 32); g.quadraticCurveTo(x + w - 66, y + 36, x + w - 60, y + 110); g.stroke(); g.lineCap = 'butt';
      const gr = g.createLinearGradient(0, y + 80, 0, y + h); gr.addColorStop(0, '#f2a65a'); gr.addColorStop(1, '#cf6a3b');
      g.fillStyle = gr; g.beginPath(); g.roundRect(x, y + 84, w, h - 84, [60, 60, 8, 8]); g.fill();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.roundRect(x + 40, y + 98, w - 80, 12, 6); g.fill();
      g.fillStyle = '#2b3350'; g.beginPath(); g.arc(x + w / 2, y + 178, 36, 0, TAU); g.fill();
      g.fillStyle = COL.chalk; g.fillRect(x + w / 2 - 3, y + 148, 6, 26);
      const st = g.createLinearGradient(0, y + h - 34, 0, y + h); st.addColorStop(0, '#f3f6f9'); st.addColorStop(1, '#9dadbc');
      g.fillStyle = st; g.fillRect(x, y + h - 34, w, 34);
    } else if (m.style === 'magnet') crane(g, x, y, w, h);
    else if (m.style === 'plank') plank(g, x, y, w, h);
    else if (m.style === 'lid') {
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, -400); g.stroke();
      this.tin(g, x, y, w, h); g.fillStyle = COL.gold; g.beginPath(); g.arc(x + w / 2, y - 6, 11, 0, TAU); g.fill();
      this.tin(g, x, y, w, h);
    } else { // hiss i två trådar
      g.strokeStyle = '#ffcb47'; g.lineWidth = 3; for (const q of [14, w - 14]) { g.beginPath(); g.moveTo(x + q, y); g.lineTo(x + q, -400); g.stroke(); }
      this.ruler(g, x, y, w, Math.max(h, 26));
      g.fillStyle = '#c98a17'; for (const q of [14, w - 14]) { g.beginPath(); g.arc(x + q, y + 6, 6, 0, TAU); g.fill(); }
    }
  }
  belt(g, b, off, v) {
    const y = 720, h = 120;
    g.fillStyle = '#4b2f22'; g.fillRect(b.x, y, b.w, h + 60);
    for (const q of [b.x + 26, b.x + b.w - 26]) {
      g.save(); g.translate(q, y + 38); g.rotate(off / 26);
      g.fillStyle = '#a7597f'; g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.fill(); g.fillStyle = '#f0e2c6'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(Math.cos(k * 1.57) * 9, Math.sin(k * 1.57) * 9, 3.6, 0, TAU); g.fill(); }
      g.restore();
    }
    g.save(); g.beginPath(); g.rect(b.x, y, b.w, 26); g.clip();
    g.fillStyle = '#ffd95e'; g.fillRect(b.x, y, b.w, 24);
    g.fillStyle = '#5a4314';
    const st = ((off % 60) + 60) % 60;
    for (let x = -60 + st; x < b.w + 60; x += 12) { const big = Math.round((x - st) / 12) % 5 === 0; g.fillRect(b.x + x, y, 2, big ? 16 : 8); }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(b.x, y, b.w, 3);
    // pilar visar åt vilket håll man ska springa
    g.strokeStyle = COL.chalk; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
    const on = Math.abs(v) > 40;
    for (let k = 0; k < 3; k++) {
      const x = b.x + b.w / 2 + (k - 1) * 40 * -b.dir, ph = (this.time * 2.4 - k * 0.3) % 1;
      g.globalAlpha = on ? 0.9 : 0.35 + 0.5 * Math.max(0, Math.sin(ph * Math.PI));
      g.beginPath(); g.moveTo(x - 8 * b.dir, y - 200); g.lineTo(x + 8 * b.dir, y - 186); g.lineTo(x - 8 * b.dir, y - 172); g.stroke();
    }
    g.globalAlpha = 1; g.lineCap = 'butt';
  }

  particles(g, dt) {
    const P = this.parts;
    for (let k = P.length - 1; k >= 0; k--) {
      const p = P[k]; p.t += dt;
      if (p.t > p.l) { P.splice(k, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'dot') { p.vy += 700 * dt; g.globalAlpha = 1 - p.t / p.l; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
      else if (p.k === 'scrap') {
        p.vy += 1500 * dt; p.a += p.w * dt; g.globalAlpha = Math.min(1, (p.l - p.t) * 2.2);
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.clip(p.sh);
        g.fillStyle = p.col; g.fill(p.by || p.sh); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 4; g.stroke(p.by || p.sh);
        g.restore();
      } else {
        p.a += p.w * dt; p.x += Math.sin(p.t * 2 + p.r) * 30 * dt; g.globalAlpha = Math.min(1, p.l - p.t);
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.t * 3 + p.r))); g.fillStyle = p.col;
        if (p.b === 0) { g.beginPath(); g.arc(0, 0, p.r, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; for (const q of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) g.fillRect(q[0] - 1.2, q[1] - 1.2, 2.4, 2.4); }
        else if (p.b === 1) g.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        else { g.strokeStyle = p.col; g.lineWidth = 4; g.beginPath(); g.moveTo(-p.r * 1.6, 0); g.bezierCurveTo(-p.r, -p.r * 1.6, p.r, p.r * 1.6, p.r * 1.6, 0); g.stroke(); }
        g.restore();
      }
    }
    g.globalAlpha = 1;
  }
  markers(g, dt) {
    for (let k = this.marks.length - 1; k >= 0; k--) {
      const m = this.marks[k]; m.t += dt;
      if (m.t > 1.8) { this.marks.splice(k, 1); continue; }
      const f = (m.t * 1.6) % 1;
      g.globalAlpha = Math.min(1, (1.8 - m.t) * 2); g.strokeStyle = BODY[m.i]; g.lineWidth = 7;
      g.beginPath(); g.arc(m.x, m.y, 14 + f * 44, 0, TAU); g.stroke();
      g.fillStyle = BODY[m.i]; g.beginPath(); g.arc(m.x, m.y, 11, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
}

function poly(p) { const q = new Path2D(); for (let k = 0; k < p.length; k += 2) k ? q.lineTo(p[k], p[k + 1]) : q.moveTo(p[k], p[k + 1]); q.closePath(); return q; }

// Porträtt till menyerna. still: orörliga små provbilder i klädskåpet
export function portrait(canvas, i, t, mood, look = [0, 0], still = false) {
  const d = Math.min(2, window.devicePixelRatio || 1), s = canvas.clientWidth || 120;
  if (canvas.width !== Math.round(s * d)) canvas.width = canvas.height = Math.round(s * d);
  const face = () => [0, 1].map(() => ({ x: 0, sq: 0, sqv: 0, shock: 0, joy: 0, blink: 2, fx: 0, fy: 0, fr: 44, bob: 0 }));
  if (!portrait.r) { portrait.r = Object.create(Renderer.prototype); portrait.r.felt = null; portrait.r.look = face(); portrait.r.looks = [[0, 0], [0, 0]]; portrait.r.still = true; }
  const r = portrait.r, g = canvas.getContext('2d'), keep = r.look;
  if (!r.felt) r.felt = g.createPattern(feltTile(), 'repeat');
  if (still) r.look = face();
  r.looks[i] = look;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
  const k = (s * d) / (still ? 186 : 220); g.setTransform(k, 0, 0, k, (s * d) / 2, s * d * 0.57);
  if (mood) r.look[i].joy = 1;
  r.char(g, i, { x: 0, y: 0, a: still ? 0 : Math.sin(t * 1.4 + i * 2) * 0.09, c: { sh: BASE[i], gr: 0, vx: still ? 0 : Math.sin(t * 0.7 + i * 3) * 200, vy: 0, gv: 0, pin: 0, mt: 0, dir: i ? -1 : 1 } }, 1 / 60, t);
  r.look = keep;
}

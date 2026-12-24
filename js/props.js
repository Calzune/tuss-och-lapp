// Garderobens prylar: garn, rullar, knapphål, magneter, ficklampa och självlysande tyg.
import { W, hookLen, magnetState } from './sim.js';

const TAU = Math.PI * 2;
export const PAIR = ['#ffb84d', '#6fc3ff', '#c79bff'];

// ---------- Ritas en gång i bakgrunden ----------
export function clothes(g) { // plagg på galgar längst bak i garderoben
  g.save(); g.lineJoin = 'round';
  g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, 14, W, 7);
  [80, 235, 400, 575, 760, 930, 1105, 1290, 1450].forEach((x, k) => {
    const w = 62 + (k % 3) * 9, h = 190 + ((k * 67) % 120);
    g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 4; g.beginPath(); g.arc(x, 25, 9, Math.PI * 0.9, Math.PI * 2.4); g.lineTo(x, 46); g.moveTo(x - w * 0.8, 74); g.lineTo(x, 46); g.lineTo(x + w * 0.8, 74); g.stroke();
    g.fillStyle = `rgba(${['255,214,160', '160,230,215', '255,170,160'][k % 3]},.055)`;
    g.beginPath(); g.moveTo(x - 20, 58); g.lineTo(x - w, 82);
    if (k % 2) { g.lineTo(x - w - 26, 170); g.lineTo(x - w + 2, 178); g.lineTo(x - w * 0.8, 120); }
    g.lineTo(x - w * (k % 2 ? 0.8 : 1.35), 74 + h); g.lineTo(x + w * (k % 2 ? 0.8 : 1.35), 74 + h);
    if (k % 2) { g.lineTo(x + w * 0.8, 120); g.lineTo(x + w - 2, 178); g.lineTo(x + w + 26, 170); }
    g.lineTo(x + w, 82); g.lineTo(x + 20, 58); g.quadraticCurveTo(x, 76, x - 20, 58); g.closePath(); g.fill();
  });
  g.restore();
}
export function buttonhole(g, h) {
  const c = PAIR[h.c % PAIR.length], half = h.w / 2, flat = h.ny ? 0 : Math.PI / 2;
  g.save(); g.translate(h.x, h.y); g.rotate(flat); // nu ligger hålet längs x
  const r = 11;
  g.fillStyle = c; g.beginPath(); g.roundRect(-half - 6, -r - 5, h.w + 12, 2 * r + 10, r + 5); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2; g.beginPath();
  for (let x = -half + 4; x < half - 2; x += 8) { g.moveTo(x, -r - 5); g.lineTo(x + 2, -r); g.moveTo(x, r + 5); g.lineTo(x + 2, r); }
  g.stroke();
  g.fillStyle = '#120f26'; g.beginPath(); g.roundRect(-half, -r, h.w, 2 * r, r); g.fill();
  g.restore();
}
export function magnetBlock(g, x, y, w, h) {
  g.fillStyle = '#d8404c'; g.beginPath(); g.roundRect(x, y, w, h, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + 6, y + 4, w - 12, 5);
  g.fillStyle = '#dfe7ee'; const t = Math.min(30, w * 0.24); g.beginPath(); g.roundRect(x, y, t, h, 7); g.roundRect(x + w - t, y, t, h, 7); g.fill();
}
export function horseshoe(g, x, y, r, open) { // öppningen åt "open": 1 nedåt, -1 uppåt
  g.save(); g.translate(x, y); g.scale(1, open); g.lineCap = 'butt';
  g.lineWidth = r * 0.72; g.strokeStyle = '#d8404c'; g.beginPath(); g.moveTo(-r, r * 0.75); g.lineTo(-r, 0); g.arc(0, 0, r, Math.PI, TAU); g.lineTo(r, r * 0.75); g.stroke();
  g.strokeStyle = '#e9eff4'; g.beginPath(); g.moveTo(-r, r * 0.7); g.lineTo(-r, r * 1.35); g.moveTo(r, r * 0.7); g.lineTo(r, r * 1.35); g.stroke();
  g.restore();
}
export function sign(g, q) { // liten symbol under en knapp så att man ser vad den gör
  const y = q.y + 34;
  g.save();
  g.fillStyle = 'rgba(30,18,24,.6)'; g.beginPath(); g.arc(q.x, y, 19, 0, TAU); g.fill();
  if (q.sign === 'magnet') horseshoe(g, q.x, y - 1, 8, 1);
  else {
    g.strokeStyle = '#f4f1e8'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    if (q.sign === 'minus') { g.moveTo(q.x - 9, y); g.lineTo(q.x + 9, y); }
    else { g.moveTo(q.x - 10, y); g.lineTo(q.x + 10, y); g.moveTo(q.x + 3, y - 7); g.lineTo(q.x + 10, y); g.lineTo(q.x + 3, y + 7); }
    g.stroke();
  }
  g.restore();
}

// ---------- Ritas i varje bildruta ----------
function yarn(g, x0, y0, x1, y1, bend = 0) {
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2;
  g.lineCap = 'round';
  g.strokeStyle = '#b8552f'; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke();
  g.strokeStyle = '#f49a5c'; g.lineWidth = 5.5; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); g.setLineDash([]);
  g.lineCap = 'butt';
}
export function yarns(g, w, s, pos, T, mixO) { // bakom figurerna
  w.pulleys.forEach((q, k) => {
    const o = mixO(k), r = q.gap / 2;
    g.strokeStyle = '#6d432e'; g.lineWidth = 12; g.beginPath(); g.moveTo(q.x, -300); g.lineTo(q.x, q.y); g.stroke();
    // tråden går över två små trissor
    g.strokeStyle = '#b8552f'; g.lineWidth = 8; g.beginPath(); g.moveTo(q.x - r + 18, q.y - 19); g.lineTo(q.x + r - 18, q.y - 19); g.stroke();
    g.fillStyle = '#a26b45'; g.beginPath(); g.roundRect(q.x - r - 6, q.y - 9, q.gap + 12, 18, 9); g.fill();
    g.fillStyle = 'rgba(255,232,196,.5)'; g.fillRect(q.x - r, q.y - 7, q.gap, 3);
    for (const d of [-1, 1]) {
      g.save(); g.translate(q.x + d * (r - 18), q.y); g.rotate(o / 18);
      g.fillStyle = '#33a58f'; g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fill(); g.fillStyle = '#e8eef4'; for (let n = 0; n < 4; n++) { g.beginPath(); g.arc(Math.cos(n * 1.57) * 9, Math.sin(n * 1.57) * 9, 3, 0, TAU); g.fill(); }
      g.restore();
    }
  });
  w.hooks.forEach((h, k) => {
    const L = h.pu < 0 ? h.len : h.len + h.side * mixO(h.pu), who = s.ch[0].hg === k + 1 ? 0 : s.ch[1].hg === k + 1 ? 1 : -1;
    if (h.pu < 0) { g.fillStyle = '#c98f5c'; g.beginPath(); g.roundRect(h.x - 26, h.y - 14, 52, 16, 6); g.fill(); g.fillStyle = '#ffcb47'; g.beginPath(); g.arc(h.x, h.y - 2, 8, 0, TAU); g.fill(); }
    if (who >= 0) { yarn(g, h.x, h.y, pos[who].x, pos[who].y); return; }
    const sw = Math.sin(T * 1.6 + k) * 7, ex = h.x + sw, ey = h.y + L - 20;
    yarn(g, h.x, h.y, ex, ey, sw * -0.6);
    const p = 0.5 + 0.5 * Math.sin(T * 4 + k);
    g.strokeStyle = `rgba(255,240,200,${(0.12 + p * 0.22).toFixed(2)})`; g.lineWidth = 5; g.beginPath(); g.arc(ex, ey + 20, 31 + p * 4, 0, TAU); g.stroke();
    g.strokeStyle = '#b8552f'; g.lineWidth = 10; g.beginPath(); g.arc(ex, ey + 20, 19, 0, TAU); g.stroke();
    g.strokeStyle = '#f49a5c'; g.lineWidth = 6; g.setLineDash([8, 7]); g.beginPath(); g.arc(ex, ey + 20, 19, 0, TAU); g.stroke(); g.setLineDash([]);
  });
}
export function fields(g, w, s, movers, T) { // magnetfält som drar in eller stöter bort
  for (const m of w.magnets) {
    const [str, reach] = magnetState(s, m);
    if (!str) continue;
    const at = m.mv === undefined ? [0, 0] : movers[m.mv], x = m.x + at[0], y = m.y + at[1], up = m.floor ? Math.PI : 0;
    const y2 = m.floor ? 716 : y, far = Math.min(reach, 230);
    g.lineWidth = 5; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      let q = (T * (str > 0 ? 0.55 : 0.95) + k / 4) % 1; if (str > 0) q = 1 - q;
      const r = 34 + q * far;
      g.strokeStyle = `rgba(${str > 0 ? '255,150,150' : '150,215,255'},${(0.6 * Math.sin(q * Math.PI) * (m.floor && str > 0 ? 0.55 : 1)).toFixed(3)})`;
      g.beginPath(); g.arc(x, y2, r, up + 0.75, up + Math.PI - 0.75); g.stroke();
    }
    g.lineCap = 'butt';
  }
}
export function floorMagnet(g, m) { horseshoe(g, m.x, 768, 26, -1); }
export function crane(g, x, y, w, h) {
  g.strokeStyle = '#ffcb47'; g.lineWidth = 4; for (const q of [30, w - 30]) { g.beginPath(); g.moveTo(x + q, y); g.lineTo(x + q, -300); g.stroke(); }
  g.fillStyle = 'rgba(8,10,30,.28)'; g.beginPath(); g.roundRect(x + 7, y + 9, w, h, 10); g.fill();
  g.fillStyle = '#e8a33d'; g.beginPath(); g.roundRect(x + 14, y, w - 28, 36, 10); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 22, y + 4, w - 44, 5);
  magnetBlock(g, x, y + 30, w, h - 30);
}
export function plank(g, x, y, w, h) {
  g.fillStyle = '#c98f5c'; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill();
  g.fillStyle = 'rgba(255,232,196,.6)'; g.fillRect(x + 2, y, w - 4, 4);
  g.strokeStyle = 'rgba(70,35,20,.35)'; g.lineWidth = 2; for (let k = 70; k < w; k += 70) { g.beginPath(); g.moveTo(x + k, y + 3); g.lineTo(x + k, y + h - 2); g.stroke(); }
}
export function metalButton(g, x, y, r, a) {
  g.fillStyle = 'rgba(8,10,30,.25)'; g.beginPath(); g.arc(x + 5, y + 7, r, 0, TAU); g.fill();
  const gr = g.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, '#f8fbfd'); gr.addColorStop(0.45, '#b7c4cf'); gr.addColorStop(1, '#71828f');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(60,75,90,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.72, 0, TAU); g.stroke();
  g.fillStyle = '#3b4756'; for (let k = 0; k < 4; k++) { const q = a + Math.PI / 4 + (k * Math.PI) / 2; g.beginPath(); g.arc(x + Math.cos(q) * r * 0.32, y + Math.sin(q) * r * 0.32, r * 0.12, 0, TAU); g.fill(); }
}
// Tyg som bara bär när det är upplyst
export function glows(g, w, s, T) {
  w.lits.forEach((q, k) => {
    const v = s.lt[k] / 48;
    if (v > 0) {
      const f = v < 0.6 ? 0.55 + 0.45 * Math.abs(Math.sin(T * 14)) : 1; // blinkar när det snart slocknar
      g.fillStyle = `rgba(160,255,190,${(0.22 * f).toFixed(3)})`; g.beginPath(); g.roundRect(q.x - 12, q.y - 12, q.w + 24, q.h + 24, 18); g.fill();
      g.globalAlpha = 0.45 + 0.55 * f; g.fillStyle = '#8df5b0'; g.beginPath(); g.roundRect(q.x, q.y, q.w, q.h, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(q.x + 6, q.y + 3, q.w - 12, 4);
      g.fillStyle = 'rgba(20,110,70,.55)'; for (let x = q.x + 20; x < q.x + q.w - 10; x += 27) { g.beginPath(); g.arc(x, q.y + q.h / 2 + 2, 4, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    } else { g.strokeStyle = 'rgba(141,245,176,.42)'; g.lineWidth = 3; g.setLineDash([11, 9]); g.beginPath(); g.roundRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2, 8); g.stroke(); g.setLineDash([]); }
  });
}
export function torch(g, a, r) { // ficklampan i figurens hand
  g.save(); g.rotate(a); g.translate(Math.max(20, r), 0);
  g.fillStyle = '#2b3350'; g.beginPath(); g.roundRect(-30, -9, 36, 18, 5); g.fill();
  g.fillStyle = '#ffcb47'; g.beginPath(); g.moveTo(4, -10); g.lineTo(20, -17); g.lineTo(20, 17); g.lineTo(4, 10); g.closePath(); g.fill();
  g.fillStyle = '#fffbe0'; g.beginPath(); g.ellipse(20, 0, 5, 16, 0, 0, TAU); g.fill();
  g.fillStyle = '#ff7d6c'; g.beginPath(); g.arc(-12, 0, 3.5, 0, TAU); g.fill();
  g.restore();
}
// Mörkret målas på en liten duk som skalas upp: billigt, och ljusets kanter blir mjuka på köpet
export class Dark {
  constructor() { this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d'); this.q = 0.2; }
  draw(g, w, s, pos, T, view) {
    const { x0, y0, x1, y1 } = view, q = this.q, cw = Math.ceil((x1 - x0) * q), ch = Math.ceil((y1 - y0) * q), d = this.g;
    if (this.cv.width !== cw || this.cv.height !== ch) { this.cv.width = cw; this.cv.height = ch; }
    d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'copy'; d.fillStyle = `rgba(9,9,28,${(0.95 * w.def.dark).toFixed(2)})`; d.fillRect(0, 0, cw, ch);
    d.globalCompositeOperation = 'destination-out'; d.setTransform(q, 0, 0, q, -x0 * q, -y0 * q);
    const pool = (x, y, r, a) => { const k = d.createRadialGradient(x, y, r * 0.25, x, y, r); k.addColorStop(0, `rgba(0,0,0,${a})`); k.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = k; d.fillRect(x - r, y - r, 2 * r, 2 * r); };
    for (const p of pos) pool(p.x, p.y, 165, 0.85);
    w.sequins.forEach((c, k) => { if (!s.sq[k]) pool(c.x, c.y, 58, 0.5); });
    w.lits.forEach((c, k) => { if (s.lt[k]) pool(c.x + c.w / 2, c.y, 170, 0.6); });
    w.switches.forEach((c) => pool(c.x, c.y, 60, 0.4));
    for (const h of w.hooks) pool(h.x, h.y + hookLen(s, h), 80, 0.6);
    for (const [x, y, r] of w.def.glows || []) pool(x, y, r, 0.75);
    const L = w.lamp;
    if (L) {
      const p = pos[L.who], a = p.a + L.a0;
      const cone = (half, al) => { const k = d.createRadialGradient(p.x, p.y, 30, p.x, p.y, L.len); k.addColorStop(0, `rgba(0,0,0,${al})`); k.addColorStop(0.7, `rgba(0,0,0,${al * 0.85})`); k.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = k; d.beginPath(); d.moveTo(p.x, p.y); d.arc(p.x, p.y, L.len, a - half, a + half); d.closePath(); d.fill(); };
      cone(L.half + 0.05, 0.45); cone(L.half, 0.7); cone(L.half * 0.8, 0.6);
      // varmt sken i strålen
      const k = g.createRadialGradient(p.x, p.y, 30, p.x, p.y, L.len); k.addColorStop(0, 'rgba(255,232,150,.26)'); k.addColorStop(1, 'rgba(255,232,150,0)');
      g.fillStyle = k; g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, L.len, a - L.half, a + L.half); g.closePath(); g.fill();
    }
    g.imageSmoothingEnabled = true; g.drawImage(this.cv, x0, y0, cw / q, ch / q);
  }
}
// Den gömda knappen: syns när någon är nära, och glimmar till ibland
export function secretButton(g, s, at, T) {
  if (!at || s.sk) return;
  const [x, y] = at; let d = 1e9;
  for (const c of s.ch) d = Math.min(d, Math.hypot(c.x - x, c.y - y));
  const near = Math.max(0, Math.min(1, (270 - d) / 110)), ph = (T + 3) % 9, wink = ph < 0.9 ? Math.sin((ph / 0.9) * Math.PI) : 0;
  if (near > 0) {
    const r = 17 + Math.sin(T * 3) * 1.5; g.globalAlpha = near;
    g.fillStyle = 'rgba(255,214,110,.25)'; g.beginPath(); g.arc(x, y, r + 11, 0, TAU); g.fill();
    g.fillStyle = '#b97f12'; g.beginPath(); g.arc(x, y + 2.5, r, 0, TAU); g.fill(); g.fillStyle = '#ffd95e'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r * 0.72, 3.4, 5.2); g.stroke();
    g.fillStyle = '#8a5a10'; for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { g.beginPath(); g.arc(x + a, y + b, 2.4, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
  if (wink > 0) { const r = 15 * wink; g.fillStyle = `rgba(255,240,190,${(0.75 * wink).toFixed(2)})`; g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = k & 1 ? r * 0.25 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
}

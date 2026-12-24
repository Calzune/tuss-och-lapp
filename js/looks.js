// Tyger och tillbehör som låses upp med stjärnor. Bara utseende: påverkar aldrig spelet.
const TAU = Math.PI * 2;

export const HATS = [
  { id: 'std', name: 'Vanlig', need: 0 },
  { id: 'rosett', name: 'Rosett', need: 2 },
  { id: 'glasogon', name: 'Glasögon', need: 6 },
  { id: 'keps', name: 'Keps', need: 12 },
  { id: 'krans', name: 'Blomkrans', need: 19 },
  { id: 'mustasch', name: 'Mustasch', need: 27 },
  { id: 'fingerborg', name: 'Fingerborg', need: 36 },
  { id: 'horlurar', name: 'Hörlurar', need: 46 },
  { id: 'trollkarl', name: 'Trollkarlshatt', need: 60 },
  { id: 'krona', name: 'Krona', need: 80 },
];
export const FABRICS = [
  { id: 'filt', name: 'Filt', need: 0 },
  { id: 'prickigt', name: 'Prickigt', need: 4 },
  { id: 'jeans', name: 'Jeans', need: 9 },
  { id: 'randigt', name: 'Randigt', need: 15 },
  { id: 'blommigt', name: 'Blommigt', need: 23 },
  { id: 'skotskt', name: 'Skotskrutigt', need: 31 },
  { id: 'glitter', name: 'Glitter', need: 41 },
  { id: 'natthimmel', name: 'Natthimmel', need: 53 },
  { id: 'guld', name: 'Guldtyg', need: 70 },
];
export const cleanLook = (l) => { const n = (v, m) => (Number.isInteger(v) && v >= 0 && v < m ? v : 0); return Array.isArray(l) ? [n(l[0], HATS.length), n(l[1], FABRICS.length)] : [0, 0]; };

const BODY = ['#33c9b0', '#ff7d6c'];

// Tygets grundfärg. Kanten och stygnen behåller alltid figurens egen färg så att man ser vem som är vem.
export function bodyColor(fab, i) {
  return [BODY[i], BODY[i], '#4a6fa8', BODY[i], '#fbf1dd', i ? '#b63a45' : '#1f7f70', i ? '#cf4550' : '#118a78', '#262a5c', '#e9b545'][fab] || BODY[i];
}
export function drawFabric(g, fab, i, T) {
  if (fab === 1) { // prickigt
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { g.beginPath(); g.arc(x * 28 + (y & 1 ? 14 : 0), y * 22, 6.2, 0, TAU); g.fill(); }
  } else if (fab === 2) { // jeans
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2.2; g.beginPath(); for (let k = -200; k < 200; k += 9) { g.moveTo(k, -100); g.lineTo(k + 90, 100); } g.stroke();
    g.strokeStyle = '#f0b35c'; g.lineWidth = 3; g.setLineDash([9, 6]); g.strokeRect(6, 4, 46, 44); g.beginPath(); g.moveTo(6, 16); g.lineTo(52, 16); g.stroke(); g.setLineDash([]);
  } else if (fab === 3) { // randigt
    g.fillStyle = 'rgba(255,255,255,.72)'; for (let k = -5; k <= 5; k++) g.fillRect(-120, k * 30 - 7, 240, 14);
  } else if (fab === 4) { // blommigt
    for (let k = 0; k < 13; k++) {
      const x = [-52, -8, 40, -30, 18, 58, -58, -14, 34, -38, 8, 50, -4][k], y = [-54, -60, -50, -22, -26, -14, 6, 10, 14, 44, 50, 46, -90][k];
      g.fillStyle = k % 3 ? BODY[i] : '#f3b93f'; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos((q * TAU) / 5 + k) * 7, y + Math.sin((q * TAU) / 5 + k) * 7, 5.6, 0, TAU); g.fill(); }
      g.fillStyle = k % 3 ? '#fff' : '#a35a2b'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
    }
  } else if (fab === 5) { // skotskrutigt
    g.fillStyle = 'rgba(10,20,50,.34)'; for (const q of [-62, 0, 62]) { g.fillRect(q - 13, -110, 26, 220); g.fillRect(-110, q - 13, 220, 26); }
    g.fillStyle = 'rgba(255,214,110,.75)'; for (const q of [-31, 31]) { g.fillRect(q - 2, -110, 4, 220); g.fillRect(-110, q - 2, 220, 4); }
    g.fillStyle = 'rgba(255,255,255,.4)'; for (const q of [-62, 0, 62]) { g.fillRect(q - 1.2, -110, 2.4, 220); g.fillRect(-110, q - 1.2, 220, 2.4); }
  } else if (fab === 6) { // glitter
    for (let k = 0; k < 80; k++) {
      const x = ((k * 53) % 157) - 78, y = ((k * 101) % 159) - 79, a = 0.4 + 0.6 * Math.max(0, Math.sin(T * 3 + k * 1.7));
      g.fillStyle = ['rgba(255,255,255,', 'rgba(255,236,150,', 'rgba(190,240,255,'][k % 3] + a.toFixed(2) + ')';
      const r = 2.2 + (k % 4) * 1.2; g.beginPath(); g.moveTo(x, y - r * 1.5); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.5); g.lineTo(x - r, y); g.fill();
    }
  } else if (fab === 7) { // natthimmel
    for (let k = 0; k < 34; k++) { const x = ((k * 61) % 150) - 75, y = ((k * 83) % 152) - 76; g.fillStyle = `rgba(255,246,206,${(0.35 + 0.65 * Math.abs(Math.sin(T * 1.2 + k))).toFixed(2)})`; g.beginPath(); g.arc(x, y, k % 5 ? 1.7 : 3.4, 0, TAU); g.fill(); }
    g.fillStyle = '#ffe9a6'; g.beginPath(); g.arc(44, -44, 15, 0, TAU); g.fill(); g.fillStyle = '#262a5c'; g.beginPath(); g.arc(37, -48, 13, 0, TAU); g.fill();
  } else if (fab === 8) { // guldtyg
    g.strokeStyle = 'rgba(255,248,214,.55)'; g.lineWidth = 4; g.beginPath(); for (let k = -200; k < 200; k += 26) { g.moveTo(k, -100); g.lineTo(k + 200, 100); g.moveTo(k + 200, -100); g.lineTo(k, 100); } g.stroke();
    const s = ((T * 90) % 420) - 210; g.fillStyle = 'rgba(255,255,255,.32)'; g.beginPath(); g.moveTo(s, -100); g.lineTo(s + 34, -100); g.lineTo(s - 26, 100); g.lineTo(s - 60, 100); g.fill();
  }
}

// Ansiktets mitt är (x, y) och r är ungefär halva ansiktet
export function drawHat(g, id, i, x, y, r, T) {
  const h = HATS[id].id, k = r / 44;
  g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = 'round';
  const top = -27;
  if (h === 'rosett') {
    g.translate(22, top - 3); g.rotate(0.22 + Math.sin(T * 2) * 0.03);
    g.fillStyle = i ? '#3f63b8' : '#e2497b'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 14, -22, s * 31, -14); g.quadraticCurveTo(s * 25, 0, s * 31, 15); g.quadraticCurveTo(s * 14, 20, 0, 0); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.45)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 18, -5, 3, 0, TAU); g.arc(s * 21, 7, 3, 0, TAU); g.fill(); }
    g.fillStyle = i ? '#2c4a90' : '#b22f5d'; g.beginPath(); g.roundRect(-7, -8, 14, 16, 5); g.fill();
  } else if (h === 'glasogon') {
    g.strokeStyle = '#2a2238'; g.lineWidth = 5; for (const s of [-1, 1]) { g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(s * 18.5, -3.5, 16.5, 0, TAU); g.fill(); g.stroke(); }
    g.beginPath(); g.moveTo(-2.5, -5); g.lineTo(2.5, -5); g.moveTo(-35, -6); g.lineTo(-45, -10); g.moveTo(35, -6); g.lineTo(45, -10); g.stroke();
  } else if (h === 'keps') {
    g.translate(0, top + 3); g.rotate(-0.06);
    g.fillStyle = i ? '#2f7fbf' : '#e58a2e'; g.beginPath(); g.moveTo(-34, 0); g.bezierCurveTo(-34, -40, 34, -40, 34, 0); g.closePath(); g.fill();
    g.fillStyle = i ? '#1f5f95' : '#b9651a'; g.beginPath(); g.moveTo(10, 1); g.quadraticCurveTo(48, -8, 64, 7); g.quadraticCurveTo(40, 10, 10, 6); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(4, -14, 0, -2); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -30, 4, 0, TAU); g.fill();
  } else if (h === 'krans') {
    const C = ['#f3b93f', '#f47c9c', '#fff', '#a58be0', '#f47c9c', '#f3b93f', '#fff'];
    g.strokeStyle = '#4f9a57'; g.lineWidth = 6; g.beginPath(); g.arc(0, 22, 60, Math.PI * 1.27, Math.PI * 1.73); g.stroke();
    C.forEach((c, q) => { const a = Math.PI * (1.26 + q * 0.08), fx = Math.cos(a) * 60, fy = 22 + Math.sin(a) * 60; g.fillStyle = c; for (let n = 0; n < 5; n++) { g.beginPath(); g.arc(fx + Math.cos((n * TAU) / 5) * 5.4, fy + Math.sin((n * TAU) / 5) * 5.4, 4.6, 0, TAU); g.fill(); } g.fillStyle = '#c4682a'; g.beginPath(); g.arc(fx, fy, 3.4, 0, TAU); g.fill(); });
  } else if (h === 'mustasch') {
    g.translate(0, 13); g.fillStyle = '#4a2d24'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -3); g.bezierCurveTo(s * 10, -13, s * 24, -3, s * 33, -11); g.bezierCurveTo(s * 32, 6, s * 12, 11, 0, 3); g.fill(); }
  } else if (h === 'fingerborg') {
    g.translate(0, top + 2); const gr = g.createLinearGradient(-26, 0, 26, 0); gr.addColorStop(0, '#8fa0b0'); gr.addColorStop(0.4, '#f3f7fa'); gr.addColorStop(1, '#8496a6');
    g.fillStyle = gr; g.beginPath(); g.moveTo(-28, 2); g.lineTo(-21, -40); g.quadraticCurveTo(0, -54, 21, -40); g.lineTo(28, 2); g.closePath(); g.fill();
    g.fillStyle = 'rgba(70,85,105,.5)'; for (let q = 0; q < 4; q++) for (let n = -2; n <= 2; n++) { g.beginPath(); g.arc(n * (8 + q * 0.6) + (q & 1 ? 4 : 0) - 2, -36 + q * 8, 1.8, 0, TAU); g.fill(); }
    g.fillStyle = '#b9c7d3'; g.beginPath(); g.roundRect(-32, -5, 64, 9, 4); g.fill();
  } else if (h === 'horlurar') {
    g.strokeStyle = '#3a3f5e'; g.lineWidth = 8; g.beginPath(); g.arc(0, -2, 44, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
    g.fillStyle = '#ffcb47'; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 45 - 9, -12, 18, 30, 8); g.fill(); }
  } else if (h === 'trollkarl') {
    g.translate(0, top + 3); g.rotate(-0.08);
    g.fillStyle = '#4b3fa0'; g.beginPath(); g.moveTo(-32, 0); g.quadraticCurveTo(-8, -36, 2, -76); g.quadraticCurveTo(14, -34, 32, 0); g.closePath(); g.fill();
    g.fillStyle = '#ffd95e'; for (const [a, b, q] of [[-8, -14, 6], [9, -26, 5], [2, -50, 4]]) { g.beginPath(); for (let n = 0; n < 10; n++) { const u = (n * Math.PI) / 5 - Math.PI / 2, w = n & 1 ? q * 0.45 : q; g.lineTo(a + Math.cos(u) * w, b + Math.sin(u) * w); } g.fill(); }
    g.fillStyle = '#382e80'; g.beginPath(); g.ellipse(0, 1, 48, 8, 0, 0, TAU); g.fill();
  } else if (h === 'krona') {
    g.translate(0, top + 4); g.fillStyle = '#ffcb47'; g.strokeStyle = '#b97f12'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-31, 0); g.lineTo(-36, -34); g.lineTo(-16, -17); g.lineTo(0, -42); g.lineTo(16, -17); g.lineTo(36, -34); g.lineTo(31, 0); g.closePath(); g.fill(); g.stroke();
    for (const [a, b, c] of [[0, -9, '#e2497b'], [-18, -8, '#33c9b0'], [18, -8, '#33c9b0']]) { g.fillStyle = c; g.beginPath(); g.arc(a, b, 4.5, 0, TAU); g.fill(); }
    g.fillStyle = '#fff'; for (const [a, b] of [[-36, -35], [0, -43], [36, -35]]) { g.beginPath(); g.arc(a, b, 4, 0, TAU); g.fill(); }
  }
  g.restore();
}

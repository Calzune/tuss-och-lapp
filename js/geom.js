// Polygongeometri: klippning, uppdelning i konvexa bitar, punkttester.
// Polygoner är platta arrayer [x0,y0,x1,y1,...] med positiv area (y pekar nedåt).
import polygonClipping from '../vendor/polygon-clipping.js';

const Q = 16; // koordinater kvantiseras till 1/16 enhet => stabil klippning
const quant = (v) => Math.round(v * Q) / Q;

export function signedArea(p) {
  let s = 0;
  const n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1];
  return s / 2;
}

export function reversed(p) {
  const out = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]);
  return out;
}

export function pointInPoly(p, x, y) {
  let inside = false;
  const n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const yi = p[i + 1], yj = p[j + 1];
    if (yi > y !== yj > y && x < ((p[j] - p[i]) * (y - yi)) / (yj - yi) + p[i]) inside = !inside;
  }
  return inside;
}

export function distToPoly2(p, x, y) {
  let best = 1e18;
  const n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ax = p[j], ay = p[j + 1], ex = p[i] - ax, ey = p[i + 1] - ay;
    const l2 = ex * ex + ey * ey;
    let t = l2 > 0 ? ((x - ax) * ex + (y - ay) * ey) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - ax - ex * t, dy = y - ay - ey * t;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return best;
}

// Tar bort dubbletter, nästan raka hörn och nåltunna flisor.
function clean(p) {
  let pts = [];
  for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]);
  let changed = true;
  while (changed && pts.length > 3) {
    changed = false;
    for (let i = 0; i < pts.length && pts.length > 3; i++) {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      const lu = Math.sqrt(ux * ux + uy * uy), lv = Math.sqrt(vx * vx + vy * vy);
      const wx = c[0] - a[0], wy = c[1] - a[1], lw = Math.sqrt(wx * wx + wy * wy);
      const cross = ux * vy - uy * vx, dot = ux * vx + uy * vy;
      const tiny = lu < 2;
      const straight = lw > 0 && Math.abs(cross) / lw < 0.35 && dot > 0;
      const spike = dot < 0 && Math.abs(cross) < 0.14 * lu * lv;
      const crumb = Math.abs(cross) < 26; // liten flik, t.ex. rest vid ett rundat hörn
      if (tiny || straight || spike || crumb) {
        pts.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  const out = [];
  for (const q of pts) out.push(q[0], q[1]);
  return out;
}

const toRing = (p) => {
  const r = [];
  for (let i = 0; i < p.length; i += 2) r.push([p[i], p[i + 1]]);
  return r;
};
function fromRing(r) {
  const p = [];
  const n = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.length - 1 : r.length;
  for (let i = 0; i < n; i++) p.push(quant(r[i][0]), quant(r[i][1]));
  return signedArea(p) < 0 ? reversed(p) : p;
}

function difference(a, b) {
  // Biblioteket kan i sällsynta fall kasta fel när kanter nästan sammanfaller;
  // då flyttas saxen någon tiondel och vi försöker igen (lika på båda mobilerna).
  for (let k = 0; k < 4; k++) {
    try {
      const m = k * 0.1875;
      const bb = [];
      for (let i = 0; i < b.length; i += 2) bb.push(quant(b[i]) + m, quant(b[i + 1]) - m * 0.5);
      return polygonClipping.difference([toRing(a)], [toRing(bb)]);
    } catch (e) { /* försök igen */ }
  }
  return null;
}

// Hål i mitten går inte att klippa utan att saxen kommer in från kanten:
// lägg till ett smalt snitt från hålet till närmaste ytterkant.
function slitFor(hole, outer) {
  let best = 1e18, hx = 0, hy = 0, ox = 0, oy = 0;
  const n = outer.length;
  for (let h = 0; h < hole.length; h += 2) {
    const x = hole[h], y = hole[h + 1];
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const ax = outer[j], ay = outer[j + 1], ex = outer[i] - ax, ey = outer[i + 1] - ay;
      const l2 = ex * ex + ey * ey;
      let t = l2 > 0 ? ((x - ax) * ex + (y - ay) * ey) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + ex * t, qy = ay + ey * t;
      const d = (x - qx) * (x - qx) + (y - qy) * (y - qy);
      if (d < best) { best = d; hx = x; hy = y; ox = qx; oy = qy; }
    }
  }
  const l = Math.sqrt(best) || 1;
  const dx = (ox - hx) / l, dy = (oy - hy) / l;
  const ax = hx - dx * 6, ay = hy - dy * 6, bx = ox + dx * 6, by = oy + dy * 6;
  const nx = -dy * 4, ny = dx * 4;
  return [ax + nx, ay + ny, ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny];
}

// Klipper bort b ur a. Ger { main, scraps } eller null om inget klipptes.
export function cutPoly(a, b) {
  let res = difference(a, b);
  if (!res) return null;
  const before = Math.abs(signedArea(a));
  for (let guard = 0; guard < 4; guard++) {
    let holed = null;
    for (const poly of res) if (poly.length > 1) { holed = poly; break; }
    if (!holed) break;
    const slit = slitFor(fromRing(holed[1]), fromRing(holed[0]));
    try {
      res = polygonClipping.difference(res, [toRing(slit.map(quant))]);
    } catch (e) { break; }
  }
  const parts = [];
  for (const poly of res) {
    const p = clean(fromRing(poly[0]));
    if (p.length >= 6) {
      const ar = Math.abs(signedArea(p));
      if (ar > 40) parts.push({ p, ar });
    }
  }
  let main = null;
  for (const q of parts) if (!main || q.ar > main.ar) main = q;
  if (main && before - main.ar < 25) return null;
  return { main: main ? main.p : null, area: main ? main.ar : 0, scraps: parts.filter((q) => q !== main).map((q) => q.p) };
}

export function intersectPoly(a, b) {
  try {
    return polygonClipping.intersection([toRing(a)], [toRing(b)]).map((poly) => fromRing(poly[0]));
  } catch (e) { return []; }
}

export function unionPoly(list) {
  const r = polygonClipping.union(...list.map((p) => [toRing(p)]));
  return r.map((poly) => fromRing(poly[0]));
}

// --- Uppdelning i konvexa bitar (öronklippning + hopslagning) ---
function cross3(p, i, j, k) {
  return (p[2 * j] - p[2 * i]) * (p[2 * k + 1] - p[2 * j + 1]) - (p[2 * j + 1] - p[2 * i + 1]) * (p[2 * k] - p[2 * j]);
}

function triangulate(p) {
  const idx = [];
  for (let i = 0; i < p.length / 2; i++) idx.push(i);
  const tris = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < 500) {
    let bestI = -1, bestScore = -1e18;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      const cr = cross3(p, a, b, c);
      if (cr <= 1e-9) continue;
      let ok = true;
      for (const q of idx) {
        if (q === a || q === b || q === c) continue;
        if (cross3(p, a, b, q) >= 0 && cross3(p, b, c, q) >= 0 && cross3(p, c, a, q) >= 0) { ok = false; break; }
      }
      if (!ok) continue;
      const dx = p[2 * c] - p[2 * a], dy = p[2 * c + 1] - p[2 * a + 1];
      const score = -(dx * dx + dy * dy);
      if (score > bestScore) { bestScore = score; bestI = i; }
    }
    if (bestI < 0) {
      // Degenererat: klipp det mest konvexa hörnet ändå.
      let bc = -1e18;
      for (let i = 0; i < idx.length; i++) {
        const cr = cross3(p, idx[(i + idx.length - 1) % idx.length], idx[i], idx[(i + 1) % idx.length]);
        if (cr > bc) { bc = cr; bestI = i; }
      }
    }
    const a = idx[(bestI + idx.length - 1) % idx.length], b = idx[bestI], c = idx[(bestI + 1) % idx.length];
    if (cross3(p, a, b, c) > 1e-9) tris.push([a, b, c]);
    idx.splice(bestI, 1);
  }
  if (idx.length === 3 && cross3(p, idx[0], idx[1], idx[2]) > 1e-9) tris.push(idx);
  return tris;
}

function tryMerge(p, a, b) {
  for (let i = 0; i < a.length; i++) {
    const a0 = a[i], a1 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      if (b[j] !== a1 || b[(j + 1) % b.length] !== a0) continue;
      const m = [];
      for (let k = 0; k < a.length; k++) m.push(a[(i + 1 + k) % a.length]);
      for (let k = 2; k < b.length; k++) m.push(b[(j + k) % b.length]);
      for (let k = 0; k < m.length; k++) {
        if (cross3(p, m[k], m[(k + 1) % m.length], m[(k + 2) % m.length]) < -1e-6) return null;
      }
      return m;
    }
  }
  return null;
}

export function convexPieces(p) {
  const polys = triangulate(p);
  let again = true;
  while (again) {
    again = false;
    outer: for (let i = 0; i < polys.length; i++) {
      for (let j = i + 1; j < polys.length; j++) {
        const m = tryMerge(p, polys[i], polys[j]);
        if (m) { polys[i] = m; polys.splice(j, 1); again = true; break outer; }
      }
    }
  }
  const n = p.length / 2;
  return polys.map((ix) => {
    const v = [], ext = [];
    for (let k = 0; k < ix.length; k++) {
      v.push(p[2 * ix[k]], p[2 * ix[k] + 1]);
      ext.push((ix[k] + 1) % n === ix[(k + 1) % ix.length] ? 1 : 0);
    }
    return makePiece(v, ext);
  });
}

export function makePiece(v, ext) {
  const n = [];
  const c = v.length;
  for (let i = 0; i < c; i += 2) {
    const j = (i + 2) % c;
    const ex = v[j] - v[i], ey = v[j + 1] - v[i + 1];
    const l = Math.sqrt(ex * ex + ey * ey) || 1;
    n.push(ey / l, -ex / l);
  }
  if (!ext) { ext = []; for (let i = 0; i < c / 2; i++) ext.push(1); }
  return { v, n, ext };
}

// En figurs form: punkter + färdigräknade konvexa bitar.
export function makeShape(p) {
  let r2 = 0;
  for (let i = 0; i < p.length; i += 2) r2 = Math.max(r2, p[i] * p[i] + p[i + 1] * p[i + 1]);
  return { p, area: Math.abs(signedArea(p)), pieces: convexPieces(p), rad: Math.sqrt(r2) };
}

export function boxPts(x, y, w, h) {
  return [x, y, x + w, y, x + w, y + h, x, y + h];
}

// Kollision (SAT + kantklippning) och impulslösare. Helt deterministisk.
const SPEC = 26; // hur långt i förväg kontakter hittas (hindrar genomskärning)

export function toWorld(piece, x, y, c, s, out) {
  const v = piece.v, n = piece.n, m = v.length;
  const o = out || { v: new Array(m), n: new Array(m), ext: piece.ext, x0: 0, y0: 0, x1: 0, y1: 0 };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < m; i += 2) {
    const px = x + c * v[i] - s * v[i + 1], py = y + s * v[i] + c * v[i + 1];
    o.v[i] = px; o.v[i + 1] = py;
    o.n[i] = c * n[i] - s * n[i + 1];
    o.n[i + 1] = s * n[i] + c * n[i + 1];
    if (px < x0) x0 = px;
    if (px > x1) x1 = px;
    if (py < y0) y0 = py;
    if (py > y1) y1 = py;
  }
  o.x0 = x0; o.y0 = y0; o.x1 = x1; o.y1 = y1;
  return o;
}

export const near = (a, b, m) => a.x0 - m < b.x1 && a.x1 + m > b.x0 && a.y0 - m < b.y1 && a.y1 + m > b.y0;

function edgeSep(a, i, b) {
  const nx = a.n[i], ny = a.n[i + 1], vx = a.v[i], vy = a.v[i + 1], bv = b.v;
  let m = 1e18;
  for (let k = 0; k < bv.length; k += 2) {
    const d = (bv[k] - vx) * nx + (bv[k + 1] - vy) * ny;
    if (d < m) m = d;
  }
  return m;
}

export function overlaps(a, b) {
  if (!near(a, b, 0)) return false;
  for (let i = 0; i < a.v.length; i += 2) if (edgeSep(a, i, b) > 0) return false;
  for (let i = 0; i < b.v.length; i += 2) if (edgeSep(b, i, a) > 0) return false;
  return true;
}

// Kontakter mellan två konvexa bitar. Normalen pekar från a till b.
// up: om a är mark och b är grunt nedsjunken => behandla som golv (inga snubbelkanter).
export function polyPoly(a, b, up, out) {
  if (!near(a, b, SPEC)) return;
  let bestA = -1e18, ia = -1, bestB = -1e18, ib = -1;
  for (let i = 0; i < a.v.length; i += 2) {
    const s = edgeSep(a, i, b);
    if (s > SPEC) return;
    if (up && a.n[i + 1] < -0.98 && s > -3.2 && a.ext[i >> 1]) { bestA = 1e9; ia = i; continue; }
    if (a.ext[i >> 1] && s > bestA) { bestA = s; ia = i; }
    else if (!a.ext[i >> 1] && s > 0) return;
  }
  for (let i = 0; i < b.v.length; i += 2) {
    const s = edgeSep(b, i, a);
    if (s > SPEC) return;
    if (b.ext[i >> 1]) { if (s > bestB) { bestB = s; ib = i; } }
    else if (s > 0) return;
  }
  if (ia < 0 && ib < 0) return;
  const flip = ia < 0 || (ib >= 0 && bestB > bestA + 0.05);
  const r = flip ? b : a, q = flip ? a : b, i = flip ? ib : ia;
  const nx = r.n[i], ny = r.n[i + 1];
  const m = r.v.length, j = (i + 2) % m;
  // infallande kant
  let inc = 0, md = 1e18;
  for (let k = 0; k < q.n.length; k += 2) {
    const d = q.n[k] * nx + q.n[k + 1] * ny;
    if (d < md) { md = d; inc = k; }
  }
  const qm = q.v.length, inc2 = (inc + 2) % qm;
  let ax = q.v[inc], ay = q.v[inc + 1], bx = q.v[inc2], by = q.v[inc2 + 1];
  // klipp mot referenskantens ändar
  const tx = -ny, ty = nx;
  const lo = r.v[i] * tx + r.v[i + 1] * ty, hi = r.v[j] * tx + r.v[j + 1] * ty;
  const mn = lo < hi ? lo : hi, mx = lo < hi ? hi : lo;
  let da = ax * tx + ay * ty, db = bx * tx + by * ty;
  if ((da < mn && db < mn) || (da > mx && db > mx)) return;
  const len = db - da;
  if (len > 1e-9 || len < -1e-9) {
    const cl = (d) => {
      const t = (d - da) / len;
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    };
    const pa = da < mn ? cl(mn) : da > mx ? cl(mx) : null;
    const pb = db < mn ? cl(mn) : db > mx ? cl(mx) : null;
    if (pa) { ax = pa[0]; ay = pa[1]; }
    if (pb) { bx = pb[0]; by = pb[1]; }
  }
  const sg = flip ? -1 : 1;
  const sa = (ax - r.v[i]) * nx + (ay - r.v[i + 1]) * ny;
  const sb = (bx - r.v[i]) * nx + (by - r.v[i + 1]) * ny;
  if (sa < SPEC) out.push({ nx: nx * sg, ny: ny * sg, px: ax, py: ay, sep: sa });
  if (sb < SPEC && (ax - bx) * (ax - bx) + (ay - by) * (ay - by) > 1) out.push({ nx: nx * sg, ny: ny * sg, px: bx, py: by, sep: sb });
}

// Konvex bit (a) mot cirkel (b).
export function polyCircle(a, cx, cy, r, out) {
  if (cx + r + SPEC < a.x0 || cx - r - SPEC > a.x1 || cy + r + SPEC < a.y0 || cy - r - SPEC > a.y1) return;
  const v = a.v, n = a.n, m = v.length;
  let best = -1e18, bi = 0, bestExt = -1e18, be = -1;
  for (let i = 0; i < m; i += 2) {
    const s = (cx - v[i]) * n[i] + (cy - v[i + 1]) * n[i + 1];
    if (s > r + SPEC) return;
    if (s > best) { best = s; bi = i; }
    if (a.ext[i >> 1] && s > bestExt) { bestExt = s; be = i; }
  }
  if (best <= 0) { // mitten är inuti: ut genom närmaste riktiga kant
    if (be < 0) return;
    out.push({ nx: n[be], ny: n[be + 1], px: cx, py: cy, sep: bestExt - r });
    return;
  }
  const j = (bi + 2) % m;
  // närmaste punkt på hela biten
  let bd = 1e18, qx = 0, qy = 0;
  for (let i = 0, k = m - 2; i < m; k = i, i += 2) {
    const ex = v[i] - v[k], ey = v[i + 1] - v[k + 1];
    let t = ((cx - v[k]) * ex + (cy - v[k + 1]) * ey) / (ex * ex + ey * ey || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = v[k] + ex * t, y = v[k + 1] + ey * t;
    const d = (cx - x) * (cx - x) + (cy - y) * (cy - y);
    if (d < bd) { bd = d; qx = x; qy = y; }
  }
  void j;
  const d = Math.sqrt(bd);
  if (d > r + SPEC || d < 1e-6) return;
  out.push({ nx: (cx - qx) / d, ny: (cy - qy) / d, px: qx, py: qy, sep: d - r });
}

export function circleCircle(ax, ay, ar, bx, by, br, out) {
  const dx = bx - ax, dy = by - ay, d2 = dx * dx + dy * dy, rr = ar + br + SPEC;
  if (d2 > rr * rr) return;
  const d = Math.sqrt(d2) || 1;
  const nx = d2 > 0 ? dx / d : 0, ny = d2 > 0 ? dy / d : -1;
  out.push({ nx, ny, px: ax + nx * ar, py: ay + ny * ar, sep: d - ar - br });
}

// Kropp: {x,y,vx,vy,w, im,ii, px,py,pw, useW}
export function solve(contacts, dt) {
  const inv = 1 / dt;
  for (const c of contacts) {
    const a = c.a, b = c.b;
    c.rax = c.px - a.x; c.ray = c.py - a.y;
    c.rbx = c.px - b.x; c.rby = c.py - b.y;
    const ra = c.rax * c.ny - c.ray * c.nx, rb = c.rbx * c.ny - c.rby * c.nx;
    const k = a.im + b.im + a.ii * ra * ra + b.ii * rb * rb;
    c.mn = k > 0 ? 1 / k : 0;
    const tx = -c.ny, ty = c.nx;
    const ta = c.rax * ty - c.ray * tx, tb = c.rbx * ty - c.rby * tx;
    const kt = a.im + b.im + a.ii * ta * ta + b.ii * tb * tb;
    c.mt = kt > 0 ? 1 / kt : 0;
    c.jn = 0; c.jt = 0; c.jp = 0;
    c.ka = c.noW ? 0 : 1; c.kb = c.noW ? 0 : 1;
    if (c.lever) { c.ka = 1; c.kb = 0; } // gungbräda: bara brädans rotation räknas
    const vn = relN(c);
    c.bounce = c.e > 0 && vn < -140 && c.sep < 4 ? -c.e * vn : 0;
    c.tv = c.sep > 0 ? -c.sep * inv : 0;
    c.pv = c.sep < -0.4 ? Math.min(-c.sep - 0.4, 14) * c.beta * inv : 0;
  }
  for (let it = 0; it < 9; it++) {
    for (const c of contacts) {
      const a = c.a, b = c.b;
      if (c.mu > 0) {
        const tx = -c.ny, ty = c.nx;
        const vt = (velX(b, c.rby, c.kb) - velX(a, c.ray, c.ka)) * tx + (velY(b, c.rbx, c.kb) - velY(a, c.rax, c.ka)) * ty;
        let j = c.jt - vt * c.mt;
        const lim = c.mu * c.jn;
        j = j > lim ? lim : j < -lim ? -lim : j;
        const d = j - c.jt; c.jt = j;
        push(a, b, c, tx * d, ty * d);
      }
      const vn = relN(c);
      let j = c.jn + (c.tv + c.bounce - vn) * c.mn;
      if (j < 0) j = 0;
      const d = j - c.jn; c.jn = j;
      if (d !== 0) push(a, b, c, c.nx * d, c.ny * d);
    }
  }
  for (let it = 0; it < 6; it++) {
    for (const c of contacts) {
      if (c.sep > 0) continue;
      const a = c.a, b = c.b;
      const vn = (b.px - b.pw * c.rby - a.px + a.pw * c.ray) * c.nx + (b.py + b.pw * c.rbx - a.py - a.pw * c.rax) * c.ny;
      let j = c.jp + (c.pv - vn) * c.mn;
      if (j < 0) j = 0;
      const d = j - c.jp; c.jp = j;
      const ix = c.nx * d, iy = c.ny * d;
      a.px -= ix * a.im; a.py -= iy * a.im; a.pw -= (c.rax * iy - c.ray * ix) * a.ii;
      b.px += ix * b.im; b.py += iy * b.im; b.pw += (c.rbx * iy - c.rby * ix) * b.ii;
    }
  }
}
const velX = (b, ry, k) => b.vx - b.w * ry * k;
const velY = (b, rx, k) => b.vy + b.w * rx * k;
const relN = (c) => (velX(c.b, c.rby, c.kb) - velX(c.a, c.ray, c.ka)) * c.nx + (velY(c.b, c.rbx, c.kb) - velY(c.a, c.rax, c.ka)) * c.ny;
function push(a, b, c, ix, iy) {
  a.vx -= ix * a.im; a.vy -= iy * a.im; a.w -= (c.rax * iy - c.ray * ix) * a.ii;
  b.vx += ix * b.im; b.vy += iy * b.im; b.w += (c.rbx * iy - c.rby * ix) * b.ii;
}

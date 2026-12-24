// Spelvärlden. step(state, inputs) räknar ut nästa bildruta helt deterministiskt,
// så att två mobiler med samma knapptryckningar alltid får samma värld.
import { dsin, dcos, wrap, PI, TAU } from './dmath.js';
import { cutPoly, makeShape, makePiece, pointInPoly, distToPoly2, boxPts } from './geom.js';
import { toWorld, near, overlaps, polyPoly, polyCircle, circleCircle, solve } from './physics.js';

const F_Y = 720;
export const W = 1600, H = 800, FPS = 60, DT = 1 / 60;
export const IN = { L: 1, R: 2, JUMP: 4, ROTL: 8, ROTR: 16, CUT: 32, MEND: 64, PIN: 128 };

const GRAV = 2400, SPEED = 335, JUMP = 905, VMAX = 1250;
const FAN_LIFT = 1.75, FAN_UP = 430; // blåsten bär den som har minst 57 % av sitt filt kvar
const SWING = 1250, LETGO = 640; // fart i garnet och skjuts när man släpper
const PORT_OUT = [340, 700, 60]; // minsta fart ut ur ett knapphål: vägg, golv, tak
const LIT = 48; // så länge bär upplyst tyg efter att ljuset flyttat sig
const MEND_HOLD = 18, WIN_HOLD = 40;

const q16 = (v) => Math.round(v * 16) / 16;
export function tussPts(r = 73, n = 28) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = wrap((i * TAU) / n);
    p.push(q16(r * dcos(a)), q16(r * dsin(a)));
  }
  return p;
}
export function lappPts(h = 73) {
  const r = 6;
  return [-h + r, -h, h - r, -h, h, -h + r, h, h - r, h - r, h, -h + r, h, -h, h - r, -h, -h + r];
}
export const BASE = [makeShape(tussPts()), makeShape(lappPts())];

export function worldPts(p, x, y, a) {
  const c = dcos(a), s = dsin(a), o = new Array(p.length);
  for (let i = 0; i < p.length; i += 2) {
    o[i] = x + c * p[i] - s * p[i + 1];
    o[i + 1] = y + s * p[i] + c * p[i + 1];
  }
  return o;
}

// ---------- Bana -> färdig värld ----------
export function buildLevel(def) {
  const solids = def.solids.map((s) => {
    const p = makePiece(s.p || boxPts(s.x, s.y, s.w, s.h));
    return toWorld(p, 0, 0, 1, 0);
  });
  // osynliga ytterväggar
  for (const b of [[-200, -600, 200, 1600], [W, -600, 200, 1600], [-200, -160, W + 400, 150]]) solids.push(toWorld(makePiece(boxPts(...b)), 0, 0, 1, 0));
  const movers = (def.movers || []).map((m) => ({ ...m, piece: makePiece(boxPts(0, 0, m.w, m.h)) }));
  const switches = (def.switches || []).map((s) => ({ ...s, zone: toWorld(makePiece(boxPts(s.x - s.w / 2, s.y - 9, s.w, 9)), 0, 0, 1, 0) }));
  const hazards = (def.hazards || []).map((h) => ({ ...h, piece: makePiece(boxPts(0, 0, h.w, h.h)), zone: toWorld(makePiece(boxPts(h.x, h.y, h.w, h.h)), 0, 0, 1, 0) }));
  let target = null;
  if (def.target) target = prepTarget(def.target);
  // Garn: enkla öglor, och rullar där två öglor sitter i samma tråd
  const hooks = (def.yarns || []).map((y) => ({ x: y.x, y: y.y, len: y.len, pu: -1, side: 0 }));
  (def.pulleys || []).forEach((q, k) => { for (const side of [-1, 1]) hooks.push({ x: q.x + (side * q.gap) / 2, y: q.y, len: q.len, pu: k, side: -side }); });
  // Knapphål sitter i par: 0-1, 2-3 ...
  const holes = (def.holes || []).map((h, k) => ({ ...h, to: k ^ 1 }));
  const lits = [], litOf = solids.map(() => -1);
  def.solids.forEach((q, k) => { if (q.lit) { litOf[k] = lits.length; lits.push({ k, x: q.x, y: q.y, w: q.w, h: q.h }); } });
  const lamp = def.lamp ? { a0: 0, len: 900, half: 0.27, ...def.lamp } : null;
  if (lamp) lamp.cos = dcos(lamp.half);
  return { def, solids, movers, hooks, holes, lits, litOf, lamp, pulleys: def.pulleys || [], magnets: def.magnets || [], switches, hazards, belts: def.belts || [], fans: def.fans || [],
    boards: (def.boards || []).map((b) => ({ ...b, piece: makePiece(boxPts(-b.half, -b.th / 2, 2 * b.half, b.th)), max: (F_Y - b.y - b.th / 2) / b.half })), sequins: def.sequins || [], cups: def.cups || [], objs: def.objs || [], target };
}

function prepTarget(t) {
  const G = 9, M = 90;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of t.polys) for (let i = 0; i < p.length; i += 2) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
    y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
  }
  const inner = [], outer = [];
  for (let y = y0 - M + G / 2; y < y1 + M; y += G) for (let x = x0 - M + G / 2; x < x1 + M; x += G) {
    let hit = false;
    for (const p of t.polys) if (pointInPoly(p, x, y)) { hit = true; break; }
    (hit ? inner : outer).push(x, y);
  }
  return { ...t, inner, outer, cov: t.cov || 0.86, spill: t.spill || 0.16, box: [x0, y0, x1, y1] };
}

export function initState(world, level) {
  const d = world.def;
  const ch = [0, 1].map((i) => ({
    x: d.spawn[i][0], y: d.spawn[i][1], a: 0, vx: 0, vy: 0, w: 0, sh: BASE[i], ps: null,
    gr: 0, gv: 0, on: 0, belt: -1, jb: 0, pin: 0, pa: 1, mt: 0, cd: 0, pi: 0, rt: 0, dir: i ? -1 : 1,
    hg: 0, hl: 0, hc: 0, tp: 0, fg: 0,
  }));
  return {
    f: 0, lv: level, ch,
    ob: world.objs.map((o) => ({ x: o.x, y: o.y, a: 0, vx: 0, vy: 0, w: 0, inn: 0, rs: 0, tp: 0 })),
    mv: world.movers.map((m) => ({ t: m.t0 || 0, d: 1, z: 0 })),
    bv: world.belts.map(() => 0),
    bd: world.boards.map((b) => ({ a: b.a0 || 0, w: 0 })),
    pu: world.pulleys.map(() => ({ o: 0, v: 0 })), lt: world.lits.map(() => 0), nc: 0, sk: 0,
    sw: world.switches.map(() => 0),
    sq: world.sequins.map(() => 0),
    ride: 0, g0: 1e9, g1: 1e9, fill: 0, spill: 0, hold: 0, win: 0,
  };
}

export function cloneState(s) {
  return {
    f: s.f, lv: s.lv,
    ch: [{ ...s.ch[0] }, { ...s.ch[1] }],
    ob: s.ob.map((o) => ({ ...o })), mv: s.mv.map((o) => ({ ...o })), bd: s.bd.map((o) => ({ ...o })),
    pu: s.pu.map((o) => ({ ...o })), lt: s.lt.slice(), nc: s.nc, sk: s.sk,
    bv: s.bv.slice(), sw: s.sw.slice(), sq: s.sq.slice(),
    ride: s.ride, g0: s.g0, g1: s.g1, fill: s.fill, spill: s.spill, hold: s.hold, win: s.win,
  };
}

export function packState(s) {
  const c = cloneState(s);
  c.ch = c.ch.map((h, i) => ({ ...h, sh: h.sh === BASE[i] ? 0 : h.sh.p, ps: h.ps === null ? null : h.ps === BASE[i] ? 0 : h.ps.p }));
  return c;
}
export function unpackState(o) {
  const s = cloneState(o);
  s.ch.forEach((h, i) => {
    h.sh = h.sh === 0 ? BASE[i] : makeShape(h.sh);
    h.ps = h.ps === null ? null : h.ps === 0 ? BASE[i] : makeShape(h.ps);
  });
  return s;
}

const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
export function hashState(s) {
  let h = 2166136261;
  const add = (v) => {
    f64[0] = v;
    h = Math.imul(h ^ u32[0], 16777619);
    h = Math.imul(h ^ u32[1], 16777619);
  };
  for (const c of s.ch) {
    add(c.x); add(c.y); add(c.a); add(c.vx); add(c.vy); add(c.pin); add(c.hg); add(c.hl); add(c.sh.p.length);
    for (const v of c.sh.p) add(v);
  }
  for (const o of s.ob) { add(o.x); add(o.y); add(o.a); add(o.vx); add(o.vy); }
  for (const m of s.mv) add(m.t);
  for (const b of s.bd) { add(b.a); add(b.w); }
  for (const q of s.pu) { add(q.o); add(q.v); }
  for (const v of s.lt) add(v);
  add(s.nc); add(s.sk);
  for (const v of s.sq) add(v);
  for (const v of s.sw) add(v);
  add(s.win); add(s.hold); add(s.ride);
  return h >>> 0;
}

// ---------- Hjälpare ----------
const cache = [[], []];
function charPieces(i, c) {
  const co = dcos(c.a), si = dsin(c.a), ps = c.sh.pieces, out = cache[i];
  out.length = 0;
  for (const p of ps) out.push(toWorld(p, c.x, c.y, co, si));
  return out;
}

export function moverPos(m, t) {
  // mjuk rörelse i ändarna
  const k = m.smooth === false ? t : t * t * (3 - 2 * t);
  return [m.x + (m.dx || 0) * k, m.y + (m.dy || 0) * k];
}

// Hur hårt det blåser i en punkt: 1 i strålen, avtar mjukt mot toppen
function fanAt(world, x, y) {
  for (const f of world.fans) {
    if (x > f.x && x < f.x + f.w && y > f.y && y < F_Y) return y - f.y < 110 ? (y - f.y) / 110 : 1;
  }
  return 0;
}

export const hookLen = (s, h) => (h.pu < 0 ? h.len : h.len + h.side * s.pu[h.pu].o);
// Lampan sitter på en av figurerna och pekar dit figuren är vriden
function lampHits(L, c, x, y) {
  const dx = x - c.x, dy = y - c.y, d2 = dx * dx + dy * dy;
  if (d2 > L.len * L.len) return false;
  const a = wrap(c.a + L.a0);
  return dx * dcos(a) + dy * dsin(a) >= L.cos * Math.sqrt(d2);
}
// [styrka, räckvidd]: s och r när någon trampar på knappen (eller om det inte finns någon), annars s0 och r0
export function magnetState(s, m) {
  let on = !m.sw;
  for (const k of m.sw || []) if (s.sw[k]) on = true;
  return on ? [m.s, m.r] : [m.s0 || 0, m.r0 || m.r];
}

function envGap(pa, pb) {
  // Lodrätt avstånd när a är ovanför b: minsta (b:s ovansida - a:s undersida).
  let gap = 1e9;
  const scan = (vs, other, sign) => {
    for (let k = 0; k < vs.length; k += 2) {
      const x = vs[k], y = vs[k + 1];
      let m = sign > 0 ? 1e9 : -1e9, hit = false;
      for (let i = 0, j = other.length - 2; i < other.length; j = i, i += 2) {
        const x0 = other[j], x1 = other[i];
        if (x0 > x === x1 > x) continue;
        const yy = other[j + 1] + ((other[i + 1] - other[j + 1]) * (x - x0)) / (x1 - x0);
        hit = true;
        if (sign > 0 ? yy < m : yy > m) m = yy;
      }
      if (hit) {
        const g = sign > 0 ? m - y : y - m;
        if (g < gap) gap = g;
      }
    }
  };
  scan(pa, pb, 1);
  scan(pb, pa, -1);
  return gap;
}

// Utbredning längs en normal och tvärs den: [n0, n1, t0, t1] mätt från (x, y)
function extent(p, x, y, nx, ny) {
  let n0 = 1e9, n1 = -1e9, t0 = 1e9, t1 = -1e9;
  for (let k = 0; k < p.length; k += 2) {
    const dx = p[k] - x, dy = p[k + 1] - y, n = dx * nx + dy * ny, t = dy * nx - dx * ny;
    if (n < n0) n0 = n;
    if (n > n1) n1 = n;
    if (t < t0) t0 = t;
    if (t > t1) t1 = t;
  }
  return [n0, n1, t0, t1];
}

function respawn(world, s, i, ev) {
  const c = s.ch[i], d = world.def.spawn[i];
  ev.push({ t: 'poof', i, x: c.x, y: c.y });
  c.x = d[0]; c.y = d[1]; c.a = 0; c.vx = 0; c.vy = 0; c.w = 0; c.sh = BASE[i]; c.ps = null; c.pin = 0; c.gr = 0;
  c.hg = 0; c.hc = 0; c.tp = 0; c.fg = 0;
  if (s.ride) s.ride = 0;
  ev.push({ t: 'spawn', i, x: c.x, y: c.y });
}

function staticHits(pieces, solids, movP) {
  const out = [];
  for (const p of pieces) {
    for (const q of solids) if (near(p, q, 0)) polyPoly(q, p, false, out);
    for (const q of movP) if (near(p, q, 0)) polyPoly(q, p, false, out);
  }
  return out;
}
function jammed(hits) {
  for (let i = 0; i < hits.length; i++) {
    if (hits[i].sep > -1.5) continue;
    for (let j = i + 1; j < hits.length; j++) {
      if (hits[j].sep > -1.5) continue;
      if (hits[i].nx * hits[j].nx + hits[i].ny * hits[j].ny < -0.2 && hits[i].sep + hits[j].sep < -6) return true;
    }
  }
  return false;
}

// ---------- Ett steg ----------
export function step(world, s, inp) {
  const ev = [];
  const { solids, movers } = world;
  const ch = s.ch;

  // --- Knappar, bälten och rörliga delar ---
  for (let b = 0; b < s.bv.length; b++) {
    let drive = 0;
    for (let i = 0; i < 2; i++) {
      const c = ch[i];
      if (c.belt === b && c.gr > 0 && !c.pin) {
        const dir = (inp[i] & IN.R ? 1 : 0) - (inp[i] & IN.L ? 1 : 0);
        if (dir && dir === world.belts[b].dir) drive = -dir * SPEED;
      }
    }
    s.bv[b] += (drive - s.bv[b]) * (drive ? 0.22 : 0.1);
    if (Math.abs(s.bv[b]) < 1) s.bv[b] = 0;
  }
  const chP = [charPieces(0, ch[0]), charPieces(1, ch[1])];
  // Tyg som bara bär när lampan lyser på det
  for (let k = 0; k < world.lits.length; k++) {
    const q = world.lits[k], L = world.lamp, c = ch[L.who];
    let hit = false;
    for (const f of [0.5, 0.25, 0.75]) if (lampHits(L, c, q.x + q.w * f, q.y + q.h / 2)) hit = true;
    if (hit && !s.lt[k]) ev.push({ t: 'lit', i: k, x: q.x + q.w / 2, y: q.y });
    s.lt[k] = hit ? LIT : Math.max(0, s.lt[k] - 1);
  }
  const live = (k) => world.litOf[k] < 0 || s.lt[world.litOf[k]] > 0;
  const solS = world.lits.length ? solids.filter((_, k) => world.litOf[k] < 0) : solids;
  for (let k = 0; k < world.switches.length; k++) {
    const sw = world.switches[k];
    if (sw.latch && s.sw[k]) continue;
    let on = 0;
    for (let i = 0; i < 2 && !on; i++) for (const p of chP[i]) if (overlaps(p, sw.zone)) { on = 1; break; }
    for (let j = 0; j < s.ob.length && !on; j++) {
      const o = s.ob[j], r = world.objs[j].r;
      if (o.x + r > sw.zone.x0 && o.x - r < sw.zone.x1 && o.y + r > sw.zone.y0 && o.y - r < sw.zone.y1) on = 1;
    }
    if (on !== (s.sw[k] ? 1 : 0)) ev.push({ t: on ? 'swon' : 'swoff', i: k, x: sw.x, y: sw.y });
    s.sw[k] = on;
  }
  const mBody = [], movP = [];
  for (let k = 0; k < movers.length; k++) {
    const m = movers[k], st = s.mv[k];
    let act = false, rate = m.speed;
    for (const q of m.sw || []) if (s.sw[q]) act = true;
    if (!act && m.belt !== undefined && s.bv[m.belt] !== 0) {
      const v = Math.abs(s.bv[m.belt]) / SPEED;
      if (v > 0.25) { act = true; rate = m.speed * v; }
    }
    let t = st.t;
    if (m.cycle) {
      if (act) {
        if (st.z > 0) st.z--;
        else {
          t += st.d * rate;
          if (t >= 1) { t = 1; st.d = -1; st.z = m.wait || 60; }
          if (t <= 0) { t = 0; st.d = 1; st.z = m.wait || 60; }
        }
      }
    } else t = act ? Math.min(1, t + rate) : Math.max(0, t - (m.back === undefined ? m.speed : m.back));
    const [x0, y0] = moverPos(m, st.t);
    let [x1, y1] = moverPos(m, t);
    if (y1 > y0 && !m.ghost) {
      // krossa ingen: stanna om en figur är i vägen under
      const w = toWorld(m.piece, x1, y1, 1, 0);
      let hit = false;
      for (let i = 0; i < 2 && !hit; i++) for (const p of chP[i]) if (overlaps(p, w) && (p.y0 + p.y1) / 2 > w.y1 - 6) { hit = true; break; }
      if (hit) { t = st.t; x1 = x0; y1 = y0; }
    }
    if (t !== st.t && (st.t === 0 || st.t === 1)) ev.push({ t: 'mover', i: k, x: x1 + m.w / 2, y: y1 + m.h / 2 });
    st.t = t;
    movP.push(toWorld(m.piece, x1, y1, 1, 0));
    mBody.push({ x: x1, y: y1, vx: (x1 - x0) / DT, vy: (y1 - y0) / DT, w: 0, im: 0, ii: 0, px: 0, py: 0, pw: 0 });
  }

  const movS = movers.some((m) => m.ghost) ? movP.filter((_, k) => !movers[k].ghost) : movP;

  // --- Garnrullar: rullen snurrar bara när båda håller i. Den tyngsta drar upp den lättaste ---
  for (let k = 0; k < s.pu.length; k++) {
    const q = s.pu[k], d = world.pulleys[k], w = [0, 0];
    let lock = false;
    for (let i = 0; i < 2; i++) {
      const c = ch[i], h = c.hg ? world.hooks[c.hg - 1] : null;
      if (!h || h.pu !== k) continue;
      w[h.side > 0 ? 0 : 1] = c.sh.area / BASE[i].area;
      if (c.pin) lock = true;
    }
    if (lock) q.v = 0;
    else if (w[0] && w[1]) {
      const df = w[0] - w[1];
      q.v = (q.v + (Math.abs(df) < 0.06 ? 0 : (df / (w[0] + w[1])) * 1500) * DT) * 0.985;
    } else q.v = (q.v - q.o * 7 * DT) * 0.9;
    q.v = Math.max(-330, Math.min(330, q.v));
    q.o += q.v * DT;
    if (q.o > d.max) { q.o = d.max; q.v = 0; }
    if (q.o < -d.max) { q.o = -d.max; q.v = 0; }
  }

  // --- Figurernas styrning ---
  for (let i = 0; i < 2; i++) {
    const c = ch[i], o = ch[1 - i], b = inp[i], hit = b & ~c.pi;
    if (c.cd > 0) c.cd--;
    // Klipp
    if (hit & IN.CUT && c.cd === 0) {
      c.cd = 10;
      // saxen tar någon millimeter extra i ändarna så att inga trådar blir kvar
      const grow = 1 + 2.5 / c.sh.rad;
      const wp = worldPts(c.sh.p.map((v) => v * grow), c.x, c.y, c.a);
      const co = dcos(o.a), si = dsin(o.a), loc = new Array(wp.length);
      for (let k = 0; k < wp.length; k += 2) {
        const dx = wp[k] - o.x, dy = wp[k + 1] - o.y;
        loc[k] = co * dx + si * dy;
        loc[k + 1] = -si * dx + co * dy;
      }
      const reach = c.sh.rad + o.sh.rad;
      const far = (c.x - o.x) * (c.x - o.x) + (c.y - o.y) * (c.y - o.y) > reach * reach;
      const r = far || s.win ? null : cutPoly(o.sh.p, loc);
      if (!r) ev.push({ t: 'miss', i, x: c.x, y: c.y });
      else {
        const old = o.sh;
        s.nc++;
        const scr = r.scraps.slice();
        ev.push({ t: 'cut', i, x: o.x, y: o.y, a: o.a, old, by: wp, scraps: scr });
        if (!r.main || r.area < 1100) respawn(world, s, 1 - i, ev);
        else { o.ps = old; o.sh = makeShape(r.main); }
        chP[1 - i] = charPieces(1 - i, o);
      }
    }
    // Plåstret: håll inne för att bli hel, kort tryck ångrar senaste klippet
    let want = null, evt = '';
    if (b & IN.MEND) {
      c.mt++;
      if (c.mt === MEND_HOLD && c.sh !== BASE[i]) { want = BASE[i]; evt = 'mend'; }
    } else {
      if (c.mt > 0 && c.mt < MEND_HOLD && c.ps) { want = c.ps; evt = 'undo'; }
      c.mt = 0;
    }
    if (want) {
      const sv = [c.sh, c.x, c.y];
      c.sh = want;
      let ok = false;
      for (let k = 0; k < 40; k++) {
        const hits = staticHits(charPieces(i, c), solS, movS);
        let w = null;
        for (const h of hits) if (h.sep < -1 && (!w || h.sep < w.sep)) w = h;
        if (!w) { ok = true; break; }
        c.x += w.nx * -w.sep * 0.9; c.y += w.ny * -w.sep * 0.9;
      }
      const mx = c.x - sv[1], my = c.y - sv[2];
      if (ok && mx * mx + my * my < 130 * 130) { c.ps = null; ev.push({ t: evt, i, x: c.x, y: c.y }); }
      else { c.sh = sv[0]; c.x = sv[1]; c.y = sv[2]; ev.push({ t: 'tight', i, x: c.x, y: c.y }); }
      chP[i] = charPieces(i, c);
    }

    // Rotation med mjukstart, och en liten hjälp till jämna 15 grader
    const rd = (b & IN.ROTR ? 1 : 0) - (b & IN.ROTL ? 1 : 0);
    let w = 0;
    if (rd) {
      c.rt = c.rt * rd > 0 ? c.rt + rd : rd;
      const k = Math.min(1, Math.abs(c.rt) / 24);
      w = rd * (0.9 + 2.3 * k * k);
    } else {
      c.rt = 0;
      const st = PI / 12, near15 = Math.round(c.a / st) * st, d = near15 - c.a;
      if (Math.abs(d) < 0.075) w = Math.abs(d) < 0.0004 ? 0 : d * 9;
    }
    if (w) {
      const a0 = c.a;
      c.a = wrap(a0 + w * DT);
      const hits = staticHits(charPieces(i, c), solS, movS);
      if (jammed(hits)) w = 0;
      c.a = a0;
      chP[i] = charPieces(i, c);
    }
    c.w = w;

    // Nåla fast
    if (b & IN.PIN) {
      if (!c.pin && c.pa) { c.pin = 1; c.pa = 0; c.vx = 0; c.vy = 0; ev.push({ t: 'pin', i, x: c.x, y: c.y }); }
    } else if (c.pin) { c.pin = 0; ev.push({ t: 'unpin', i, x: c.x, y: c.y }); }
    if (c.gr > 0 && !(b & IN.PIN)) c.pa = 1;

    // Gå och hoppa
    const dir = (b & IN.R ? 1 : 0) - (b & IN.L ? 1 : 0);
    if (dir) c.dir = dir;
    if (hit & IN.JUMP) c.jb = 7;
    else if (c.jb > 0) c.jb--;
    if (c.hc > 0) c.hc--;
    if (c.pin) { c.vx = 0; c.vy = 0; } else if (c.hg) {
      // Hänger i garnet: gunga med styrspaken, hoppa för att släppa
      c.vx = (c.vx + dir * SWING * DT) * 0.998; c.vy += GRAV * DT;
      if (c.hl > 70) c.hl -= 1.5; // dra ihop greppet mjukt
      const h = world.hooks[c.hg - 1], R = hookLen(s, h) + c.hl;
      const nx = c.x + c.vx * DT - h.x, ny = c.y + c.vy * DT - h.y, d = Math.sqrt(nx * nx + ny * ny);
      if (d > R) { c.vx = (h.x + (nx * R) / d - c.x) / DT; c.vy = (h.y + (ny * R) / d - c.y) / DT; }
      if (c.jb > 0) {
        c.hg = 0; c.hc = 26; c.jb = 0; c.fg = 1; c.vx *= 1.1;
        c.vy = Math.max(-1050, Math.min(c.vy, 60) - LETGO);
        ev.push({ t: 'jump', i, x: c.x, y: c.y });
      }
    } else {
      const base = c.gr > 0 ? c.gv : 0;
      const want = base + dir * SPEED, 
        fast = c.fg && c.gr <= 0 && (c.vx > SPEED || c.vx < -SPEED) && dir * c.vx >= 0, // ivägslungad: behåll farten
        acc = (c.gr > 0 ? 3400 : fast ? 260 : 2300) * DT;
      c.vx = c.vx < want ? Math.min(want, c.vx + acc) : Math.max(want, c.vx - acc);
      let g = GRAV;
      const wind = fanAt(world, c.x, c.y);
      if (wind > 0) {
        const up = GRAV * FAN_LIFT * (c.sh.area / BASE[i].area) * wind;
        if (up > GRAV && c.vy < -FAN_UP) g = 900; else g = GRAV - up;
        if (c.vy > 0 && up > GRAV) c.vy *= 0.94;
        if (wind < 1) c.vy *= 0.95;
      } else if (c.vy < -60 && !(b & IN.JUMP)) g = GRAV * 1.9;
      c.vy = Math.min(VMAX, c.vy + g * DT);
      if (c.jb > 0 && c.gr > 0) {
        c.vy = -JUMP + Math.min(0, s.ride === i + 1 ? ch[1 - i].vy * 0.35 : 0);
        c.jb = 0; c.gr = 0;
        if (s.ride === i + 1) s.ride = 0;
        ev.push({ t: 'jump', i, x: c.x, y: c.y });
      }
    }
    c.pi = b;
  }

  // --- Kroppar till lösaren ---
  const cb = ch.map((c) => ({ x: c.x, y: c.y, vx: c.vx, vy: c.vy, w: c.w, im: c.pin ? 0 : 1, ii: 0, px: 0, py: 0, pw: 0 }));
  const obd = s.ob.map((o, j) => {
    const r = world.objs[j].r;
    const wind = fanAt(world, o.x, o.y);
    o.vy = Math.min(VMAX, o.vy + (wind > 0 && o.vy < -FAN_UP ? 900 : GRAV * (1 - 1.75 * wind)) * DT);
    if (wind > 0) { o.vy *= wind < 1 || o.vy > 0 ? 0.94 : 1; o.vx *= 0.94;
      for (const f of world.fans) if (o.x > f.x && o.x < f.x + f.w) o.vx += (f.x + f.w / 2 - o.x) * 6 * DT; // strålen håller pärlan i mitten
    }
    if (world.objs[j].metal) for (const m of world.magnets) {
      const [str, reach] = magnetState(s, m);
      if (!str) continue;
      const mb = m.mv === undefined ? null : mBody[m.mv];
      const dx = m.x + (mb ? mb.x : 0) - o.x, dy = m.y + (mb ? mb.y : 0) - o.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d >= reach || d < 1) continue;
      const f = str * (1 - (d / reach) * (d / reach)) * DT;
      o.vx += (dx / d) * f; o.vy += (dy / d) * f;
      if (str > 0) { o.vx += ((mb ? mb.vx : 0) - o.vx) * 0.07; o.vy += ((mb ? mb.vy : 0) - o.vy) * 0.05; }
    }
    o.vx *= 0.9985; o.w *= 0.99;
    return { x: o.x, y: o.y, vx: o.vx, vy: o.vy, w: o.w, im: 40, ii: 40 / (0.5 * r * r), px: 0, py: 0, pw: 0 };
  });
  const bdB = s.bd.map((q, k) => {
    const b = world.boards[k];
    q.w = (q.w + ((b.a0 || 0) - q.a) * 1.2 * DT) * 0.985;
    return { x: b.x, y: b.y, vx: 0, vy: 0, w: q.w, im: 0, ii: 1 / (b.half * b.half * 0.22), px: 0, py: 0, pw: 0 };
  });
  const bdP = s.bd.map((q, k) => toWorld(world.boards[k].piece, world.boards[k].x, world.boards[k].y, dcos(q.a), dsin(q.a)));
  const ground = { x: 0, y: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, px: 0, py: 0, pw: 0 };
  const cs = [];
  const add = (list, a, b, mu, e, beta, noW, tag, idx, lever) => {
    for (const c of list) { c.lever = lever ? 1 : 0; c.a = a; c.b = b; c.mu = mu; c.e = e; c.beta = beta; c.noW = noW; c.tag = tag; c.idx = idx; cs.push(c); }
  };
  const tmp = [];
  for (let i = 0; i < 2; i++) {
    if (ch[i].pin) continue;
    for (const p of chP[i]) {
      for (let k = 0; k < solids.length; k++) { if (!live(k)) continue; tmp.length = 0; polyPoly(solids[k], p, true, tmp);
        if (world.litOf[k] >= 0) for (let q = tmp.length - 1; q >= 0; q--) if (tmp[q].ny > -0.9 || tmp[q].sep < -9) tmp.splice(q, 1); // bara ovansidan bär
        add(tmp, ground, cb[i], 0, 0, 0.8, true, 'g' + i, k); }
      for (let k = 0; k < movP.length; k++) { if (movers[k].ghost) continue; tmp.length = 0; polyPoly(movP[k], p, true, tmp); add(tmp, mBody[k], cb[i], 0, 0, 0.8, true, 'm' + i, k); }
      for (let k = 0; k < bdP.length; k++) { tmp.length = 0; polyPoly(bdP[k], p, false, tmp);
        // vikten räknas från figurens mitt, så att "längst ut väger mest" stämmer
        for (const t of tmp) if (t.ny < -0.45) { const b = world.boards[k], h = b.half - 2; t.px = Math.max(b.x - h, Math.min(b.x + h, ch[i].x)); }
        add(tmp, bdB[k], cb[i], 0, 0, 0.5, false, 'b' + i, k, true); }
    }
  }
  for (let j = 0; j < obd.length; j++) {
    const o = obd[j], r = world.objs[j].r;
    for (let k = 0; k < solids.length; k++) { if (!live(k)) continue; tmp.length = 0; polyCircle(solids[k], o.x, o.y, r, tmp); add(tmp, ground, o, 0.5, 0.28, 0.4, false, 'o', k); }
    for (let k = 0; k < movP.length; k++) { if (movers[k].ghost) continue; tmp.length = 0; polyCircle(movP[k], o.x, o.y, r, tmp); add(tmp, mBody[k], o, 0.5, 0.1, 0.4, false, 'o', k); }
    for (let k = 0; k < bdP.length; k++) { tmp.length = 0; polyCircle(bdP[k], o.x, o.y, r, tmp); add(tmp, bdB[k], o, 0.4, 0.1, 0.4, false, 'o', k); }
    for (let i = 0; i < 2; i++) for (const p of chP[i]) { tmp.length = 0; polyCircle(p, o.x, o.y, r, tmp); add(tmp, cb[i], o, 0.35, 0.05, 0.4, false, 'c' + i, j); }
    for (let k = j + 1; k < obd.length; k++) { tmp.length = 0; circleCircle(o.x, o.y, r, obd[k].x, obd[k].y, world.objs[k].r, tmp); add(tmp, o, obd[k], 0.3, 0.2, 0.4, false, 'oo', k); }
  }
  // gungbrädans ändar tar i golvet
  for (let k = 0; k < bdB.length; k++) {
    const b = world.boards[k], a = s.bd[k].a;
    for (const e of [1, -1]) cs.push({ nx: 0, ny: -1, px: b.x + e * b.half, py: F_Y, sep: (b.max - e * a) * b.half, a: ground, b: bdB[k], mu: 0, e: 0, beta: 0.4, noW: false, tag: 'e', idx: k, lever: 0 });
  }
  solve(cs, DT);
  for (let k = 0; k < bdB.length; k++) { s.bd[k].w = bdB[k].w; s.bd[k].a += (bdB[k].w + bdB[k].pw) * DT; }

  // --- Flytta ---
  const vyIn = [ch[0].vy, ch[1].vy], vxIn = [ch[0].vx, ch[1].vx], obIn = s.ob.map((o) => [o.vx, o.vy]);
  for (let i = 0; i < 2; i++) {
    const c = ch[i], b = cb[i];
    if (!c.pin) {
      c.vx = b.vx; c.vy = b.vy;
      // stå stilla på en lutande gungbräda i stället för att sakta glida av
      const lean = !(inp[i] & (IN.L | IN.R)) && Math.abs(c.vx) < 40 && cs.some((k) => k.b === b && k.lever && k.jn > 0 && k.ny < -0.45);
      if (lean) c.vx = 0;
      c.x += (c.vx + (lean ? 0 : b.px)) * DT; c.y += (b.vy + b.py) * DT;
    }
    c.a = wrap(c.a + c.w * DT);
    let gr = false, gv = 0, belt = -1;
    for (const k of cs) {
      if (k.sep > 2 || k.jn <= 0) continue;
      if (k.b === b && k.ny < -0.45) {
        if (k.tag === 'g' + i) {
          gr = true;
          const bi = world.def.solids[k.idx] ? world.def.solids[k.idx].belt : undefined;
          if (bi !== undefined) { belt = bi; gv = s.bv[bi]; }
        } else if (k.tag === 'b' + i) { gr = true; } else if (k.tag === 'm' + i) { gr = true; gv = mBody[k.idx].vx; }
      } else if (k.a === b && k.ny > 0.6) gr = true; // står på en pärla
    }
    if (gr) {
      if (c.gr <= 0 && vyIn[i] > 260) ev.push({ t: 'land', i, x: c.x, y: c.y, v: vyIn[i] });
      c.gr = 6; c.gv = gv; c.belt = belt; c.fg = 0;
      if (c.hg && !c.pin) { c.hg = 0; c.hc = 20; }
    } else if (c.gr > 0) c.gr--;
    c.on = gr ? 1 : 0;
  }
  const floorHit = obd.map((b) => cs.some((k) => k.b === b && k.a === ground && k.sep < 1 && world.def.solids[k.idx] && world.def.solids[k.idx].y >= F_Y));
  for (let j = 0; j < obd.length; j++) {
    const o = s.ob[j], b = obd[j];
    o.vx = b.vx; o.vy = b.vy; o.w = b.w;
    const sp2 = o.vx * o.vx + o.vy * o.vy;
    if (sp2 > VMAX * VMAX) { const k = VMAX / Math.sqrt(sp2); o.vx *= k; o.vy *= k; }
    o.x += (o.vx + b.px) * DT; o.y += (o.vy + b.py) * DT;
    o.a = wrap(o.a + (o.w + b.pw) * DT);
  }

  // --- Stå på kompisen ---
  const wp = [worldPts(ch[0].sh.p, ch[0].x, ch[0].y, ch[0].a), worldPts(ch[1].sh.p, ch[1].x, ch[1].y, ch[1].a)];

  // --- Knapphål: in genom det ena, ut genom det andra med farten kvar ---
  if (world.holes.length) {
    for (let i = 0; i < 2; i++) {
      const c = ch[i];
      if (c.tp > 0) { c.tp--; continue; }
      if (c.pin || c.hg) continue;
      for (const h of world.holes) {
        const vn = -(vxIn[i] * h.nx + vyIn[i] * h.ny);
        if (vn < 20) continue;
        const [n0, , t0, t1] = extent(wp[i], h.x, h.y, h.nx, h.ny);
        if (n0 > 6 || n0 < -40 || Math.abs(t0 + t1) > 80) continue;
        if (t1 - t0 > h.w) { c.tp = 45; if (!h.ny) ev.push({ t: 'tight', i, x: h.x, y: h.y }); break; }
        const q = world.holes[h.to], e = extent(wp[i], c.x, c.y, q.nx, q.ny), mid = (e[2] + e[3]) / 2;
        const out = Math.max(vn, PORT_OUT[q.ny < 0 ? 1 : q.ny > 0 ? 2 : 0]);
        ev.push({ t: 'port', i, x: c.x, y: c.y, tx: q.x, ty: q.y });
        c.x = q.x + q.nx * (4 - e[0]) + q.ny * mid; c.y = q.y + q.ny * (4 - e[0]) - q.nx * mid;
        c.vx = q.nx * out; c.vy = q.ny * out;
        c.tp = 24; c.gr = 0; c.on = 0; c.fg = 1;
        if (s.ride) s.ride = 0;
        s.g0 = s.g1 = 1e9;
        wp[i] = worldPts(c.sh.p, c.x, c.y, c.a);
        break;
      }
    }
    for (let j = 0; j < s.ob.length; j++) {
      const o = s.ob[j], r = world.objs[j].r;
      if (o.tp > 0) { o.tp--; continue; }
      for (const h of world.holes) {
        const vn = -(obIn[j][0] * h.nx + obIn[j][1] * h.ny), dx = o.x - h.x, dy = o.y - h.y;
        const n = dx * h.nx + dy * h.ny, t = dy * h.nx - dx * h.ny;
        if (vn < 20 || n > r + 6 || n < -r || Math.abs(t) > 40 || 2 * r > h.w) continue;
        const q = world.holes[h.to], out = Math.max(vn, PORT_OUT[q.ny < 0 ? 1 : q.ny > 0 ? 2 : 0]);
        ev.push({ t: 'port', i: 2 + j, x: o.x, y: o.y, tx: q.x, ty: q.y });
        o.x = q.x + q.nx * (r + 4); o.y = q.y + q.ny * (r + 4); o.vx = q.nx * out; o.vy = q.ny * out; o.tp = 24;
        break;
      }
    }
  }
  // --- Ta tag i garnet: hoppa mot öglan ---
  for (let i = 0; i < 2 && world.hooks.length; i++) {
    const c = ch[i];
    if (c.hg || c.hc > 0 || c.pin || c.on || c.gr > 3) continue;
    for (let k = 0; k < world.hooks.length; k++) {
      if (ch[1 - i].hg === k + 1) continue;
      const h = world.hooks[k], L = hookLen(s, h), ey = h.y + L;
      if (!pointInPoly(wp[i], h.x, ey) && distToPoly2(wp[i], h.x, ey) > 24 * 24) continue;
      const dx = c.x - h.x, dy = c.y - h.y, d = Math.sqrt(dx * dx + dy * dy);
      c.hg = k + 1; c.hl = Math.max(-25, d - L); c.jb = 0; c.pa = 1; c.fg = 0;
      if (s.ride === i + 1) s.ride = 0;
      ev.push({ t: 'grab', i, x: h.x, y: ey });
      break;
    }
  }
  const g0 = envGap(wp[0], wp[1]), g1 = envGap(wp[1], wp[0]);
  if (!s.ride) {
    const pg = [s.g0, s.g1], g = [g0, g1];
    for (let i = 0; i < 2; i++) {
      const c = ch[i], o = ch[1 - i];
      if (!c.on && !c.pin && !c.hg && c.vy - o.vy > 30 && c.vy > -200 && pg[i] >= -6 && g[i] <= 0 && g[i] > -30) {
        s.ride = i + 1;
        ev.push({ t: 'land', i, x: c.x, y: c.y, v: 300 });
        break;
      }
    }
  }
  if (s.ride) {
    const i = s.ride - 1, c = ch[i], o = ch[1 - i], g = i ? g1 : g0;
    if (c.pin || g > 9 || g < -34 || (c.on && g > 0.5)) s.ride = 0;
    else {
      c.y += g;
      for (let k = 1; k < wp[i].length; k += 2) wp[i][k] += g;
      if (c.vy > o.vy) c.vy = o.vy;
      if (c.vy < o.vy) c.vy = o.vy;
      c.gr = 6; c.gv = o.vx; c.belt = -1;
    }
  }
  s.g0 = envGap(wp[0], wp[1]); s.g1 = envGap(wp[1], wp[0]);

  // --- Nålar och fall ur världen ---
  const hz = world.hazards.map((h) => (h.mv === undefined ? h.zone : toWorld(h.piece, mBody[h.mv].x + h.x, mBody[h.mv].y + h.y, 1, 0)));
  for (let i = 0; i < 2; i++) {
    let dead = ch[i].y > H + 300;
    if (!dead && world.hazards.length) {
      const ps = charPieces(i, ch[i]);
      for (const z of hz) for (const p of ps) if (overlaps(p, z)) { dead = true; break; }
    }
    if (dead) respawn(world, s, i, ev);
  }
  for (let j = 0; j < s.ob.length; j++) {
    const o = s.ob[j], d = world.objs[j];
    // En pärla som ligger stilla där ingen kommer åt den flyger hem igen
    const still = o.vx * o.vx + o.vy * o.vy < 900 && !o.inn;
    const edge = o.x < d.r + 45 || o.x > W - d.r - 45;
    o.rs = still && (edge || (world.def.pearlHome && floorHit[j])) ? o.rs + 1 : 0;
    let dead = o.rs > 210 || o.y > H + 200 || o.x < -50 || o.x > W + 50;
    for (const z of hz) {
      const dx = o.x < z.x0 ? z.x0 - o.x : o.x > z.x1 ? o.x - z.x1 : 0, dy = o.y < z.y0 ? z.y0 - o.y : o.y > z.y1 ? o.y - z.y1 : 0;
      if (dx * dx + dy * dy < d.r * d.r) dead = true;
    }
    if (dead) {
      ev.push({ t: 'poof', i: 2, x: o.x, y: o.y });
      o.x = d.x; o.y = d.y; o.vx = 0; o.vy = 0; o.w = 0; o.rs = 0; o.tp = 0;
    }
  }

  // --- Mål ---
  if (!s.win) {
    if (!s.sk && world.def.secret) {
      const [x, y] = world.def.secret;
      for (let i = 0; i < 2 && !s.sk; i++) if (pointInPoly(wp[i], x, y) || distToPoly2(wp[i], x, y) < 14 * 14) { s.sk = i + 1; ev.push({ t: 'secret', i, x, y }); }
    }
    let done = true;
    for (let k = 0; k < world.sequins.length; k++) {
      const q = world.sequins[k];
      if (!s.sq[k]) {
        for (let i = 0; i < 2; i++) {
          if (q.who !== undefined && q.who !== i) continue;
          const dx = ch[i].x - q.x, dy = ch[i].y - q.y, rr = ch[i].sh.rad + 22;
          if (dx * dx + dy * dy > rr * rr) continue;
          if (pointInPoly(wp[i], q.x, q.y) || distToPoly2(wp[i], q.x, q.y) < 15 * 15) {
            s.sq[k] = i + 1;
            ev.push({ t: 'sequin', i, k, x: q.x, y: q.y });
            break;
          }
        }
      }
      if (!s.sq[k]) done = false;
    }
    let inCup = true;
    if (world.cups.length) {
      for (let j = 0; j < s.ob.length; j++) {
        const o = s.ob[j];
        let inn = 0;
        for (const c of world.cups) if (o.x > c.x && o.x < c.x + c.w && o.y > c.y && o.y < c.y + c.h) inn = 1;
        if (inn && !o.inn) ev.push({ t: 'cup', i: j, x: o.x, y: o.y });
        o.inn = inn;
        if (!inn) inCup = false;
      }
    }
    let fill = true;
    if (world.target) {
      const T = world.target;
      if (s.f % 5 === 0) {
        const use = [0, 1].map((i) => {
          const dx = ch[i].x - (T.box[0] + T.box[2]) / 2, dy = ch[i].y - (T.box[1] + T.box[3]) / 2;
          return Math.abs(dx) < ch[i].sh.rad + T.box[2] - T.box[0] && Math.abs(dy) < ch[i].sh.rad + T.box[3] - T.box[1];
        });
        const count = (g) => {
          let n = 0;
          for (let k = 0; k < g.length; k += 2) if ((use[0] && pointInPoly(wp[0], g[k], g[k + 1])) || (use[1] && pointInPoly(wp[1], g[k], g[k + 1]))) n++;
          return n;
        };
        const tot = T.inner.length / 2;
        s.fill = count(T.inner) / tot;
        s.spill = s.fill > 0 ? count(T.outer) / tot : 0;
      }
      fill = s.fill >= T.cov && s.spill <= T.spill;
    }
    if (done && inCup && fill) {
      s.hold++;
      const need = world.target || world.cups.length ? WIN_HOLD : 12;
      if (s.hold >= need) { s.win = 1; ev.push({ t: 'win', i: 0, x: W / 2, y: H / 2 }); }
    } else s.hold = 0;
  } else s.win++;
  s.f++;
  return ev;
}

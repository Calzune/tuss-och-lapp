// Rollback-session: båda mobilerna kör hela spelet själva och skickar bara knapptryckningar.
// Egen figur svarar direkt. Kompisens nästa knapp gissas (samma som sist) och om gissningen
// var fel spolas världen tillbaka och räknas om, allt inom samma bildruta.
import { step, cloneState, hashState, FPS } from './sim.js';

const RING = 96;
export const MAX_AHEAD = 28; // så långt före kompisen får vi vara innan vi väntar (ca 0,45 s)
const HASH_EVERY = 60;

export class Session {
  constructor({ world, state, me, solo = false, epoch = 0, onEvents }) {
    this.world = world; this.s = state; this.me = me; this.solo = solo; this.epoch = epoch & 255;
    this.onEvents = onEvents || (() => {});
    this.frame = 0;
    this.inp = [[], []];
    this.used = [];
    this.remoteEnd = 0; // antal kända rutor från kompisen
    this.ackEnd = 0; // antal av våra rutor som kompisen har
    this.dirty = Infinity;
    this.ring = new Array(RING);
    this.ring[0] = { f: 0, s: cloneState(state) };
    this.prev = cloneState(state);
    this.seen = new Map();
    this.hashes = new Map(); this.theirHashes = new Map(); this.hashDone = 0;
    this.desync = false;
    this.stalled = 0; this.rollbacks = 0; this.maxRoll = 0;
    this.remoteFrame = 0; this.remoteAt = 0; this.lag = 0; this.adv = 0;
    this.fix = [[0, 0], [0, 0]]; this.fixO = state.ob.map(() => [0, 0]);
  }

  emit(f, ev) {
    if (!ev.length) return;
    const fresh = [];
    for (const e of ev) {
      const k = f + e.t + e.i + (e.k === undefined ? '' : ':' + e.k);
      if (this.seen.has(k)) continue;
      this.seen.set(k, f);
      // samma händelse några rutor fel efter omräkning ska inte spelas två gånger
      let dup = false;
      for (let d = 1; d <= 8 && !dup; d++) if (this.seen.has(f - d + e.t + e.i + (e.k === undefined ? '' : ':' + e.k)) && ['sequin', 'cup', 'win', 'swon', 'swoff', 'mover', 'land', 'grab', 'port', 'secret', 'lit'].includes(e.t)) dup = true;
      if (!dup) fresh.push(e);
    }
    if (this.seen.size > 600) for (const [k, v] of this.seen) if (v < f - 200) this.seen.delete(k);
    if (fresh.length) this.onEvents(fresh);
  }

  remoteAtFrame(f) {
    const r = this.inp[1 - this.me];
    if (f < this.remoteEnd) return r[f];
    // Gissning: kompisen fortsätter med samma knappar
    return this.remoteEnd ? r[this.remoteEnd - 1] : 0;
  }

  simFrame(f) {
    const a = [0, 0];
    a[this.me] = this.inp[this.me][f];
    if (this.solo) a[1 - this.me] = this.inp[1 - this.me][f];
    else { a[1 - this.me] = this.remoteAtFrame(f); this.used[f] = a[1 - this.me]; }
    const ev = step(this.world, this.s, a);
    this.emit(f, ev);
    const n = f + 1;
    this.ring[n % RING] = { f: n, s: cloneState(this.s) };
  }

  // Kör nästa ruta. Ger false om vi måste vänta på kompisen.
  advance(local, other = 0) {
    if (!this.solo && this.frame - this.remoteEnd >= MAX_AHEAD) { this.stalled++; return false; }
    this.stalled = 0;
    this.repair();
    this.inp[this.me][this.frame] = local;
    if (this.solo) this.inp[1 - this.me][this.frame] = other;
    this.prev = this.ring[this.frame % RING].s;
    this.simFrame(this.frame);
    this.frame++;
    this.checkHashes();
    return true;
  }

  repair() {
    if (this.dirty >= this.frame) { this.dirty = Infinity; return; }
    const from = this.dirty;
    const snap = this.ring[from % RING];
    this.dirty = Infinity;
    if (!snap || snap.f !== from) { this.desync = true; return; }
    const old = this.s;
    this.s = cloneState(snap.s);
    for (let f = from; f < this.frame; f++) this.simFrame(f);
    this.rollbacks++;
    this.maxRoll = Math.max(this.maxRoll, this.frame - from);
    // Mjuka ut hoppet i bild
    for (let i = 0; i < 2; i++) this.soften(this.fix[i], old.ch[i], this.s.ch[i]);
    for (let j = 0; j < this.s.ob.length; j++) this.soften(this.fixO[j], old.ob[j], this.s.ob[j]);
  }
  soften(fix, a, b) {
    const dx = a.x - b.x, dy = a.y - b.y;
    if (dx * dx + dy * dy < 160 * 160) { fix[0] += dx; fix[1] += dy; } else { fix[0] = 0; fix[1] = 0; }
  }
  decay(dt) {
    const k = Math.exp(-dt * 14);
    for (const f of this.fix) { f[0] *= k; f[1] *= k; }
    for (const f of this.fixO) { f[0] *= k; f[1] *= k; }
  }

  // ---- nät ----
  onRemote(start, list, ack, now, transit) {
    const r = this.inp[1 - this.me];
    for (let k = 0; k < list.length; k++) {
      const f = start + k;
      if (f !== this.remoteEnd) continue; // redan känd, eller lucka som fylls av nästa paket
      r[f] = list[k];
      this.remoteEnd++;
      if (f < this.frame && this.used[f] !== list[k] && f < this.dirty) this.dirty = f;
    }
    if (ack > this.ackEnd) this.ackEnd = ack;
    const end = start + list.length;
    if (end >= this.remoteFrame) {
      this.remoteFrame = end; this.remoteAt = now; this.lag = transit;
      const est = end + transit * FPS;
      const adv = this.frame - est;
      this.adv += (adv - this.adv) * 0.06;
    }
  }
  // Lite långsammare om vi ligger före kompisen, lite snabbare om vi ligger efter.
  rate() {
    if (this.solo) return 1;
    const a = this.adv;
    if (a > 0.6) return 1 - Math.min(0.12, (a - 0.6) * 0.03);
    if (a < -0.6) return 1 + Math.min(0.12, (-a - 0.6) * 0.03);
    return 1;
  }
  outgoing() {
    const mine = this.inp[this.me];
    const start = Math.max(this.ackEnd, this.frame - 90, 0);
    return { start, list: mine.slice(start, this.frame), ack: this.remoteEnd };
  }

  checkHashes() {
    if (this.solo) return;
    const conf = Math.min(this.remoteEnd, this.frame);
    while (this.hashDone + HASH_EVERY <= conf && this.dirty === Infinity) {
      const f = this.hashDone + HASH_EVERY;
      const snap = this.ring[f % RING];
      this.hashDone = f;
      if (snap && snap.f === f) this.hashes.set(f, hashState(snap.s));
      this.hashes.delete(f - HASH_EVERY * 20);
      this.compare(f);
    }
  }
  theirHash(f, h) { this.theirHashes.set(f, h); this.compare(f); }
  compare(f) {
    if (this.hashes.has(f) && this.theirHashes.has(f)) {
      if (this.hashes.get(f) !== this.theirHashes.get(f)) this.desync = true;
      this.theirHashes.delete(f);
    }
  }
}

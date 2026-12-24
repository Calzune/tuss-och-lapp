// Pekstyrning (flytande styrspak + knappar), tangentbord och handkontroll.
import { IN } from './sim.js';

const KEYS = {
  ArrowLeft: IN.L, KeyA: IN.L, ArrowRight: IN.R, KeyD: IN.R, ArrowUp: IN.JUMP, KeyW: IN.JUMP, Space: IN.JUMP,
  ArrowDown: IN.PIN, KeyS: IN.PIN, KeyQ: IN.ROTL, KeyE: IN.ROTR, KeyF: IN.CUT, KeyX: IN.CUT, KeyR: IN.MEND,
};
const BTN = { jump: IN.JUMP, cut: IN.CUT, rotl: IN.ROTL, rotr: IN.ROTR, mend: IN.MEND };

export class Input {
  constructor(root, { rotated, onSwap, onTap }) {
    this.root = root; this.rotated = rotated; this.onSwap = onSwap; this.onTap = onTap;
    this.held = 0; this.latch = 0; this.kb = 0; this.on = false;
    this.ptr = new Map();
    this.stick = root.querySelector('#stick'); this.knob = root.querySelector('#knob');
    this.btns = [...root.querySelectorAll('[data-btn]')];
    const pad = root.querySelector('#pad');
    pad.addEventListener('pointerdown', (e) => this.down(e));
    pad.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, (e) => this.up(e));
    for (const t of ['touchstart', 'touchmove', 'contextmenu']) pad.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    addEventListener('keydown', (e) => {
      if (!this.on || e.target.tagName === 'INPUT') return;
      if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) this.onSwap(); return; }
      const b = KEYS[e.code];
      if (b) { this.kb |= b; this.latch |= b; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { const b = KEYS[e.code]; if (b) this.kb &= ~b; });
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => this.reset());
  }
  reset() { this.kb = 0; this.ptr.clear(); this.refresh(); }

  hit(x, y) {
    let best = null, bd = 1e9;
    for (const b of this.btns) {
      const r = b.getBoundingClientRect();
      if (!r.width) continue;
      const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) / (r.width / 2);
      if (d < 1.28 && d < bd) { bd = d; best = b; }
    }
    return best;
  }
  // Skärm -> spelvyns koordinater (vyn är vriden när mobilen hålls på högkant)
  local(e) { return this.rotated() ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; }

  down(e) {
    if (!this.on) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
    const b = this.hit(e.clientX, e.clientY);
    const [x, y] = this.local(e);
    if (b) {
      if (b.dataset.btn === 'swap') { this.onSwap(); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 120); return; }
      this.ptr.set(e.pointerId, { kind: 'b', b });
      this.latch |= BTN[b.dataset.btn];
      if (navigator.vibrate) navigator.vibrate(8);
    } else if (x < this.root.clientWidth * 0.42) {
      this.ptr.set(e.pointerId, { kind: 's', ox: x, oy: y, x, y });
    } else this.ptr.set(e.pointerId, { kind: 't', x, y, at: performance.now() });
    this.refresh();
  }
  move(e) {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    if (p.kind === 's') {
      [p.x, p.y] = this.local(e);
      // basen följer med om tummen glider långt
      const dx = p.x - p.ox, dy = p.y - p.oy, d = Math.hypot(dx, dy);
      if (d > 56) { p.ox = p.x - (dx / d) * 56; p.oy = p.y - (dy / d) * 56; }
    } else if (p.kind === 'b') {
      const b = this.hit(e.clientX, e.clientY);
      if (b && b !== p.b && b.dataset.btn !== 'swap') { p.b = b; this.latch |= BTN[b.dataset.btn]; }
    }
    this.refresh();
  }
  up(e) {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    this.ptr.delete(e.pointerId);
    if (p.kind === 't' && performance.now() - p.at < 350) this.onTap(p.x, p.y);
    this.refresh();
  }
  refresh() {
    let h = 0, st = null;
    const on = new Set();
    for (const p of this.ptr.values()) {
      if (p.kind === 'b') { h |= BTN[p.b.dataset.btn]; on.add(p.b); }
      if (p.kind === 's') {
        st = p;
        const dx = p.x - p.ox, dy = p.y - p.oy;
        if (dy > 30 && dy > Math.abs(dx) * 1.35) h |= IN.PIN;
        else if (dx > 12) h |= IN.R;
        else if (dx < -12) h |= IN.L;
      }
    }
    this.held = h;
    for (const b of this.btns) b.classList.toggle('on', on.has(b));
    this.stick.classList.toggle('live', !!st);
    this.stick.classList.toggle('pin', !!(h & IN.PIN));
    if (st) {
      this.stick.style.left = st.ox + 'px'; this.stick.style.top = st.oy + 'px'; this.stick.style.bottom = 'auto';
      this.knob.style.transform = `translate(${st.x - st.ox}px,${st.y - st.oy}px)`;
    } else { this.stick.style.left = this.stick.style.top = this.stick.style.bottom = ''; this.knob.style.transform = ''; }
  }
  pad() {
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((q) => q && q.connected) : null;
    if (!g) return 0;
    const b = (i) => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
    return (ax < -0.35 || b(14) ? IN.L : 0) | (ax > 0.35 || b(15) ? IN.R : 0) | (b(0) || b(12) ? IN.JUMP : 0) | (b(2) || b(1) ? IN.CUT : 0) | (b(3) ? IN.MEND : 0) | (b(4) || b(6) ? IN.ROTL : 0) | (b(5) || b(7) ? IN.ROTR : 0) | (ay > 0.7 || b(13) ? IN.PIN : 0);
  }
  // Läses en gång per spelruta. Snabba tryck går aldrig förlorade.
  read() {
    if (!this.on) return 0;
    let v = this.held | this.latch | this.kb | this.pad();
    this.latch = 0;
    if ((v & IN.L) && (v & IN.R)) v &= ~(IN.L | IN.R);
    return v;
  }
}

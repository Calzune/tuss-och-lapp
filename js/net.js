// Direktkoppling mellan två mobiler (WebRTC via PeerJS).
// Viktiga meddelanden går i en ordnad kanal, knapptryckningar i en snabb kanal utan omsändning.
export const PROTO = 1;
const PREFIX = 'tussolapp1-';
const ALPHA = 'ABCDEFGHJKLMNPRSTUVXYZ';

export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(4));
  return [...r].map((v) => ALPHA[v % ALPHA.length]).join('');
}
export const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

export class Net {
  constructor({ onStatus, onOpen, onMsg, onFast }) {
    this.onStatus = onStatus; this.onOpen = onOpen; this.onMsg = onMsg; this.onFast = onFast;
    this.peer = null; this.conn = null; this.fast = null; this.role = null; this.code = null;
    this.live = false; this.lastRecv = 0; this.closed = false; this.timer = 0; this.tries = 0; this.hiddenAt = 0;
    this.rtt = 0.06; this.echo = null;
    this.vis = () => this.visibility();
    document.addEventListener('visibilitychange', this.vis);
    this.watch = setInterval(() => this.check(), 1000);
  }

  host(code) {
    this.role = 'host'; this.code = code;
    // Samma nyckel gör att samma rum kan återtas efter omladdning eller appbyte
    let tok = null;
    try { tok = sessionStorage.getItem('tl-tok-' + code); } catch (e) { /* privat läge */ }
    if (!tok) {
      tok = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      try { sessionStorage.setItem('tl-tok-' + code, tok); } catch (e) { /* privat läge */ }
    }
    this.token = tok;
    this.open();
  }
  join(code) { this.role = 'guest'; this.code = code; this.open(); }

  open() {
    if (this.closed) return;
    clearTimeout(this.timer);
    this.kill(this.peer);
    this.onStatus('connecting');
    const opt = { debug: 0 };
    if (window.TL_PEER) Object.assign(opt, window.TL_PEER); // egen server vid test
    const p = this.role === 'host' ? new Peer(PREFIX + this.code, { ...opt, token: this.token }) : new Peer(opt);
    this.peer = p;
    p.on('open', () => {
      if (p !== this.peer) return;
      this.tries = 0;
      if (this.role === 'host') this.onStatus('waiting');
      else this.dial();
    });
    p.on('connection', (c) => { if (p === this.peer && this.role === 'host') this.attach(c); });
    p.on('disconnected', () => {
      // Bara signaleringen: ett pågående spel påverkas inte.
      if (p !== this.peer || this.closed || p.destroyed) return;
      this.later(() => { if (p === this.peer && p.disconnected && !p.destroyed) { try { p.reconnect(); } catch (e) { this.open(); } } }, 1500);
    });
    p.on('error', (e) => {
      if (p !== this.peer || this.closed) return;
      if (e.type === 'peer-unavailable') { this.onStatus('nohost'); this.later(() => this.dial(), 2500); return; }
      if (this.live) return;
      if (e.type === 'browser-incompatible') { this.onStatus('unsupported'); return; }
      this.tries++;
      this.onStatus(e.type === 'unavailable-id' ? 'taken' : 'retry');
      this.later(() => this.open(), Math.min(8000, 1200 * this.tries));
    });
  }
  later(fn, ms) { clearTimeout(this.timer); this.timer = setTimeout(fn, ms); }

  dial() {
    if (this.closed || this.live || !this.peer || this.peer.destroyed) return;
    if (this.peer.disconnected) { this.open(); return; }
    this.onStatus('dialing');
    const c = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
    if (!c) { this.later(() => this.open(), 1500); return; }
    this.attach(c);
    this.later(() => { if (!this.live) { try { c.close(); } catch (e) { /* ok */ } this.onStatus('slow'); this.dial(); } }, 12000);
  }

  attach(c) {
    c.on('open', () => {
      if (this.closed) return;
      const old = this.conn;
      this.conn = c; this.live = true; this.lastRecv = performance.now(); this.echo = null;
      clearTimeout(this.timer);
      if (old && old !== c) { try { old.close(); } catch (e) { /* ok */ } }
      this.openFast(c);
      this.onOpen();
    });
    c.on('data', (d) => {
      if (c !== this.conn) return;
      this.lastRecv = performance.now();
      if (d && d.t === 'f') this.recvFast(new Uint8Array(d.d).buffer);
      else if (d && d.t !== 'alive') this.onMsg(d);
    });
    c.on('close', () => { if (c === this.conn) this.lost(); });
    c.on('error', () => { if (c === this.conn) this.lost(); });
  }
  openFast(c) {
    this.fast = null;
    try {
      const ch = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 7, ordered: false, maxRetransmits: 0 });
      ch.binaryType = 'arraybuffer';
      ch.onopen = () => { if (c === this.conn) this.fast = ch; };
      ch.onmessage = (e) => { if (c === this.conn) { this.lastRecv = performance.now(); this.recvFast(e.data); } };
      ch.onclose = () => { if (this.fast === ch) this.fast = null; };
    } catch (e) { /* reservväg: allt går i den ordnade kanalen */ }
  }
  lost() {
    if (!this.live) return;
    this.live = false; this.fast = null;
    this.onStatus('lost');
    if (this.role === 'guest') this.later(() => { if (this.peer && !this.peer.destroyed && !this.peer.disconnected) this.dial(); else this.open(); }, 600);
    else if (!this.peer || this.peer.destroyed || this.peer.disconnected) this.open();
  }
  check() {
    if (!this.live || document.hidden) return;
    const quiet = performance.now() - this.lastRecv;
    this.send({ t: 'alive' });
    if (quiet > 7000) { const c = this.conn; this.lost(); try { c.close(); } catch (e) { /* ok */ } }
  }
  visibility() {
    if (document.hidden) { this.hiddenAt = performance.now(); return; }
    const away = performance.now() - this.hiddenAt;
    if (this.live) { this.lastRecv = Math.max(this.lastRecv, performance.now() - 3500); return; }
    // Mobilen stänger gärna anslutningar när man byter app (t.ex. för att skicka länken)
    if (this.peer && (away > 2500 || this.peer.disconnected)) this.open();
  }

  send(o) { if (this.conn && this.conn.open) { try { this.conn.send(o); } catch (e) { /* ok */ } } }

  // Snabbt paket: [epok, n, start(4), ack(4), ts(2), ekots(2), ekohåll(2), knappar...]
  sendInputs(epoch, out) {
    if (!this.live) return;
    const n = Math.min(255, out.list.length), now = performance.now();
    const buf = new ArrayBuffer(16 + n), v = new DataView(buf);
    v.setUint8(0, epoch); v.setUint8(1, n);
    v.setUint32(2, out.start); v.setUint32(6, out.ack);
    v.setUint16(10, Math.floor(now) & 65535);
    v.setUint16(12, this.echo ? this.echo.ts : 0);
    v.setUint16(14, this.echo ? Math.min(65534, Math.round(now - this.echo.at)) : 65535);
    for (let i = 0; i < n; i++) v.setUint8(16 + i, out.list[i]);
    if (this.fast && this.fast.readyState === 'open') {
      if (this.fast.bufferedAmount < 4000) { try { this.fast.send(buf); return; } catch (e) { /* reservväg */ } } else return;
    }
    this.send({ t: 'f', d: Array.from(new Uint8Array(buf)) });
  }
  recvFast(buf) {
    const v = new DataView(buf), now = performance.now();
    if (v.byteLength < 16) return;
    this.echo = { ts: v.getUint16(10), at: now };
    const hold = v.getUint16(14);
    if (hold !== 65535) {
      const rtt = ((((Math.floor(now) & 65535) - v.getUint16(12) - hold) % 65536) + 65536) % 65536;
      if (rtt < 5000) this.rtt += (rtt / 1000 - this.rtt) * 0.08;
    }
    const n = v.getUint8(1), list = [];
    for (let i = 0; i < n && 16 + i < v.byteLength; i++) list.push(v.getUint8(16 + i));
    this.onFast({ epoch: v.getUint8(0), start: v.getUint32(2), ack: v.getUint32(6), list });
  }

  kill(p) { if (p) { try { p.destroy(); } catch (e) { /* ok */ } } }
  close() {
    this.closed = true; clearTimeout(this.timer); clearInterval(this.watch);
    document.removeEventListener('visibilitychange', this.vis);
    this.live = false; this.conn = null; this.kill(this.peer);
  }
}

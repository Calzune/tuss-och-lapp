// Alla ljud skapas i webbläsaren: inga ljudfiler att ladda ner.
let ac = null, master = null, musicBus = null, noiseBuf = null, on = true, nextNote = 0, bar = 0, timer = 0;

export function audioInit() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC({ latencyHint: 'interactive' });
  master = ac.createGain(); master.gain.value = on ? 0.8 : 0;
  const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = 0.16; musicBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ac.resume();
  nextNote = ac.currentTime + 0.3;
  clearInterval(timer);
  timer = setInterval(music, 200);
}
export function setSound(v) { on = v; if (master) master.gain.value = v ? 0.8 : 0; }
export const soundOn = () => on;

function tone(f0, f1, dur, type = 'sine', vol = 0.3, at = 0, bus = master) {
  if (!ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function noise(f, q, dur, vol, at = 0, type = 'bandpass') {
  if (!ac) return;
  const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random() * 0.5, dur + 0.02);
}

export const sfx = {
  jump: (i) => tone(i ? 210 : 290, i ? 420 : 560, 0.13, 'triangle', 0.22),
  land: () => noise(260, 0.8, 0.09, 0.35, 0, 'lowpass'),
  cut: () => { noise(3800, 1.2, 0.05, 0.6); noise(5200, 2, 0.07, 0.7, 0.07); tone(1900, 900, 0.05, 'square', 0.05, 0.07); },
  miss: () => { noise(4200, 2, 0.04, 0.22); noise(5600, 2, 0.04, 0.2, 0.06); },
  mend: () => { for (let k = 0; k < 7; k++) { noise(1500, 3, 0.025, 0.35, k * 0.035); tone(300 + k * 60, 330 + k * 60, 0.03, 'square', 0.04, k * 0.035); } },
  undo: () => { for (let k = 0; k < 4; k++) tone(620 - k * 70, 600 - k * 70, 0.04, 'triangle', 0.13, k * 0.04); },
  say: (i) => { tone(i ? 330 : 440, i ? 400 : 540, 0.07, 'triangle', 0.18); tone(i ? 390 : 520, i ? 350 : 470, 0.09, 'triangle', 0.16, 0.08); },
  tight: () => { tone(200, 150, 0.12, 'square', 0.08); tone(170, 120, 0.14, 'square', 0.08, 0.1); },
  pin: () => { tone(1500, 2600, 0.05, 'triangle', 0.16); noise(6000, 4, 0.03, 0.2); },
  unpin: () => tone(1500, 700, 0.06, 'triangle', 0.09),
  sequin: () => { [880, 1175, 1568].forEach((f, k) => tone(f, f, 0.22, 'sine', 0.2, k * 0.055)); },
  cup: () => { tone(1300, 1240, 0.3, 'sine', 0.25); tone(2100, 2050, 0.22, 'sine', 0.12, 0.05); },
  swon: () => { tone(420, 640, 0.08, 'square', 0.09); noise(900, 1, 0.05, 0.3); },
  swoff: () => tone(560, 380, 0.08, 'square', 0.06),
  mover: () => { for (let k = 0; k < 5; k++) noise(2200 + k * 260, 5, 0.03, 0.22, k * 0.04); },
  poof: () => { noise(700, 0.6, 0.25, 0.5, 0, 'lowpass'); tone(500, 120, 0.25, 'sine', 0.18); },
  grab: () => { tone(300, 520, 0.09, 'triangle', 0.2); noise(1200, 1, 0.08, 0.25); },
  port: () => { tone(260, 1040, 0.16, 'sine', 0.2); tone(1040, 620, 0.14, 'triangle', 0.13, 0.13); },
  secret: () => { [784, 1047, 1319, 1568, 2093].forEach((f, k) => tone(f, f, 0.3, 'sine', 0.2, k * 0.07)); },
  lit: () => { tone(1100, 1480, 0.12, 'sine', 0.07); },
  star: (i) => { const f = [784, 988, 1319][i] || 784; tone(f, f, 0.35, 'triangle', 0.24); tone(f * 2, f * 2, 0.2, 'sine', 0.12, 0.03); },
  ping: () => { tone(990, 990, 0.09, 'sine', 0.16); tone(1320, 1320, 0.12, 'sine', 0.16, 0.08); },
  click: () => tone(620, 780, 0.05, 'triangle', 0.14),
  win: () => { [523, 659, 784, 988, 1175, 1568].forEach((f, k) => { tone(f, f, 0.32, 'triangle', 0.22, k * 0.09); tone(f / 2, f / 2, 0.3, 'sine', 0.13, k * 0.09); }); },
};

// Stillsam, slumpad pizzicato-slinga. Varje takt väljs på nytt.
const CH = [[0, 4, 7, 9], [5, 9, 12, 14], [2, 5, 9, 12], [7, 11, 14, 17]];
function pluck(semi, at, vol) {
  const f = 196 * Math.pow(2, semi / 12), o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = f; l.type = 'lowpass';
  l.frequency.setValueAtTime(2400, at); l.frequency.exponentialRampToValueAtTime(400, at + 0.25);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
  o.connect(l); l.connect(g); g.connect(musicBus); o.start(at); o.stop(at + 0.45);
}
function music() {
  if (!ac || ac.state !== 'running' || !on || document.hidden) { if (ac) nextNote = Math.max(nextNote, ac.currentTime + 0.2); return; }
  while (nextNote < ac.currentTime + 0.6) {
    const c = CH[Math.floor(bar / 2) % CH.length], st = 0.21;
    pluck(c[0] - 12, nextNote, 0.8);
    if (Math.random() < 0.7) pluck(c[2] - 12, nextNote + st * 3, 0.5);
    for (let k = 0; k < 6; k++) if (Math.random() < (k % 2 ? 0.34 : 0.62)) pluck(c[Math.floor(Math.random() * 4)] + 12, nextNote + st * k, 0.28 + Math.random() * 0.25);
    nextNote += st * 6; bar++;
  }
}

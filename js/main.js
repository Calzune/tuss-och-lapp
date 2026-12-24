import { buildLevel, initState, packState, unpackState, W, H, FPS, IN } from './sim.js';
import { LEVELS, WORLDS } from './levels.js';
import { Session } from './session.js';
import { Net, newCode, cleanCode, PROTO } from './net.js';
import { Input } from './input.js';
import { Renderer, portrait } from './render.js';
import { HATS, FABRICS, cleanLook } from './looks.js';
import { audioInit, sfx, setSound, soundOn } from './audio.js';
import { qrcode } from '../vendor/qrcode.mjs';

const VERSION = 3; // höj när simuleringen eller banorna ändras
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('tl-' + k)); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tl-' + k, JSON.stringify(v)); } catch (e) { /* privat läge */ } },
};

let net = null, ses = null, level = 0, mode = null, me = 0, hostIs = 0, epoch = 0;
let acc = 0, last = 0, playing = false, winShown = false, stallT = 0, lastSend = 0, resyncAt = 0, titleT = 0, frozen = 0, peerHere = false, tipN = 0, nudged = false;
const game = $('#game'), rend = new Renderer($('#cv'));
let touchUI = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const portraitView = () => innerHeight > innerWidth;
const input = new Input(game, { rotated: portraitView, onSwap: swap, onTap: tap });
setSound(store.get('sound', true));

// ---------- Vyer ----------
function show(id) {
  for (const s of $$('.scr')) s.hidden = s.id !== 's-' + id;
  $('#menu').hidden = false; game.hidden = true; playing = false; input.on = false; document.body.classList.remove('playing');
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
const overlay = (id) => { for (const o of $$('.ov')) o.hidden = o.id !== id; if (id) input.reset(); };

function layout() {
  const p = portraitView(), w = p ? innerHeight : innerWidth, h = p ? innerWidth : innerHeight;
  game.style.width = w + 'px'; game.style.height = h + 'px';
  game.style.transform = p ? `translateX(${innerWidth}px) rotate(90deg)` : '';
  // säkra kanter (kamerahak) i spelets egna riktningar
  const v = (n) => `calc(env(safe-area-inset-${n}, 0px) * .5)`;
  const s = game.style;
  s.setProperty('--gl', p ? v('top') : v('left')); s.setProperty('--gr', p ? v('bottom') : v('right')); s.setProperty('--gt', p ? v('right') : v('top'));
  document.body.classList.toggle('touch', touchUI);
  if (!game.hidden) rend.resize(w, h, touchUI);
}
addEventListener('touchstart', () => { if (!touchUI) { touchUI = true; layout(); } }, { passive: true });
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));

function soundLabel() { for (const b of $$('[data-act=sound]')) b.textContent = 'Ljud: ' + (soundOn() ? 'på' : 'av'); }

async function immersive() {
  try { if (document.documentElement.requestFullscreen && matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* stöds inte */ }
  try { await screen.orientation.lock('landscape'); } catch (e) { /* stöds inte */ }
  wake();
}
let wl = null;
async function wake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') wl = await navigator.wakeLock.request('screen'); } catch (e) { /* stöds inte */ } void wl; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) wake(); last = 0; });

// ---------- Stjärnor och klädskåp ----------
// Tre stjärnor per bana: 1 = få klipp, 2 = bra tid, 4 = den gömda knappen
const count = (b) => (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1);
const starsOf = (i) => store.get('stars', {})[i] | 0;
const total = () => { const s = store.get('stars', {}); return LEVELS.reduce((n, _, i) => n + count(s[i] | 0), 0); };
{ // tidsstjärnor för banor som klarades innan stjärnorna fanns
  const best = store.get('best', {}), st = store.get('stars', {}); let ch = false;
  LEVELS.forEach((l, i) => { if (best[i] && best[i] <= l.par[1] && !(st[i] & 2)) { st[i] = st[i] | 2; ch = true; } });
  if (ch) store.set('stars', st);
}
const pairLook = (l) => [cleanLook(l && l[0]), cleanLook(l && l[1])];
let myLook = pairLook(store.get('look', null)), theirLook = pairLook(null), dressWho = 0, dressT = 0, dressFrom = null;
const secs = (t) => (t >= 60 ? `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ''}` : `${t} s`);
const cutGoal = (n) => (n ? `Högst ${n} klipp` : 'Inga klipp');
function dressUp() { rend.looks = mode === 'solo' ? myLook : [0, 1].map((i) => (i === me ? myLook[i] : theirLook[i])); }
function starRow(box, got, sub) { // tre stjärnor med mål under
  const [c, t] = LEVELS[level].par; box.textContent = '';
  [cutGoal(c), `Högst ${secs(t)}`, 'Gömda knappen'].forEach((txt, k) => {
    const d = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b'), n = document.createElement('span');
    d.className = got & (1 << k) ? 'on' : ''; i.textContent = '★'; i.style.animationDelay = `${0.15 + k * 0.22}s`; b.textContent = txt; n.textContent = sub ? sub[k] : ''; d.append(i, b); if (sub) d.append(n); box.append(d);
  });
}
function openDress() {
  const el = $('#o-dress'); (playing ? game : document.body).append(el);
  dressFrom = playing ? 'o-pause' : null; if (playing) dressWho = me;
  drawDress(); if (playing) overlay('o-dress'); else el.hidden = false;
}
function closeDress() { $('#o-dress').hidden = true; if (dressFrom) overlay(winShown ? 'o-win' : dressFrom); }
function drawDress() {
  const n = total();
  $('#starSum').textContent = `${n} av ${LEVELS.length * 3}`;
  for (const b of $$('#o-dress [data-fig]')) b.setAttribute('aria-pressed', String(+b.dataset.fig === dressWho));
  [['#hats', HATS, 0], ['#fabs', FABRICS, 1]].forEach(([id, list, slot]) => {
    const box = $(id); box.textContent = '';
    list.forEach((q, k) => {
      const b = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('span'), open = n >= q.need;
      b.className = 'item'; b.disabled = !open; b.setAttribute('aria-pressed', String(myLook[dressWho][slot] === k));
      t.textContent = open ? q.name : `★ ${q.need}`; if (!open) b.setAttribute('aria-label', `${q.name}, låses upp vid ${q.need} stjärnor`);
      b.append(c, t); box.append(b);
      b.onclick = () => { sfx.click(); myLook[dressWho] = myLook[dressWho].slice(); myLook[dressWho][slot] = k; store.set('look', myLook); dressUp(); if (net) net.send({ t: 'look', l: myLook }); for (const o of box.children) o.setAttribute('aria-pressed', String(o === b)); };
      portrait(c, dressWho, 1, false, slot ? [0, k] : [k, 0], true);
    });
  });
}

// ---------- Starta banor ----------
const nextLevel = () => Math.min(LEVELS.length - 1, store.get('cleared', 0));

function begin(m) { // m: {level, e, hostIs, st}
  level = m.level; epoch = m.e; hostIs = m.hostIs;
  me = mode === 'solo' ? 0 : mode === 'host' ? hostIs : 1 - hostIs;
  const world = buildLevel(LEVELS[level]);
  const state = m.st ? unpackState(m.st) : initState(world, level);
  ses = new Session({ world, state, me, solo: mode === 'solo', epoch, onEvents: events });
  acc = 0; winShown = false; stallT = 0; frozen = 0;
  if (!m.st) { titleT = 6; tipN = 0; nudged = false; }
  $('#title').classList.remove('tip'); $('#says').hidden = true; $('#sayBtn').hidden = mode === 'solo';
  $('#title b').textContent = `${level + 1}. ${LEVELS[level].name}`; $('#title span').textContent = LEVELS[level].text;
  $('#menu').hidden = true; game.hidden = false; playing = true; input.on = true; document.body.classList.add('playing');
  $('.swap').hidden = mode !== 'solo'; $('#net').hidden = mode === 'solo'; $('[data-act=roles]').hidden = mode === 'solo';
  overlay(null); $('#wait').hidden = true;
  layout(); rend.setWorld(world); dressUp();
}
// Värden bestämmer, gästen ber om lov
function request(what, lv) {
  if (mode === 'guest') { if (net && net.live) net.send({ t: 'req', what, level: lv }); return; }
  if (what === 'roles') { hostIs = 1 - hostIs; lv = level; }
  start(lv);
}
function start(lv, st) {
  const m = { t: 'start', level: lv, e: (epoch + 1) & 255, hostIs, st: st || null };
  if (mode === 'host') net.send(m);
  begin(JSON.parse(JSON.stringify(m)));
}
function resync() { // hela världen skickas om, t.ex. efter tappad anslutning
  if (mode !== 'host' || !ses || performance.now() - resyncAt < 1200) return;
  resyncAt = performance.now();
  ses.repair();
  start(level, packState(ses.s));
}

// ---------- Nätet ----------
const STATUS = {
  connecting: 'Ansluter …', waiting: 'Rummet är öppet. Väntar på kompisen …', dialing: 'Letar upp rummet …',
  nohost: 'Kompisen är inte inne i spelet just nu. Försöker igen …', taken: 'Öppnar rummet igen …', retry: 'Dålig anslutning. Försöker igen …',
  slow: 'Det går trögt att nå kompisen. Prova samma wifi om det inte lossnar.', lost: 'Tappade kompisen. Ansluter igen …', unsupported: 'Den här webbläsaren stöder inte spel över nätet.',
};
function connect(role, code) {
  if (net) net.close();
  mode = role; peerHere = false; theirLook = pairLook(null); ses = null; epoch = 0; hostIs = 0;
  net = new Net({
    onStatus(s) { const e = $(role === 'host' ? '#hostStatus' : '#joinStatus'); e.textContent = STATUS[s] || ''; },
    onOpen() { net.send({ t: 'hello', v: VERSION, p: PROTO }); net.send({ t: 'look', l: myLook }); },
    onMsg: message,
    onFast(p) { if (ses && p.epoch === ses.epoch) ses.onRemote(p.start, p.list, p.ack, performance.now(), net.rtt / 2); },
  });
  if (role === 'host') net.host(code); else net.join(code);
}
// Den som har en äldre version hämtar den nya själv, och hamnar i samma rum igen
function mismatch(theirs) {
  let tried = false;
  try { tried = sessionStorage.getItem('tl-upd') === String(theirs); sessionStorage.setItem('tl-upd', theirs); } catch (e) { tried = true; }
  if (theirs > VERSION && !tried) {
    toast('Hämtar en ny version …');
    if (mode === 'guest') sessionStorage.setItem('tl-rejoin', net.code);
    setTimeout(() => location.reload(), 900);
  }
  else toast(theirs > VERSION ? 'Det finns en ny version. Ladda om sidan om en stund.' : 'Kompisen har en äldre version och behöver ladda om sidan.');
}
function showTip(n) {
  const t = LEVELS[level].tips; tipN = n;
  $('#title b').textContent = `Tips ${n} av ${t.length}`; $('#title span').textContent = t[n - 1];
  $('#title').classList.add('tip'); titleT = 11;
  if (rend.world.target) rend.showParts = true;
  sfx.ping();
}
function say(k) {
  $('#says').hidden = true; $('#sayBtn').setAttribute('aria-expanded', 'false');
  rend.say(me, k); sfx.say(me); if (net) net.send({ t: 'say', k });
}
function message(m) {
  if (m.t === 'hello') {
    if (m.v !== VERSION || m.p !== PROTO) { mismatch(m.v); return; }
    if (mode !== 'host') return;
    if (ses && playing) resync();
    else { toast('Kompisen är här!'); sfx.cup(); start(nextLevel()); }
    peerHere = true;
  } else if (m.t === 'start' && mode === 'guest') { if (!peerHere) { peerHere = true; sfx.cup(); } begin(m); }
  else if (m.t === 'req' && mode === 'host') request(m.what, Math.max(0, Math.min(LEVELS.length - 1, m.level | 0)));
  else if (m.t === 'h') { if (ses && m.e === ses.epoch) ses.theirHash(m.f, m.h); }
  else if (m.t === 'resync') resync();
  else if (m.t === 'ping') { rend.mark(m.x, m.y, 1 - me); sfx.ping(); }
  else if (m.t === 'say') { const k = m.k & 3; rend.say(1 - me, k); sfx.say(1 - me); }
  else if (m.t === 'tip') { if (ses && m.level === level) showTip(Math.max(1, Math.min(LEVELS[level].tips.length, m.n | 0))); }
  else if (m.t === 'look') { theirLook = pairLook(m.l); dressUp(); }
  else if (m.t === 'bye') { toast('Kompisen lämnade spelet.'); }
}

// ---------- Händelser från spelvärlden ----------
function events(list) {
  for (const e of list) {
    rend.onEvent(e);
    if (e.t === 'cut' && navigator.vibrate && 1 - e.i === me) navigator.vibrate(35);
    if (e.t === 'secret') toast('Ni hittade den gömda knappen!');
    const f = sfx[e.t];
    if (f) f(e.i);
  }
}
function swap() {
  if (mode !== 'solo' || !ses) return;
  const hold = input.held | input.kb;
  frozen = hold & (IN.L | IN.R | IN.PIN); // figuren man lämnar fortsätter springa eller sitta fast
  me = 1 - me; ses.me = me; input.reset(); sfx.click();
}
function tap(x, y) {
  if (!ses) return;
  titleT = Math.min(titleT, 0.01);
  const [wx, wy] = rend.toWorld(x, y);
  if (wx < 0 || wx > W || wy < 0 || wy > H) return;
  rend.mark(wx, wy, me); sfx.ping();
  if (net && mode !== 'solo') net.send({ t: 'ping', x: Math.round(wx), y: Math.round(wy) });
}

// ---------- Huvudslinga ----------
function loop(now) {
  requestAnimationFrame(loop);
  const dt = last ? Math.min(0.25, (now - last) / 1000) : 1 / 60;
  last = now;
  if (!playing || !ses) { drawMenu(now); return; }
  const linked = mode === 'solo' || (net && net.live);
  acc += dt * FPS * ses.rate();
  if (acc > 6) acc = 6;
  if (mode === 'solo' && $$('.ov').some((o) => !o.hidden && o.id !== 'o-win')) acc = 0;
  let stalled = false;
  while (acc >= 1) {
    const paused = $$('.ov').some((o) => !o.hidden);
    const mine = paused ? 0 : input.read();
    if (!linked) { stalled = true; acc = 0; break; }
    if (!ses.advance(mine, frozen)) { input.latch |= mine & (IN.JUMP | IN.CUT); stalled = true; acc = 0; break; }
    acc -= 1;
  }
  ses.repair();
  ses.decay(dt);
  if (mode !== 'solo' && net) {
    if (now - lastSend > 14) { lastSend = now; net.sendInputs(ses.epoch, ses.outgoing()); }
    if (mode === 'host' || mode === 'guest') {
      if (ses.hashDone && ses.hashDone !== ses.sentHash && ses.hashes.has(ses.hashDone)) { ses.sentHash = ses.hashDone; net.send({ t: 'h', e: ses.epoch, f: ses.hashDone, h: ses.hashes.get(ses.hashDone) }); }
    }
    if (ses.desync) { if (mode === 'host') resync(); else if (now - resyncAt > 1500) { resyncAt = now; net.send({ t: 'resync' }); } }
    const q = !net.live ? 0 : net.rtt < 0.09 ? 3 : net.rtt < 0.2 ? 2 : 1;
    if ($('#net').dataset.q !== String(q)) $('#net').dataset.q = q;
  }
  stallT = stalled ? stallT + dt : 0;
  const w = $('#wait'), sw = stallT > 0.7;
  if (w.hidden === sw) w.hidden = !sw;
  if (!$('#o-dress').hidden) drawMenu(now);
  titleT -= dt; $('#title').classList.toggle('min', titleT <= 0);
  if (!nudged && !ses.s.win && ses.s.f > FPS * 100) { nudged = true; if (!tipN) toast('Kör ni fast? Tips finns i pausmenyn.'); }

  rend.draw(ses.prev, ses.s, Math.min(1, acc), ses.fix, ses.fixO, dt, me);

  if (ses.s.win > 100 && !winShown && (mode === 'solo' || ses.remoteEnd > ses.frame - ses.s.win + 5)) won();
}
function won() {
  winShown = true;
  const done = Math.max(store.get('cleared', 0), level + 1); store.set('cleared', done);
  const sec = Math.round((ses.s.f - ses.s.win) / FPS), best = store.get('best', {}), prev = best[level], [pc, pt] = LEVELS[level].par, nc = ses.s.nc;
  if (!prev || sec < prev) { best[level] = sec; store.set('best', best); }
  const before = total(), st = store.get('stars', {}), got = (nc <= pc ? 1 : 0) | (sec <= pt ? 2 : 0) | (ses.s.sk ? 4 : 0);
  st[level] = (st[level] | 0) | got; store.set('stars', st);
  const after = total(), lastOne = level === LEVELS.length - 1;
  const world = WORLDS.findIndex(([, a]) => a === level + 1);
  $('#winTitle').textContent = lastOne ? 'Ni är ute!' : world > 0 ? ['', 'Ute ur lådan!', 'Hela bordet klart!'][world] : ['Snyggt klippt!', 'Bra jobbat!', 'Sytt och klart!', 'Vilket team!'][level % 4];
  const msg = lastOne ? `Ni klarade alla ${LEVELS.length} banor.` : world === 1 ? 'Nu väntar sybordet med åtta banor till.' : world === 2 ? 'Nu väntar garderoben med tio banor till.' : prev && sec < prev ? 'Nytt rekord på tiden!' : '';
  const fresh = [...HATS, ...FABRICS].filter((q) => q.need > before && q.need <= after).map((q) => q.name.toLowerCase());
  $('#winText').textContent = [msg, fresh.length ? `Nytt i klädskåpet: ${fresh.join(' och ')}!` : ''].filter(Boolean).join(' ');
  $('#winText').hidden = !$('#winText').textContent;
  starRow($('#winStars'), starsOf(level), [`${nc} klipp`, secs(sec), ses.s.sk ? 'Hittad!' : starsOf(level) & 4 ? 'Hittad förut' : 'Inte hittad']);
  [0, 1, 2].filter((k) => got & (1 << k)).forEach((k, n) => setTimeout(() => sfx.star(n), 150 + k * 220));
  $('[data-act=next]').hidden = lastOne;
  overlay('o-win');
}
function levelList() {
  const max = store.get('cleared', 0), box = $('#levels');
  box.textContent = '';
  LEVELS.forEach((l, i) => {
    const w = WORLDS.findIndex(([, a]) => a === i);
    if (w >= 0) {
      const h = document.createElement('h3'), e = document.createElement('span'), end = w + 1 < WORLDS.length ? WORLDS[w + 1][1] : LEVELS.length;
      let sum = 0; for (let k = i; k < end; k++) sum += count(starsOf(k));
      h.textContent = WORLDS[w][0]; e.textContent = `★ ${sum} av ${(end - i) * 3}`; h.append(e); box.append(h);
    }
    const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'), z = document.createElement('i'), got = starsOf(i);
    for (let k = 0; k < 3; k++) { const q = document.createElement('u'); q.textContent = '★'; if (got & (1 << k)) q.className = 'on'; z.append(q); }
    z.setAttribute('aria-label', `${count(got)} av 3 stjärnor`);
    b.className = 'lv' + (i < max ? ' done' : '') + (i === level ? ' now' : '');
    n.textContent = i + 1; s.textContent = l.name; s.append(z); b.append(n, s);
    b.disabled = i > max + 1; // en bana går alltid att hoppa över
    b.onclick = () => { sfx.click(); request('level', i); overlay(null); };
    box.append(b);
  });
}

// ---------- Meny ----------
let menuT = 0;
function drawMenu(now) {
  if (now - menuT < 30) return;
  menuT = now;
  for (const c of $$('.scr:not([hidden]) canvas[data-who], #o-dress:not([hidden]) canvas[data-who]')) portrait(c, +c.dataset.who, now / 1000, (now / 1000) % 7 > 5.6, myLook[+c.dataset.who]);
}
const inviteUrl = (c) => `${location.origin}${location.pathname}?rum=${c}`;
// Rummet överlever att mobilen laddar om sidan medan man är i en annan app och skickar länken
const room = {
  get() { try { const r = JSON.parse(sessionStorage.getItem('tl-room')); return r && Date.now() - r.at < 3 * 3600e3 ? r.code : null; } catch (e) { return null; } },
  set(code) { try { if (code) sessionStorage.setItem('tl-room', JSON.stringify({ code, at: Date.now() })); else sessionStorage.removeItem('tl-room'); } catch (e) { /* privat läge */ } },
};
function openRoom() {
  const code = room.get() || newCode();
  room.set(code);
  $('#code').textContent = code;
  const q = qrcode(0, 'M'); q.addData(inviteUrl(code)); q.make();
  $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  show('host'); connect('host', code);
}
async function copyLink() {
  const url = inviteUrl(net.code);
  try { await navigator.clipboard.writeText(url); toast('Länken är kopierad.'); } catch (e) { prompt('Kopiera länken:', url); }
}
const go = {
  home() { room.set(null); if (net) { net.close(); net = null; } mode = null; ses = null; if (location.search) history.replaceState(null, '', location.pathname); show('home'); },
  host: openRoom,
  join() { $('#joinTitle').textContent = 'Skriv rumskoden'; $('#codeIn').hidden = false; $('#joinStatus').textContent = ''; $('[data-act=join]').hidden = false; show('join'); $('#codeIn').focus(); },
  how() { show('how'); },
  solo() { mode = 'solo'; hostIs = 0; immersive(); start(nextLevel()); if (!store.get('solo', false)) { store.set('solo', true); toast(touchUI ? 'Byt figur med knappen uppe till höger.' : 'Byt figur med Tab.'); } },
};
const act = {
  sound() { setSound(!soundOn()); store.set('sound', soundOn()); soundLabel(); },
  async share() {
    const url = inviteUrl(net.code);
    if (!navigator.share) { copyLink(); return; }
    try { await navigator.share({ title: 'Tuss & Lapp', text: `Kom och klipp med mig! Rumskod ${net.code}.`, url }); } catch (e) { /* avbrutet */ }
  },
  copy: copyLink,
  join() {
    const c = cleanCode($('#codeIn').value);
    if (c.length !== 4) { $('#joinStatus').textContent = 'Koden är fyra bokstäver.'; return; }
    immersive(); $('[data-act=join]').hidden = true; $('#codeIn').hidden = true; $('#joinTitle').textContent = `Rum ${c}`;
    connect('guest', c);
  },
  next() { request('level', Math.min(LEVELS.length - 1, level + 1)); },
  again() { request('level', level); },
  roles() { request('roles', level); },
  tip() { const n = (tipN % LEVELS[level].tips.length) + 1; overlay(null); showTip(n); if (net) net.send({ t: 'tip', n, level }); },
  levels() { levelList(); overlay('o-levels'); const n = $('#levels .now'); if (n) n.scrollIntoView({ block: 'center' }); },
  dress: openDress,
  undress: closeDress,
  resume() { overlay(winShown ? 'o-win' : null); },
  leave() { if (net) net.send({ t: 'bye' }); setTimeout(go.home, 60); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go],[data-act]');
  audioInit();
  if (!b) return;
  sfx.click();
  if (b.dataset.go) go[b.dataset.go](); else act[b.dataset.act]();
});
for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, audioInit, { passive: true });
const pause = () => { $('#says').hidden = true; starRow($('#goals'), starsOf(level) | (ses && ses.s.sk ? 4 : 0)); overlay('o-pause'); };
$('#pauseBtn').addEventListener('click', pause);
for (const b of $$('#o-dress [data-fig]')) b.addEventListener('click', () => { dressWho = +b.dataset.fig; sfx.click(); drawDress(); });
$('#sayBtn').addEventListener('click', () => { const s = $('#says'); s.hidden = !s.hidden; $('#sayBtn').setAttribute('aria-expanded', String(!s.hidden)); });
$('#says').addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) say(+b.dataset.say); });
addEventListener('keydown', (e) => { if (playing && mode !== 'solo' && /^Digit[1-4]$/.test(e.code) && e.target.tagName !== 'INPUT') say(+e.code[5] - 1);
  if (e.code === 'Escape' && !$('#o-dress').hidden) { closeDress(); return; }
  if (e.code === 'Escape' && playing) { if ($('#o-pause').hidden) pause(); else act.resume(); } });
$('#codeIn').addEventListener('input', (e) => { e.target.value = cleanCode(e.target.value); });
$('#codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.target.blur(); act.join(); } });
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault());

soundLabel(); layout();
const invited = cleanCode(new URLSearchParams(location.search).get('rum'));
let rejoin = '';
try { rejoin = cleanCode(sessionStorage.getItem('tl-rejoin') || ''); sessionStorage.removeItem('tl-rejoin'); } catch (e) { /* privat läge */ }
if (rejoin.length === 4) { go.join(); $('#codeIn').value = rejoin; act.join(); }
else if (invited.length === 4) {
  go.join(); $('#codeIn').value = invited; $('#codeIn').hidden = true; $('#joinTitle').textContent = 'Din kompis väntar!';
  $('#joinStatus').textContent = `Rum ${invited}`;
} else if (room.get()) openRoom();
else show('home');
document.fonts.ready.then(() => { if (rend.world) rend.paintBg(); });
requestAnimationFrame(loop);
// Handtag för automatiska tester
window.__tl = { get ses() { return ses; }, get net() { return net; }, get rend() { return rend; }, request, input, get me() { return me; } };

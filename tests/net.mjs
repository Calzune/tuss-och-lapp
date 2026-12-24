// Två simulerade mobiler med fördröjning, jitter och paketförluster spelar varje bana.
// De ska alltid sluta i exakt samma värld och egen knapptryckning ska synas direkt.
import { LEVELS } from '../js/levels.js';
import { buildLevel, initState, hashState } from '../js/sim.js';
import { Session } from '../js/session.js';
import { Bot, PLAYS } from './bot.mjs';

let seed = 12345;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function run(level, delay, jitter, loss) {
  const bot = new Bot(level);
  bot.wait(30); PLAYS[level](bot); bot.wait(30);
  const n = bot.inputs.length / 2;
  const mk = (me) => { const world = buildLevel(LEVELS[level]); return new Session({ world, state: initState(world, level), me }); };
  const S = [mk(0), mk(1)];
  const q = [];
  let stalls = 0, now = 0, worst = 0;
  const DT = 1 / 60;
  const acc = [0, -4]; // mobil 2 startar några rutor senare
  while ((S[0].frame < n || S[1].frame < n || S[0].remoteEnd < n || S[1].remoteEnd < n) && now < 400) {
    now += DT;
    for (let k = q.length - 1; k >= 0; k--) if (q[k].at <= now) {
      const m = q.splice(k, 1)[0];
      S[m.to].onRemote(m.p.start, m.p.list, m.p.ack, now, delay);
    }
    for (const me of [0, 1]) {
      const s = S[me];
      acc[me] += s.rate();
      while (acc[me] >= 1) {
        acc[me] -= 1;
        if (s.frame < n) {
          const t = performance.now();
          if (!s.advance(bot.inputs[s.frame * 2 + me])) stalls++;
          worst = Math.max(worst, performance.now() - t);
        } else s.repair();
      }
      if (rnd() >= loss) q.push({ to: 1 - me, at: now + delay + rnd() * jitter, p: s.outgoing() });
    }
  }
  S[0].repair(); S[1].repair();
  const h = [hashState(S[0].s), hashState(S[1].s), hashState(bot.s)];
  const ok = h[0] === h[1] && h[0] === h[2] && S[0].s.win > 0 && !S[0].desync && !S[1].desync;
  return { ok, stalls, roll: Math.max(S[0].maxRoll, S[1].maxRoll), worst, n };
}

let fail = 0;
for (const [name, d, j, l] of [['samma wifi', 0.005, 0.008, 0], ['4G/5G', 0.035, 0.03, 0.02], ['dåligt nät', 0.09, 0.09, 0.1]]) {
  let st = 0, roll = 0, w = 0, bad = [], tot = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    const r = run(i, d, j, l);
    if (!r.ok) { bad.push(i + 1); fail++; }
    st += r.stalls; roll = Math.max(roll, r.roll); w = Math.max(w, r.worst); tot += r.n;
  }
  console.log(`${bad.length ? 'FEL ' + bad : 'OK  '} ${name}: ${tot} rutor, väntade ${st} rutor, längsta omräkning ${roll} rutor, värsta ruta ${w.toFixed(1)} ms`);
}
process.exit(fail ? 1 : 0);

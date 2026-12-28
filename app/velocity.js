// Varies note velocities with a tendency instead of rolling every note on its own:
// a slow drift over several notes, accents that are sometimes stronger and sometimes weaker,
// a link to the CC curves and only a small random rest.
const { rng, addSoft, clamp, smooth } = require('./util');

// Starting values are estimates and meant to be tuned by ear.
const V = { drift: 6, accent: 0.22, rest: 1.5, chord: 1, link: 0.35, bias: 18 };

// Legato notes often use velocity for the transition (speed or type), so they can be left out.
// Same-pitch repetitions and short touching notes are separate strokes, not legato.
function markLegato(line, ms, near) {
  const open = [];
  for (const o of line) {
    o.slur = open.some((n) => {
      if (n.end < o.tick - near / 4 || n.end - o.tick > 32 * near) return false; // gap, or a pedal note below
      if (o.notes.every((x) => x.pitch === n.pitch)) return false;
      return n.end > o.tick || ms(n.end) - ms(n.start) > 300;
    });
    for (let i = open.length - 1; i >= 0; i--) if (open[i].end < o.tick) open.splice(i, 1);
    open.push(...o.notes);
  }
}

// curveDelta(ms): how much the varied dynamics curve differs from the original at that time
function varyVelocity(line, { ms, near, amount, bias, legato, curveDelta, seed }) {
  const rand = rng(seed), signed = () => rand() * 2 - 1;
  const drift = smooth(rng(seed + 1), 2400), accent = smooth(rng(seed + 2), 3100), activity = smooth(rng(seed + 3), 4300);
  markLegato(line, ms, near);
  const level = line.map((o) => o.notes.reduce((s, n) => s + n.vel, 0) / o.notes.length);
  let varied = 0;
  line.forEach((o, i) => {
    const small = signed(), single = o.notes.map(signed); // always drawn, so the legato switch does not change the other notes
    if (o.slur && !legato) return;
    const t = ms(o.tick), w = amount * (1 + 0.6 * activity(t));
    let sum = 0, count = 0;
    for (let q = Math.max(0, i - 4); q <= Math.min(line.length - 1, i + 4); q++) if (Math.abs(ms(line[q].tick) - t) < 3000) { sum += level[q]; count++; }
    const stress = level[i] - sum / count;
    const d = V.drift * w * drift(t) + Math.max(-0.6, V.accent * w * accent(t)) * stress + V.rest * w * small + V.link * curveDelta(t) + V.bias * bias;
    o.notes.forEach((n, q) => {
      n.on.data[1] = clamp(Math.round(addSoft(n.vel, d + (o.notes.length > 1 ? V.chord * w * single[q] : 0))), 1, 127);
      varied++;
    });
  });
  return varied;
}
module.exports = { varyVelocity };

// Optional: calm orchestral swells on the curves and breathing gaps for winds
const { rng, clamp } = require('./util');

// Extra gentle waves (3 to 6 s), restarting with every phrase. Returns values around zero.
function createSway(phrases, seed) {
  const rand = rng(seed), waves = [];
  for (const [a, b] of phrases) {
    const n = Math.max(1, Math.round((b - a) / (3500 + rand() * 2000)));
    const parts = Array.from({ length: n }, () => 0.75 + rand() * 0.5), sum = parts.reduce((x, y) => x + y, 0);
    let t = a;
    for (const p of parts) { const len = ((b - a) * p) / sum; waves.push({ a: t, b: t + len, amp: (0.6 + rand() * 0.6) * Math.min(1, len / 1500) }); t += len; }
  }
  return (ms) => {
    let i = 0, hi = waves.length - 1;
    while (i < hi) { const m = (i + hi + 1) >> 1; if (waves[m].a <= ms) i = m; else hi = m - 1; }
    const w = waves[i];
    if (!w || ms < w.a || ms > w.b) return -0.3;
    return w.amp * 1.1 * Math.sin((Math.PI * (ms - w.a)) / (w.b - w.a)) ** 2 - 0.3;
  };
}

// Breath positions of a line: after 4.5 to 7 s without a rest, at the end of a longer note.
// Only the note end is shortened, the next note starts where it was.
function placeBreaths(line, ms, tick, seed) {
  const rand = rng(seed), breaths = [];
  if (!line.length) return breaths;
  let last = ms(line[0].tick), limit = 4500 + rand() * 2500, reach = 0;
  for (let i = 1; i < line.length; i++) {
    const prev = line[i - 1], o = line[i], at = ms(o.tick);
    for (const n of prev.notes) reach = Math.max(reach, n.end);
    if (at - ms(reach) >= 120) { last = at; limit = 4500 + rand() * 2500; continue; }
    const len = at - ms(prev.tick);
    if (at - last < limit || len < 450) continue;
    const gap = Math.min(110 + rand() * 90, len * 0.3);
    const next = Math.min(...o.notes.map((n) => n.newStart)), cut = Math.round(tick(ms(next) - gap));
    for (const n of prev.notes) if (n.end - o.tick <= len) n.newEnd = clamp(n.newEnd, n.newStart + 1, Math.max(n.newStart + 1, cut));
    breaths.push(ms(cut));
    last = at; limit = 4500 + rand() * 2500;
  }
  return breaths;
}

// Curves dip slightly towards a breath and recover afterwards
const dip = (breaths, ms) => {
  let f = 1;
  for (const b of breaths) { const d = ms - b; if (d > -350 && d < 500) f = Math.min(f, 1 - 0.2 * Math.cos((Math.PI / 2) * (d < 0 ? d / 350 : d / 500)) ** 2); }
  return f;
};
module.exports = { createSway, placeBreaths, dip };

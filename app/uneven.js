// The small imperfections of a hand on a fader: overshooting a peak, hanging back while rising,
// dropping a little too fast. Only values change, never positions, so the timing stays intact.
const { clamp, smooth } = require('./util');

// Starting values are estimates and meant to be tuned by ear.
const U = { size: 5, wave: 2.2, every: 1300, calm: 0.75, trembleMs: 180, trembleMax: 5 };

// Bump with a softer rebound to the other side, like a correction by hand
function gesture(x) {
  if (x < -1 || x > 2.4) return 0;
  if (x < 1) return Math.cos((x * Math.PI) / 2) ** 2;
  return -0.35 * Math.sin(((x - 1) / 1.4) * Math.PI) ** 2;
}

// Takes most of the original fine tremble out: two players never tremble at the same spots.
// Larger movements are intentional and stay. Returns the calmed values and how strong the tremble was.
function calm(pts, a, b, amount) {
  const values = [], t0 = pts[a].ms, t1 = pts[b].ms;
  let lo = a, hi = a, sum = 0, square = 0;
  for (let i = a; i <= b; i++) {
    const w = Math.min(U.trembleMs, pts[i].ms - t0, t1 - pts[i].ms); // symmetric window, shrinks towards the ends
    while (hi <= b && pts[hi].ms <= pts[i].ms + w) sum += pts[hi++].v;
    while (lo < i && pts[lo].ms < pts[i].ms - w) sum -= pts[lo++].v;
    while (hi - 1 > i && pts[hi - 1].ms > pts[i].ms + w) sum -= pts[--hi].v;
    while (lo > a && pts[lo - 1].ms >= pts[i].ms - w) sum += pts[--lo].v;
    const fine = pts[i].v - sum / (hi - lo), part = fine * Math.exp(-((fine / U.trembleMax) ** 2));
    values.push(pts[i].v - part * U.calm * amount);
    square += part * part;
  }
  return { values, tremble: Math.sqrt(square / (b - a + 1)) };
}

// Returns { values, offset(ms) } for the run a..b. `peaks` are the times of the varied peaks.
function uneven(pts, a, b, amount, replace, peaks, rand) {
  const t0 = pts[a].ms, t1 = pts[b].ms, spacing = (t1 - t0) / Math.max(1, b - a);
  // Too few points to draw small movements, or nothing to do
  if (amount <= 0 || b - a < 8 || spacing > 120) return { values: null, offset: () => 0 };
  const signed = () => rand() * 2 - 1, own = calm(pts, a, b, replace);
  const at = (ms) => { let l = a, h = b; while (l < h) { const m = (l + h + 1) >> 1; if (pts[m].ms <= ms) l = m; else h = m - 1; } return pts[l].v; };

  const list = [];
  for (const ms of peaks) if (rand() < 0.75) list.push({ ms: ms + 60 * signed(), width: 170 + 130 * rand(), size: (rand() < 0.8 ? 1 : -0.7) * (0.5 + 0.7 * rand()) });
  for (let ms = t0 + U.every * (0.3 + rand()); ms < t1; ms += U.every * (0.5 + 1.1 * rand())) {
    const slope = (at(ms + 250) - at(ms - 250)) / 0.5, width = 200 + 260 * rand(), kind = rand(), size = 0.4 + 0.8 * rand();
    if (list.some((g) => Math.abs(g.ms - ms) < 450)) continue;
    // Rising: mostly hanging back. Falling: mostly dropping too fast. Holding: either way, but smaller
    const sign = Math.abs(slope) < 6 ? (kind < 0.5 ? 0.55 : -0.55) : kind < 0.72 ? -1 : 0.8;
    list.push({ ms, width, size: sign * size });
  }
  list.sort((x, y) => x.ms - y.ms);

  const wave = smooth(rand, 620), tremble = smooth(rand, 230), activity = smooth(rand, 2900);
  const newTremble = (U.calm * replace * own.tremble) / 0.48; // same strength as what was taken out, at other spots
  let from = 0;
  return {
    values: own.values,
    offset(ms) {
      while (from < list.length && list[from].ms + 2.4 * list[from].width < ms) from++;
      let v = 0;
      for (let i = from; i < list.length && list[i].ms - 460 < ms; i++) v += U.size * list[i].size * gesture((ms - list[i].ms) / list[i].width);
      const edge = clamp(Math.min((ms - t0) / 250, (t1 - ms) / 250), 0, 1);
      return edge * (amount * (1 + 0.5 * activity(ms)) * (v + U.wave * wave(ms - t0)) + newTremble * tremble(ms - t0));
    }
  };
}
module.exports = { uneven };

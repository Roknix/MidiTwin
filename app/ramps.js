// DAWs such as Cubase draw ramps between controller points, but a MIDI file only holds single
// values. What was a smooth line comes back as a coarse staircase. This fills the gaps with a
// rounded line, fine enough that a step is hardly ever larger than 1.
const MAX_SPACING = 260; // ms, wider spaced values are treated as intentional steps
const JUMP = 24, FINEST = 6, FLAT = 40, EVEN = 10;

// even: same fine spacing everywhere, needed if the curve is varied afterwards (a steep part may
// move to a calm spot). points: [{ ms, v }] in order. Returns them plus filled ones: { ms, v, from } (from = index, or -1)
function fillRamps(points, even = false) {
  const n = points.length, same = points.map((p, i) => ({ ms: p.ms, v: p.v, from: i }));
  if (n < 4) return same;
  const gaps = [];
  for (let i = 1; i < n; i++) if (points[i].ms > points[i - 1].ms) gaps.push(points[i].ms - points[i - 1].ms);
  const usual = gaps.sort((a, b) => a - b)[gaps.length >> 1] ?? 0;
  if (!usual || usual > MAX_SPACING) return same;

  // Repeated values are left out in the file: hold until one usual step before the next value
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = same[i - 1], b = same[i];
    if (a && b.ms - a.ms > 1.75 * usual && a.v !== b.v && Math.abs(a.v - b.v) < JUMP) p.push({ ms: b.ms - usual, v: a.v, from: -1, held: true });
    p.push(b);
  }
  const joined = (i) => i > 0 && i < p.length && p[i].ms > p[i - 1].ms && Math.abs(p[i].v - p[i - 1].v) < JUMP;
  const slope = (i) => (p[i].v - p[i - 1].v) / (p[i].ms - p[i - 1].ms);
  // Tangents that round the corners but never overshoot (monotone cubic)
  const tangent = p.map((_x, i) => {
    if (!joined(i) || !joined(i + 1)) return null;
    const s = slope(i), t = slope(i + 1);
    if (s * t <= 0) return 0;
    const g = p[i].ms - p[i - 1].ms, h = p[i + 1].ms - p[i].ms, u = 2 * h + g, w = h + 2 * g;
    return (u + w) / (u / s + w / t);
  });

  const out = [];
  p.forEach((q, i) => {
    if (joined(i)) {
      const a = p[i - 1], gap = q.ms - a.ms, s = slope(i), ta = tangent[i - 1] ?? s, tb = tangent[i] ?? s;
      const parts = Math.floor(gap / Math.max(FINEST, Math.min(even ? EVEN : FLAT, gap / Math.max(1, Math.abs(q.v - a.v) * 1.6))));
      for (let k = 1; k < parts; k++) {
        const f = k / parts, f2 = f * f, f3 = f2 * f;
        out.push({ ms: a.ms + gap * f, from: -1,
          v: (2 * f3 - 3 * f2 + 1) * a.v + (f3 - 2 * f2 + f) * gap * ta + (3 * f2 - 2 * f3) * q.v + (f3 - f2) * gap * tb });
      }
    }
    out.push(q);
  });
  return out;
}
module.exports = { fillRamps };

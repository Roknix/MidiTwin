// Shapes controller curves like a second player: every swell (valley -> peak -> valley) gets
// its own timing and level deviations, sometimes more, sometimes less. Events keep their
// positions, only the values are re-read from the time-warped original curve.
const { rng, addSoft, clamp, ease, smooth } = require('./util');
const { uneven } = require('./uneven');

// Starting values are estimates and meant to be tuned by ear.
const S = { lagMs: 70, peakShift: 0.09, peakLevel: 13, valleyLevel: 7, drift: 3.5, biasLag: 160, biasRise: 0.28, biasLevel: 14, biasRange: 0.35 };
const GAP_MS = 400, JUMP = 24, LONG_MS = 3000;

// The shared "hand" of all curves of a channel, so CC1 and CC11 move together
function createHand(seed) {
  return { lag: smooth(rng(seed), 2600), peak: smooth(rng(seed + 1), 2100), level: smooth(rng(seed + 2), 2300), activity: smooth(rng(seed + 3), 3700) };
}

// Continuous pieces of a curve; jumps and gaps separate them because they are intentional
function runsOf(pts) {
  const runs = [];
  let from = 0;
  for (let i = 1; i <= pts.length; i++) {
    if (i === pts.length || pts[i].ms - pts[i - 1].ms > GAP_MS || Math.abs(pts[i].v - pts[i - 1].v) >= JUMP) { runs.push([from, i - 1]); from = i; }
  }
  return runs;
}

// Turning points by zigzag with a minimum excursion
function turning(pts, a, b) {
  let lo = 127, hi = 0;
  for (let i = a; i <= b; i++) { lo = Math.min(lo, pts[i].v); hi = Math.max(hi, pts[i].v); }
  const need = Math.max(6, (hi - lo) * 0.15), out = [];
  let dir = 0, min = a, max = a;
  for (let i = a; i <= b; i++) {
    const v = pts[i].v;
    if (v > pts[max].v) max = i;
    if (v < pts[min].v) min = i;
    if (dir >= 0 && pts[max].v - v >= need) { if (max > a) out.push({ i: max, peak: true }); dir = -1; min = i; }
    else if (dir <= 0 && v - pts[min].v >= need) { if (min > a) out.push({ i: min, peak: false }); dir = 1; max = i; }
  }
  if (dir > 0 && max > a && max < b) out.push({ i: max, peak: true });
  if (dir < 0 && min > a && min < b) out.push({ i: min, peak: false });
  return out;
}

// unevenness: { amount, replace, rand }, see uneven.js
function shape(pts, amount, bias, hand, rand, unevenness) {
  const signed = () => rand() * 2 - 1, act = (ms) => 1 + 0.75 * hand.activity(ms);
  const own = { lag: smooth(rand, 1900), level: smooth(rand, 2000), drift: smooth(rand, 900) };
  const out = new Array(pts.length);
  const mean = pts.reduce((s, p) => s + p.v, 0) / pts.length;

  for (const [a, b] of runsOf(pts)) {
    const t0 = pts[a].ms, t1 = pts[b].ms;
    const marks = [{ ms: t0, v: pts[a].v, edge: true }];
    for (const x of turning(pts, a, b)) marks.push({ ms: pts[x.i].ms, v: pts[x.i].v, peak: x.peak });
    marks.push({ ms: t1, v: pts[b].v, edge: true });
    // Long sustained arcs need points in between, otherwise they stay rigid
    for (let i = marks.length - 1; i > 0; i--) {
      const gap = marks[i].ms - marks[i - 1].ms, n = Math.floor(gap / LONG_MS);
      for (let q = n; q >= 1; q--) marks.splice(i, 0, { ms: marks[i - 1].ms + (gap * q) / (n + 1), mid: true });
    }

    marks.forEach((m, i) => {
      const w = amount * act(m.ms);
      let d = S.lagMs * w * (0.6 * hand.lag(m.ms) + 0.4 * own.lag(m.ms)) + S.biasLag * bias.onset;
      if (m.peak) {
        // Later peak = longer and therefore really slower rise, earlier = faster
        let p = i - 1;
        while (p > 0 && marks[p].mid) p--;
        const rise = m.ms - marks[p].ms;
        d += clamp(rise * (S.peakShift * w * (0.6 * hand.peak(m.ms) + 0.4 * signed()) - S.biasRise * bias.rise), -900, 900);
      }
      m.d = i === marks.length - 1 && marks.length > 1 ? 0 : d;
      m.dv = (m.peak || m.mid ? S.peakLevel : S.valleyLevel) * w * (0.55 * hand.level(m.ms) + 0.45 * (0.5 * own.level(m.ms) + 0.5 * signed()));
    });
    // The time warp must never run backwards
    for (let i = marks.length - 2; i >= 0; i--) { const g = 0.5 * (marks[i + 1].ms - marks[i].ms); marks[i].d = clamp(marks[i].d, marks[i + 1].d - g, marks[i + 1].d + g); }

    const small = uneven(pts, a, b, unevenness.amount, unevenness.replace, marks.filter((m) => m.peak).map((m) => m.ms + m.d), unevenness.rand);
    const read = (i) => (small.values ? small.values[i - a] : pts[i].v);
    let mi = 0, src = a, lastMs = t0;
    for (let i = a; i <= b; i++) {
      const ms = pts[i].ms;
      while (mi < marks.length - 2 && marks[mi + 1].ms <= ms) mi++;
      const l = marks[mi], r = marks[mi + 1] || l, f = r.ms > l.ms ? ease(clamp((ms - l.ms) / (r.ms - l.ms), 0, 1)) : 0;
      let d = l.d + (r.d - l.d) * f;
      if (d < 0) d = Math.max(d, -(ms - t0) * 0.5); // earlier: ease in from the start
      const at = clamp(ms - d, lastMs, t1);
      lastMs = at;
      while (src < b && pts[src + 1].ms <= at) src++;
      const p = pts[src], q = pts[Math.min(b, src + 1)];
      const v = q.ms > p.ms ? read(src) + (read(Math.min(b, src + 1)) - read(src)) * clamp((at - p.ms) / (q.ms - p.ms), 0, 1) : pts[i].ms === p.ms ? read(i) : read(src);
      const dv = l.dv + (r.dv - l.dv) * f + S.drift * amount * own.drift(ms) + S.biasLevel * bias.level + (v - mean) * S.biasRange * bias.range + small.offset(ms);
      out[i] = v < 0.5 ? 0 : clamp(Math.round(addSoft(v, dv)), 1, 127);
    }
    // If the original ends at 0 it stays at 0
    if (pts[b].v === 0) out[b] = 0;
  }
  return out;
}
module.exports = { shape, createHand };

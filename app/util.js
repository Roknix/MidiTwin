function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Adds to a CC value but flattens towards 0 and 127: fades stay smooth, peaks are not cut off
function addSoft(v, d) {
  d *= Math.min(1, v / 30);
  const room = d > 0 ? 127.5 - v : v;
  return room < 0.5 ? v : v + Math.sign(d) * room * (1 - Math.exp(-Math.abs(d) / room));
}
const ease = (f) => (1 - Math.cos(f * Math.PI)) / 2;

// Smooth noise in [-1, 1] with a node every `period` ms
function smooth(rand, period) {
  const pts = [];
  return (ms) => {
    const x = Math.max(0, ms) / period, i = Math.floor(x), f = ease(x - i);
    while (pts.length <= i + 1) pts.push(rand() * 2 - 1);
    return pts[i] * (1 - f) + pts[i + 1] * f;
  };
}
module.exports = { rng, addSoft, clamp, ease, smooth };

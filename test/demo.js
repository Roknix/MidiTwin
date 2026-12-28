// Two generated demo phrases with legato, keyswitch, CC1 and CC11
const fs = require('fs'), path = require('path'), M = require('../app/midi'), { rng, smooth } = require('../app/util');
function make(transpose) {
  const ev = [{ tick: 0, meta: 0x51, data: [9, 0x27, 0xc0] }, { tick: 0, status: 0x90, data: [12, 90] }, { tick: 40, status: 0x80, data: [12, 0] }];
  const phrase = [[0, 960, 60], [960, 480, 62], [1440, 480, 64], [1920, 1440, 67], [3840, 480, 65], [4320, 480, 64], [4800, 960, 62], [5760, 1920, 60]];
  phrase.forEach(([s, len, p]) => ev.push({ tick: s + 60, status: 0x90, data: [p + transpose, 90] }, { tick: s + 60 + len + 20, status: 0x80, data: [p + transpose, 0] }));
  // Curves as if ridden by hand: uneven swells between a few points plus a little tremble
  const ride = (points, seed) => {
    const slow = smooth(rng(seed), 420), fast = smooth(rng(seed + 1), 130);
    return (t) => {
      let i = 0;
      while (i < points.length - 2 && points[i + 1][0] <= t) i++;
      const [t0, v0] = points[i], [t1, v1] = points[i + 1], f = (1 - Math.cos((Math.PI * (t - t0)) / (t1 - t0))) / 2;
      return Math.round(v0 + (v1 - v0) * f + 2.2 * slow(t) + 0.9 * fast(t));
    };
  };
  const mod = ride([[0, 34], [900, 58], [2500, 101], [3300, 78], [3900, 46], [4700, 63], [6000, 88], [7000, 60], [7740, 30]], 11 + transpose);
  const expr = ride([[0, 72], [1300, 88], [2700, 113], [3950, 80], [5900, 105], [7740, 68]], 57 + transpose);
  for (let t = 0; t <= 7740; t += 20) ev.push({ tick: t, status: 0xb0, data: [1, mod(t)] }, { tick: t, status: 0xb0, data: [11, expr(t)] });
  ev.sort((a, b) => a.tick - b.tick);
  ev.push({ tick: 7800, meta: 0x2f, data: [] });
  return M.write({ format: 0, ppq: 480, tracks: [ev] });
}
// Writes the demo files into `dir` and returns their paths
function writeDemo(dir) {
  const spic = [{ tick: 0, meta: 0x51, data: [7, 0xa1, 0x20] }];
  for (let i = 0; i < 64; i++) spic.push({ tick: i * 120, status: 0x90, data: [[60, 63, 67][i >> 3 & 1 ? 1 : i % 8 === 4 ? 2 : 0], i % 8 === 0 ? 112 : i % 4 === 0 ? 92 : 68] }, { tick: i * 120 + 70, status: 0x80, data: [[60, 63, 67][i >> 3 & 1 ? 1 : i % 8 === 4 ? 2 : 0], 0] });
  for (let t = 0; t < 7680; t += 60) spic.push({ tick: t, status: 0xb0, data: [2, Math.round(60 + (40 * t) / 7680)] }, { tick: t, status: 0xb0, data: [21, 50] });
  spic.sort((a, b) => a.tick - b.tick);
  fs.writeFileSync(path.join(dir, 'Spiccato.mid'), M.write({ format: 0, ppq: 480, tracks: [spic] }));
  return [...[['Violin', 12], ['Cello', -12]].map(([name, transpose]) => { const f = path.join(dir, `${name}.mid`); fs.writeFileSync(f, make(transpose)); return f; }), path.join(dir, 'Spiccato.mid')];
}
module.exports = { writeDemo };

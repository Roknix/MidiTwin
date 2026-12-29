// A short made-up string line, so MidiTwin can be tried without an own file
const { write } = require('./midi');
function example() {
  const ppq = 480, events = [], add = (tick, status, ...data) => events.push({ tick: Math.round(tick), status, data });
  const line = [[62, 0, 2], [65, 2, 1], [69, 3, 1], [67, 4, 3], [65, 7, 1], [64, 8, 2], [60, 10, 1], [62, 11, 1], [65, 12, 4], [70, 16.5, 1.5], [69, 18, 1], [67, 19, 1], [65, 20, 2], [64, 22, 1], [61, 23, 1], [62, 24, 4]];
  line.forEach(([pitch, start, length], i) => {
    const last = i === 8 || i === line.length - 1;
    add(start * ppq, 0x90, pitch, 78 + ((i * 7) % 19)); add((start + length) * ppq + (last ? -30 : 25), 0x80, pitch, 0);
  });
  // Two phrases, each with a main swell and a smaller one after it
  const swell = (b, at, width) => Math.exp(-(((b - at) / width) ** 2));
  for (const [cc, low, high, lag] of [[1, 28, 74, 0], [11, 58, 52, 0.4]]) {
    let before = -1;
    for (let b = 0; b <= 28; b += 0.125) {
      const x = b - lag, v = Math.round(low + high * Math.max(swell(x, 5, 2.6), 0.62 * swell(x, 12.5, 1.9), 0.95 * swell(x, 18, 2.4), 0.4 * swell(x, 25, 1.6)));
      if (v !== before) add(b * ppq, 0xb0, cc, v);
      before = v;
    }
  }
  events.sort((a, b) => a.tick - b.tick || (a.status & 0xf0 ^ 0x80 ? 1 : 0) - (b.status & 0xf0 ^ 0x80 ? 1 : 0));
  return { name: 'Example.mid', data: write({ format: 0, ppq, tracks: [[{ tick: 0, meta: 0x51, data: [0x0a, 0x2c, 0x2b] }, ...events, { tick: 28 * ppq, meta: 0x2f, data: [] }]] }) };
}
module.exports = { example };

const assert = require('assert');
const M = require('../app/midi'), full = require('../app/vary').vary,  { rng } = require('../app/util');
// Most tests compare event by event, so filled ramps are off there and tested separately
const vary = (z, o, s) => full(z, { resolution: 'off', ...o }, s);
const on = (tick, p, ch = 0) => ({ tick, status: 0x90 | ch, data: [p, 90] });
const off = (tick, p, ch = 0) => ({ tick, status: 0x80 | ch, data: [p, 0] });
const cc = (tick, n, v, ch = 0) => ({ tick, status: 0xb0 | ch, data: [n, v] });

function song(seed) {
  const r = rng(seed), ev = [{ tick: 0, meta: 0x51, data: [7, 0xa1, 0x20] }, on(0, 12), off(30, 12)];
  let t = 0;
  for (let i = 0; i < 60; i++) {
    const len = [120, 240, 480, 960][Math.floor(r() * 4)], p = 48 + Math.floor(r() * 24), mode = r();
    ev.push(on(t, p)); if (r() < 0.2) { ev.push(on(t, p + 30), off(t + len, p + 30)); }
    ev.push(off(mode < 0.5 ? t + len + 20 : t + len - 30, p));
    for (let s = 0; s < len; s += 30) ev.push(cc(t + s, 1, 30 + Math.floor(r() * 80)), cc(t + s, 11, 60 + Math.floor(r() * 40)));
    if (r() < 0.1) ev.push(on(t + len - 10, 13), off(t + len - 1, 13));
    t += len + (mode > 0.8 ? 240 : 0);
  }
  ev.sort((a, b) => a.tick - b.tick);
  ev.push({ tick: t + 2000, meta: 0x2f, data: [] });
  return { format: 0, ppq: 480, tracks: [ev] };
}
let runs = 0, moved = 0;
for (let s = 1; s <= 80; s++) {
  const a = song(s), before = JSON.stringify(a);
  for (const strength of ['subtle', 'medium', 'high', 'random']) for (const group of ['pro', 'amateur']) {
    const opt = { strength, group, bpm: 120 };
    const b = vary(a, opt, s * 7);
    assert.strictEqual(JSON.stringify(a), before, 'original modified');
    assert.deepStrictEqual(vary(a, opt, s * 7), b, 'not reproducible');
    const bytes = M.write(b); assert.deepStrictEqual(M.write(M.parse(bytes)), bytes);
    const A = M.notesOf(a.tracks[0]), B = M.notesOf(b.tracks[0]);
    assert.strictEqual(A.length, B.length, 'note count');
    assert.deepStrictEqual(A.map((n) => n.pitch).sort(), B.map((n) => n.pitch).sort());
    assert.strictEqual(a.tracks[0].length, b.tracks[0].length);
    let last = 0; for (const e of b.tracks[0]) { assert(e.tick >= last); last = e.tick; if (e.status === 0xb0) assert(e.data[1] >= 0 && e.data[1] <= 127); }
    const mel = (x) => x.filter((n) => n.pitch >= 24 && n.pitch < 78).sort((p, q) => p.start - q.start);
    const ma = mel(A), mb = mel(B);
    for (let i = 0; i < ma.length; i++) {
      assert.strictEqual(ma[i].pitch, mb[i].pitch, 'order');
      const d = Math.abs(mb[i].start - ma[i].start); assert(d <= 60, 'shifted too far ' + d); if (d) moved++;
      if (i && ma[i - 1].end >= ma[i].start && ma[i - 1].pitch !== ma[i].pitch) assert(mb[i - 1].end >= mb[i].start, `legato broken s=${s} ${strength} ${i}`);
    }
    const ks = (x) => x.filter((n) => n.pitch < 24);
    ks(B).forEach((k, i) => {
      const o = ks(A)[i], ti = ma.findIndex((n) => n.start >= o.start);
      if (ti >= 0 && o.start <= ma[ti].start) assert(k.start <= mb[ti].start, 'keyswitch after its target note');
    });
    runs++;
  }
  const locked = vary(a, { strength: 'high', lockNotes: true, lockCC: true }, s);
  assert.deepStrictEqual(M.write(locked), M.write(a), 'locks have no effect');
}
for (const bad of [Buffer.from('nix'), M.write(song(1)).subarray(0, 40)]) assert.throws(() => M.parse(bad));
console.log('ok', runs, 'variations, moved notes:', moved);
for (let s = 1; s <= 40; s++) {
  const a = song(s), A = M.notesOf(a.tracks[0]);
  const x = vary(a, { strength: 'random', group: 'amateur', lockNotes: true }, s);
  assert.deepStrictEqual(M.notesOf(x.tracks[0]).map((n) => [n.start, n.end, n.pitch]).sort(), A.map((n) => [n.start, n.end, n.pitch]).sort(), 'notes moved despite lock');
  const y = vary(a, { strength: 'random', group: 'amateur', lockCC: true }, s);
  const vals = (z) => z.tracks[0].filter((e) => e.status === 0xb0 && e.data[0] === 1).map((e) => e.data[1]);
  assert.deepStrictEqual(vals(y), vals(a), 'CC values changed despite lock');
}
console.log('ok locks');

// Controllers, bank, program change, pedal note and repeated keyswitches around onsets
for (let s = 1; s <= 600; s++) {
  const ev = [on(0, 12), off(480, 12), on(480, 12), off(960, 12), on(0, 40), off(9600, 40)];
  for (let i = 0; i < 8; i++) {
    const t = 960 + i * 960;
    ev.push(cc(t - 20, 1, 100), cc(t, 0, i), cc(t, 32, i), { tick: t, status: 0xc0, data: [i] }, { tick: t, status: 0xe0, data: [0, 64] }, cc(t, 64, 127), cc(t, 11, i === 7 ? 0 : 110 - i * 15));
    ev.push(on(t, 60), on(t, 64), off(t + 940, 60), off(t + 940, 64));
  }
  const rank = (e) => (M.isOff(e) ? 0 : M.isOn(e) ? 2 : 1);
  ev.sort((a, b) => a.tick - b.tick || rank(a) - rank(b));
  const out = vary({ format: 0, ppq: 480, tracks: [ev] }, { strength: ['high', 'random', 'medium'][s % 3], group: 'amateur' }, s).tracks[0];
  let open = 0;
  for (const e of out) if (e.data && e.data[0] === 12) { open += M.isOn(e) ? 1 : -1; assert(open <= 1, 'keyswitch overlaps'); }
  const starts = M.notesOf(out).filter((n) => n.pitch > 50).map((n) => n.start);
  const idx = (f) => out.findIndex(f);
  for (let i = 0; i < 8; i++) {
    const first = Math.min(starts[i * 2], starts[i * 2 + 1]);
    const noteAt = idx((e) => M.isOn(e) && e.tick === first && e.data[0] > 50);
    const bank = idx((e) => e.status === 0xb0 && e.data[0] === 32 && e.data[1] === i), pc = idx((e) => e.status === 0xc0 && e.data[0] === i);
    assert(bank < pc && pc < noteAt, `order bank/program/note s=${s} i=${i}`);
    assert(out.filter((e) => (e.status === 0xe0 || (e.status === 0xb0 && e.data[0] !== 1)) && e.tick <= first).length >= (i + 1) * 5, 'controller after note ' + s);
  }
}
console.log('ok controllers and keyswitches');

// Curves: jumps, fades, sliders and differences between variations
const swell = (n, len, lo, hi) => { const ev = [on(0, 60), off(n * len, 60)]; for (let t = 0; t < n * len; t += 20) ev.push(cc(t, 1, Math.round(lo + (hi - lo) * Math.sin(Math.PI * (t % len) / len) ** 2))); ev.sort((a, b) => a.tick - b.tick); return { format: 0, ppq: 480, tracks: [ev] }; };
const line = (z) => z.tracks[0].filter((e) => e.status === 0xb0 && e.data[0] === 1);
const S1 = swell(6, 3840, 30, 100), base = { group: 'semi', bpm: 120, lockNotes: true };
const rms = (a, b) => Math.sqrt(a.reduce((q, e, i) => q + (e.data[1] - b[i].data[1]) ** 2, 0) / a.length);
const table = {};
for (const strength of ['subtle', 'medium', 'high', 'random']) for (const group of ['pro', 'semi', 'amateur']) {
  let sum = 0, pair = 0, spread = 0, step = 0;
  for (let s = 1; s <= 60; s++) {
    const v = line(vary(S1, { ...base, strength, group }, s)), w = line(vary(S1, { ...base, strength, group }, s + 31)), o = line(S1);
    sum += rms(v, o); pair += rms(v, w);
    const per = [0, 1, 2, 3, 4, 5].map((i) => rms(v.slice(i * 192, i * 192 + 192), o.slice(i * 192, i * 192 + 192)));
    spread += Math.max(...per) / Math.max(0.3, Math.min(...per));
    for (let i = 1; i < v.length; i++) step = Math.max(step, Math.abs(v[i].data[1] - v[i - 1].data[1]));
  }
  table[strength + '/' + group] = { rms: +(sum / 60).toFixed(1), pair: +(pair / 60).toFixed(1), swellRatio: +(spread / 60).toFixed(1), maxStep: step };
  assert(step <= 9, 'zigzag ' + step);
}
console.table(table);
const peakAt = (z) => { const l = line(z).slice(0, 192); const m = Math.max(...l.map((e) => e.data[1])); const hit = l.filter((e) => e.data[1] === m); return hit[Math.floor(hit.length / 2)].tick; };
const avg = (o) => { let q = 0; for (let s = 1; s <= 40; s++) q += peakAt(vary(S1, { ...base, strength: 'subtle', ...o }, s)); return Math.round(q / 40); };
const slow = avg({ rise: -1 }), neutral = avg({}), fast = avg({ rise: 1 }), late = avg({ onset: 1 }), early = avg({ onset: -1 });
console.log('peak at tick: slow', slow, 'neutral', neutral, 'fast', fast, '| late', late, 'early', early);
assert(slow > neutral + 150 && fast < neutral - 150 && late > neutral + 80 && early < neutral - 80);
// One CC per note (jumps): the value still belongs to its own note
for (let s = 1; s <= 200; s++) {
  const ev = []; for (let i = 0; i < 12; i++) ev.push(cc(i * 480, 1, i % 2 ? 110 : 30), on(i * 480, 60 + i), off(i * 480 + 470, 60 + i));
  const v = line(vary({ format: 0, ppq: 480, tracks: [ev.sort((a, b) => a.tick - b.tick)] }, { ...base, strength: 'medium' }, s));
  v.forEach((e, i) => assert(i % 2 ? e.data[1] > 80 : e.data[1] < 60));
  const fade = [on(0, 60), off(4800, 60)]; for (let t = 0; t <= 4800; t += 20) fade.push(cc(t, 1, Math.round(110 * (1 - t / 4800))));
  const w = line(vary({ format: 0, ppq: 480, tracks: [fade.sort((a, b) => a.tick - b.tick)] }, { group: 'amateur', strength: 'high' }, s)).map((e) => e.data[1]);
  assert(w.at(-1) === 0 && w.at(-2) <= 8, 'fade ends with a jump ' + w.slice(-4));
}
// The note switch does not change curve values
for (let s = 1; s < 30; s++) { const a = song(s), vals = (o) => vary(a, { strength: 'high', ...o }, s).tracks[0].filter((e) => e.status === 0xb0 && e.data[0] === 1).map((e) => e.data[1]); assert.deepStrictEqual(vals({}), vals({ lockNotes: true })); }
// Keyswitches above the playing range
for (let s = 1; s < 300; s++) { const ev = [on(0, 100), off(470, 100), on(470, 101), off(500, 101), on(480, 60), off(1400, 60)].sort((a, b) => a.tick - b.tick); const n = M.notesOf(vary({ format: 0, ppq: 480, tracks: [ev] }, { strength: 'random', group: 'amateur', keyswitchAbove: 95 }, s).tracks[0]); assert(n.find((x) => x.pitch === 101).start <= n.find((x) => x.pitch === 60).start); }
const big = song(5); { const ev = []; for (let i = 0; i < 4000; i++) { ev.push(on(i * 240, 50 + i % 20), off(i * 240 + 250, 50 + i % 20)); for (let q = 0; q < 12; q++) ev.push(cc(i * 240 + q * 20, 1, 64 + Math.round(40 * Math.sin(i / 9 + q / 100))), cc(i * 240 + q * 20, 11, 80)); } ev.sort((a, b) => a.tick - b.tick); big.tracks = [ev]; const z = Date.now(); vary(big, { strength: 'medium' }, 1); console.log('4000 notes, 96000 CC:', Date.now() - z, 'ms'); }
console.log('ok curves');

// Orchestral swells and wind breaths
{
  const ev = []; for (let i = 0; i < 24; i++) ev.push(on(i * 960, 60 + i % 7), off(i * 960 + 980, 60 + i % 7)); for (let t = 0; t < 24 * 960; t += 20) ev.push(cc(t, 1, 70), cc(t, 11, 90));
  ev.sort((a, b) => a.tick - b.tick); const L = { format: 0, ppq: 480, tracks: [ev] };
  const by = (z) => M.notesOf(z.tracks[0]).sort((a, b) => a.start - b.start);
  let cuts = 0;
  for (let s = 1; s <= 100; s++) {
    const q = { strength: 'medium', lockNotes: true }, plain = vary(L, q, s), b = vary(L, { ...q, breaths: true }, s), w = vary(L, { ...q, sway: true }, s);
    const p = by(plain), n = by(b);
    assert.deepStrictEqual(n.map((x) => x.start), p.map((x) => x.start), 'breaths move onsets');
    const short = n.filter((x, i) => x.end < p[i].end).length; cuts += short; assert(short >= 2 && short <= 5, 'breath count ' + short);
    assert.deepStrictEqual(by(w).map((x) => [x.start, x.end]), p.map((x) => [x.start, x.end]));
    const d = rms(line(w), line(plain)); assert(d > 1.5 && d < 8, 'swells ' + d);
    const both = by(vary(L, { strength: 'high', breaths: true, sway: true }, s)); assert.strictEqual(both.length, 24); both.forEach((x) => assert(x.end > x.start));
  }
  for (let s = 1; s <= 60; s++) { const r = vary(song(s), { strength: 'random', group: 'amateur', breaths: true, sway: true }, s); const y = M.write(r); assert.deepStrictEqual(M.write(M.parse(y)), y); assert.strictEqual(M.notesOf(r.tracks[0]).length, M.notesOf(song(s).tracks[0]).length); }
  console.log('ok breathing, breaths per 24 s:', cuts / 100);
}
// The original stays recognisable
{
  const corr = (a, b) => { const m = (x) => x.reduce((p, q) => p + q, 0) / x.length, A = m(a), B = m(b); let n = 0, u = 0, v = 0; a.forEach((x, i) => { n += (x - A) * (b[i] - B); u += (x - A) ** 2; v += (b[i] - B) ** 2; }); return n / Math.sqrt(u * v); };
  const o = line(S1).map((e) => e.data[1]);
  for (const strength of ['subtle', 'medium', 'high', 'random']) { let lo = 1; for (let s = 1; s <= 200; s++) lo = Math.min(lo, corr(o, line(vary(S1, { strength, group: 'semi', lockNotes: true, sway: true }, s)).map((e) => e.data[1]))); console.log('minimum similarity', strength, lo.toFixed(2)); if (strength !== 'random') assert(lo > 0.8); }
}
// Velocity: drifts together, keeps accents, leaves legato alone, does not touch anything else
{
  const mk = (n, step, len, vel, slur) => { const ev = []; for (let i = 0; i < n; i++) ev.push({ tick: i * step, status: 0x90, data: [slur ? 60 + (i % 5) : 60, vel(i)] }, off(i * step + len, slur ? 60 + (i % 5) : 60)); ev.sort((a, b) => a.tick - b.tick || M.isOn(a) - M.isOn(b)); return { format: 0, ppq: 480, tracks: [ev] }; };
  const vels = (z) => M.notesOf(z.tracks[0]).sort((a, b) => a.start - b.start).map((n) => n.vel);
  const flat = mk(128, 120, 80, () => 80), acc = mk(128, 120, 80, (i) => (i % 8 === 0 ? 112 : i % 4 === 0 ? 92 : 68));
  const report = {};
  for (const strength of ['subtle', 'medium', 'high', 'random']) {
    let lag1 = 0, sd = 0, flips = 0;
    for (let s = 1; s <= 100; s++) {
      const d = vels(vary(flat, { strength, varyVel: true, lockNotes: true }, s)).map((v) => v - 80), m = d.reduce((a, b) => a + b) / d.length;
      const va = d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length; sd += Math.sqrt(va); lag1 += d.slice(1).reduce((a, b, i) => a + (b - m) * (d[i] - m), 0) / d.length / va;
      const a = vels(vary(acc, { strength, varyVel: true, lockNotes: true }, s)); for (let i = 0; i + 1 < a.length; i += 4) if (a[i] <= a[i + 1]) flips++;
    }
    report[strength] = { spread: +(sd / 100).toFixed(1), neighbourCorrelation: +(lag1 / 100).toFixed(2), lostAccents: flips };
    assert(lag1 / 100 > 0.6, 'velocity is plain random'); assert(flips === 0, 'accent lost ' + strength + flips);
  }
  console.table(report);
  const leg = mk(40, 480, 500, () => 80, true);
  for (let s = 1; s <= 50; s++) {
    const a = vels(vary(leg, { strength: 'high', varyVel: true }, s)); assert(a.slice(1).every((v) => v === 80), 'legato velocity changed');
    assert(vels(vary(leg, { strength: 'high', varyVel: true, velLegato: true }, s)).some((v, i) => i && v !== 80));
    const x = song(s), p = { strength: 'high' }, plain = vary(x, p, s), v = vary(x, { ...p, varyVel: true, velLegato: true }, s);
    const strip = (z) => z.tracks[0].map((e) => [e.tick, e.status, e.data[0], M.isOn(e) ? 0 : e.data[1]]);
    assert.deepStrictEqual(strip(v), strip(plain), 'velocity changed something else');
    const ks = (z) => M.notesOf(z.tracks[0]).filter((n) => n.pitch < 24).map((n) => n.vel); assert(ks(v).every((q) => q === 90));
    assert.strictEqual(M.notesOf(v.tracks[0]).length, M.notesOf(x.tracks[0]).length);
  }
  // Repeated notes drawn at full length are separate strokes, a pedal note does not turn a line into legato
  assert.strictEqual(vary(mk(32, 120, 120, () => 80), { varyVel: true }, 1).velocity.varied, 32);
  const ped = mk(32, 120, 80, () => 80); ped.tracks[0].unshift(on(0, 36)); ped.tracks[0].push(off(9000, 36)); assert.strictEqual(vary(ped, { varyVel: true }, 1).velocity.varied, 33);
  // CC selection
  const ev = [on(0, 60), off(9000, 60)]; for (let q = 0; q < 9000; q += 30) for (const n of [1, 2, 7, 21, 64]) ev.push(cc(q, n, 60 + Math.round(30 * Math.sin(q / 700)))); ev.sort((a, b) => a.tick - b.tick);
  const L = { format: 0, ppq: 480, tracks: [ev] }, get = (z, n) => z.tracks[0].filter((e) => e.status === 0xb0 && e.data[0] === n).map((e) => e.data[1]);
  const same = (z, n) => JSON.stringify(get(z, n)) === JSON.stringify(get(L, n)), std = vary(L, { strength: 'high' }, 3), sel = vary(L, { strength: 'high', ccs: [1, 7, 21, 64] }, 3);
  assert(!same(std, 1) && !same(std, 2) && same(std, 21) && same(std, 7) && same(std, 64)); assert(same(sel, 2) && !same(sel, 21) && same(sel, 7) && same(sel, 64));
  assert.deepStrictEqual(get(std, 1), get(sel, 1), 'selecting other CCs changes CC1');
  console.log('ok velocity and CC selection');
}
// Unevenness: more for amateurs than for pros, new spots instead of copied tremble, never moves anything
{
  const r = rng(5), ev = [on(0, 60), off(15360, 60)];
  let j = 0;
  for (let q = 0; q < 15360; q += 20) { j = j * 0.8 + (r() * 2 - 1) * 1.5; ev.push(cc(q, 1, Math.round(35 + 60 * Math.sin((Math.PI * (q % 3840)) / 3840) ** 2 + j))); }
  ev.sort((a, b) => a.tick - b.tick);
  const L = { format: 0, ppq: 480, tracks: [ev] }, get = (z) => line(z).map((e) => e.data[1]);
  const fine = (a) => a.map((v, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 12); k <= Math.min(a.length - 1, i + 12); k++) { s += a[k]; n++; } return v - s / n; });
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), copied = (a, b) => { let m = -1; for (let q = -10; q <= 10; q++) { const x = a.slice(20, -20), y = b.slice(20 + q, b.length - 20 + q); m = Math.max(m, dot(x, y) / Math.sqrt(dot(x, x) * dot(y, y))); } return m; };
  const O = fine(get(L)), size = {}, copy = {};
  for (const group of ['pro', 'semi', 'soloist', 'amateur']) for (const unevenness of [0, 1]) {
    let a = 0, c = 0;
    for (let s = 1; s <= 40; s++) {
      const z = vary(L, { strength: 'medium', group, unevenness }, s), f = fine(get(z));
      a += Math.sqrt(dot(f, f) / f.length) / 40; c += copied(O, f) / 40;
      const x = song(s), p = { strength: 'high', group }, where = (y) => y.tracks[0].map((e) => [e.tick, e.status, e.data[0]]);
      assert.deepStrictEqual(where(vary(x, { ...p, unevenness: 0 }, s)), where(vary(x, { ...p, unevenness: 2 }, s)), 'unevenness moved something');
    }
    size[group + unevenness] = a; copy[group + unevenness] = c;
  }
  assert(size.pro1 < size.semi1 && size.semi1 < size.soloist1 && size.soloist1 < size.amateur1, 'order of the groups');
  for (const g of ['pro', 'semi', 'soloist', 'amateur']) assert(copy[g + 1] < copy[g + 0] - 0.08, 'tremble still copied ' + g);
  console.log('ok unevenness');
}

// Ramps: a coarse export like the one from Cubase becomes fine again
{
  const { fillRamps } = require('../app/ramps');
  // A curve with a point every 32nd at 100 bpm; repeated values are missing, as in exported files
  const shapeOf = [96, 100, 101, 99, 95, 93, 91, 90, 88, 86, 85, 83, 80, 78, 76, 75, 75, 75, 75, 80, 88, 96, 100, 98, 96, 93, 92, 91, 93, 97, 102, 106, 106, 105, 103, 98, 92, 87, 85, 88, 95, 102, 106, 106, 106, 106, 106, 106, 106, 103, 99, 95, 92, 88, 84, 80, 75, 70, 80, 85, 84, 80, 70, 58, 52, 48, 46, 44, 43, 42, 41, 40];
  const ev = [{ tick: 0, meta: 0x51, data: [9, 0x27, 0xc0] }, on(0, 60), off(60 * 72, 60)];
  shapeOf.forEach((v, i) => { if (!i || v !== shapeOf[i - 1]) ev.push(cc(i * 60, 1, v), cc(i * 60, 21, v)); });
  ev.sort((a, b) => a.tick - b.tick || M.isOn(a) - M.isOn(b));
  const L = { format: 0, ppq: 480, tracks: [ev] }, raw = line(L), at = (l, q) => l.filter((e) => e.tick <= q).at(-1).data[1];
  const step = (l) => l.slice(1).reduce((m, e, i) => Math.max(m, Math.abs(e.data[1] - l[i].data[1])), 0);
  const still = full(L, { lockCC: true, lockNotes: true, breaths: true }, 1), s0 = line(still);
  assert(step(raw) >= 10 && step(s0) <= 2, 'still coarse ' + step(s0));
  for (const e of raw) assert.strictEqual(at(s0, e.tick), e.data[1], 'an original point changed');
  shapeOf.forEach((v, i) => assert(Math.abs(at(s0, i * 60) - v) <= 1, 'hold before a ramp lost at ' + i));
  let coarse = 0, fineStep = 0;
  for (let s = 1; s <= 200; s++) {
    const o = { strength: ['medium', 'high'][s % 2], group: ['pro', 'semi', 'amateur'][s % 3], ccs: [1] }, z = full(L, o, s), l = line(z);
    coarse = Math.max(coarse, step(line(vary(L, o, s)))); fineStep = Math.max(fineStep, step(l));
    let last = -1; for (const e of z.tracks[0]) { assert(e.tick >= last && Number.isInteger(e.tick)); last = e.tick; assert(!('filled' in e) && !('exact' in e)); }
    assert(l.every((e) => Number.isInteger(e.data[1]) && e.data[1] >= 0 && e.data[1] <= 127)); assert.deepStrictEqual(M.write(M.parse(M.write(z))), M.write(z));
  }
  assert(fineStep <= 3, 'variation steps ' + fineStep);
  // Lower resolutions write fewer points with larger steps, the notes stay the same
  { const count = {}, size = {}; for (const resolution of ['high', 'medium', 'low', 'off']) { const l = line(full(L, { strength: 'medium', ccs: [1], resolution }, 4)); count[resolution] = l.length; size[resolution] = step(l); }
    assert(count.high > 1.4 * count.medium && count.medium > 1.2 * count.low && count.low > count.off && count.off === raw.length, JSON.stringify(count)); assert(size.high <= 3 && size.medium <= 5 && size.low <= 9 && size.off > size.low, JSON.stringify(size));
    console.log('points', JSON.stringify(count), 'largest step', JSON.stringify(size)); }
  // One value per note is a deliberate step, and so is a jump inside a dense curve
  const steps = fillRamps([0, 1, 2, 3, 4, 5].map((i) => ({ ms: i * 500, v: 60 + i * 5 }))); assert.strictEqual(steps.length, 6);
  const jump = fillRamps([[0, 40], [20, 41], [40, 42], [60, 90], [80, 91], [100, 92]].map(([ms, v]) => ({ ms, v }))); assert(!jump.some((p) => p.v > 42.5 && p.v < 89.5));
  // All invariants also hold with ramps
  for (let s = 1; s <= 60; s++) {
    const a = song(s), before = JSON.stringify(a), b = full(a, { strength: 'random', group: 'amateur', breaths: true, sway: true, varyVel: true }, s);
    assert.strictEqual(JSON.stringify(a), before); assert.deepStrictEqual(full(a, { strength: 'random', group: 'amateur', breaths: true, sway: true, varyVel: true }, s), b);
    const plain = vary(a, { strength: 'high' }, s), fine = full(a, { strength: 'high' }, s), n = (z) => M.notesOf(z.tracks[0]).map((x) => [x.start, x.end, x.pitch]);
    assert.deepStrictEqual(n(fine), n(plain), 'ramps moved notes');
  }
  { const z = Date.now(), r = full(big, { strength: 'medium' }, 1); console.log('large file with ramps:', Date.now() - z, 'ms,', big.tracks[0].length, '->', r.tracks[0].length, 'events'); }
  console.log(`ok ramps, largest step ${coarse} -> ${fineStep}`);
}

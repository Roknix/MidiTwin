const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), M = require('../app/midi');
const { createSession } = require('../app/session');
const s = createSession(), files = require('./demo').writeDemo(fs.mkdtempSync(path.join(os.tmpdir(), 'miditwin-demo-'))).map((f) => ({ name: path.basename(f), data: new Uint8Array(fs.readFileSync(f)) }));
assert(s.load(files).changed);
const d = s.generate({ strength: 'medium', group: 'semi' }, 5); assert.strictEqual(d[0].keyswitches, 1);
const [o] = s.output(1, 2), n = M.notesOf(M.parse(o.data).tracks[0]);
assert.strictEqual(n.length, d[1].variants[2].notes.length + 1); assert(/^Cello_F2_V3_5_[0-9a-f]{5}\.mid$/.test(o.name), o.name);
assert.strictEqual(s.output(null, 0).length, 3); assert.deepStrictEqual(s.output(9, 0), []);
assert.strictEqual(s.load([]).changed, false);
const bad = s.load([{ name: 'a.txt', data: files[0].data }, { name: 'b.mid', data: new Uint8Array(40) }, { name: 'c.mid', error: 'tooBig' }, { name: 'd.mid', data: new Uint8Array(6e6) }]);
assert.deepStrictEqual(bad.errors.map((e) => e.code), ['notMidi', 'notMidi', 'tooBig', 'tooBig']); assert(!bad.changed && bad.files.length === 3);
// The shared core must stay free of Node and Electron, otherwise the web app breaks
for (const f of ['session', 'midi', 'vary', 'shape', 'uneven', 'breath', 'velocity', 'ramps', 'util', 'example']) {
  const text = fs.readFileSync(path.join(__dirname, '../app', f + '.js'), 'utf8');
  assert(!/require\('(?!\.\/)|\bBuffer\b|\bprocess\b|__dirname/.test(text), f + ' is not platform independent');
}
const demo = s.load([require('../app/example').example()]); assert(demo.changed && demo.files[0].ccs[1] > 50 && demo.files[0].notes === 16);
const p = s.generate({ strength: 'medium', group: 'semi' }, 1)[0]; assert(p.variants.every((x) => x.notes.length === 16)); assert.strictEqual(p.keyswitches, 0);
// Every system must write exactly the same files. If a change alters results on purpose, update the value and the changelog
const sum = require('crypto').createHash('sha256');
for (const strength of ['subtle', 'medium', 'high', 'random']) for (const group of ['pro', 'semi', 'amateur', 'soloist']) for (const seed of [1, 77, 4242]) {
  s.generate({ strength, group, varyVel: true, sway: true, breaths: true }, seed);
  for (let v = 0; v < 4; v++) sum.update(s.output(0, v)[0].data);
}
assert.strictEqual(sum.digest('hex').slice(0, 16), '75a534d46ca5a263');
console.log('ok session, same result on every system');

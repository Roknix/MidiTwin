const assert = require('assert'), fs = require('fs'), path = require('path'), M = require('../app/midi');
const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'miditwin-test-')), s = require('../app/session').createSession(dir);
assert(s.load(require('./demo').writeDemo(fs.mkdtempSync(path.join(require('os').tmpdir(), 'miditwin-demo-')))).changed);
const d = s.generate({ strength: 'medium', group: 'semi' }, 5);
assert.strictEqual(fs.readdirSync(dir).length, 0); assert.strictEqual(d[0].keyswitches, 1);
const f = s.outFile(1, 2), n = M.notesOf(M.parse(fs.readFileSync(f)).tracks[0]);
assert.strictEqual(n.length, d[1].variants[2].notes.length + 1); assert(path.basename(f).startsWith('Cello_F2_V3'));
assert.strictEqual(s.load([f]).changed, false); assert.strictEqual(s.outFile(9, 0), null);
console.log('ok session');

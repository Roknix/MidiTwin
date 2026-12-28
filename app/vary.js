// Creates a reproducible variation of a song. The original is never modified.
const { notesOf, tempoMap, isOn, isOff } = require('./midi');
const { rng, addSoft, clamp, smooth } = require('./util');
const { shape, createHand } = require('./shape');
const { createSway, placeBreaths, dip } = require('./breath');
const { fillRamps } = require('./ramps');
const { varyVelocity } = require('./velocity');

// Starting values are estimates and meant to be tuned by ear.
const BASE = { noteMs: 14 };
const STRENGTH = { subtle: 0.5, medium: 1, high: 1.8, random: 2.6 };
const CURVE = { subtle: 0.6, medium: 1.4, high: 2.3, random: 2.6 };
const UNEVEN = { subtle: 0.6, medium: 1, high: 1.4, random: 1.6 };
const GROUPS = {
  pro: { time: 0.6, curve: 0.6, uneven: 0.25 }, semi: { time: 1, curve: 1, uneven: 0.6 },
  amateur: { time: 1.8, curve: 1.5, uneven: 1.35 }, soloist: { time: 1, curve: 1.4, uneven: 0.8 }
};
const MAX_NOTE_MS = 60;
// Resolution of rebuilt ramps: a filled point is written once the value has moved this far
const RESOLUTION = { high: 1, medium: 2, low: 4 };
const DEFAULT_CCS = [1, 2, 11], DYNAMICS = [1, 2, 11];
// Bank select, data entry, volume, pan, pedals, RPN and channel mode are deliberate decisions or switches
const canVary = (cc) => ![0, 6, 7, 10, 32, 38].includes(cc) && !(cc >= 64 && cc <= 69) && !(cc >= 96 && cc <= 101) && cc < 120;

function vary(song, opt, seed) {
  if (opt.lockNotes && opt.lockCC && !opt.breaths && !opt.varyVel) return structuredClone(song);
  // Separate random sources: switching note timing on or off does not change the curves
  const rand = rng(seed), signed = () => rand() * 2 - 1, curveRand = rng(seed ^ 0x5bd1e995);
  const wild = opt.strength === 'random';
  const pick = (v) => (wild ? curveRand() * 1.4 - 0.7 : v || 0);
  const bias = { onset: pick(opt.onset), rise: pick(opt.rise), range: pick(opt.range), level: pick(opt.level) };
  const velBias = wild ? rng(seed ^ 0x3c6ef372)() * 1.2 - 0.6 : opt.velLevel || 0;
  const ccs = new Set((opt.ccs || DEFAULT_CCS).filter(canVary));
  let velVaried = 0, velTotal = 0;
  const noteBias = wild ? signed() : opt.noteOnset || 0;
  const group = GROUPS[opt.group] || GROUPS.semi, k = STRENGTH[opt.strength] ?? 1;
  const noteMs = Math.min(MAX_NOTE_MS * 0.75, BASE.noteMs * k * group.time * (opt.noteAmount ?? 1));
  const c = Math.min(4.5, (CURVE[opt.strength] ?? 1.4) * group.curve * (opt.curveAmount ?? 1));
  const curveAmount = opt.curveAmount ?? 1, unevenness = opt.unevenness ?? 1;
  const uneven = { amount: (UNEVEN[opt.strength] ?? 1) * group.uneven * curveAmount * unevenness, replace: Math.min(1, curveAmount * unevenness) };
  const vc = Math.min(4.5, (CURVE[opt.strength] ?? 1.4) * group.curve * (opt.velAmount ?? 1));
  const map = tempoMap(song, opt.bpm || 120);
  const near = Math.max(1, Math.round(song.ppq / 32));

  const tracks = song.tracks.map((events, tr) => {
    const copy = events.map((e) => ({ ...e, data: e.data.slice(), src: e }));
    const all = notesOf(copy);
    const isKey = (n) => n.pitch < (opt.keyswitchBelow ?? 24) || n.pitch > (opt.keyswitchAbove ?? 127);
    const notes = all.filter((n) => !isKey(n)).sort((a, b) => a.start - b.start || a.pitch - b.pitch);

    // Group onsets per channel (chords)
    const onsets = [];
    const lastOfCh = new Map();
    for (const n of notes) {
      let o = lastOfCh.get(n.ch);
      if (!o || n.start - o.tick > near) { o = { ch: n.ch, tick: n.start, notes: [], offset: 0, legato: false }; onsets.push(o); lastOfCh.set(n.ch, o); }
      o.notes.push(n);
      n.onset = o;
    }

    const byCh = new Map();
    for (const o of onsets) { if (!byCh.has(o.ch)) byCh.set(o.ch, []); o.idx = byCh.get(o.ch).push(o) - 1; }

    // Shift per onset: smooth drift + small random part + tendency, limited by note length
    const wander = new Map();
    const reach = new Map();
    for (const [oi, o] of onsets.entries()) {
      if (!wander.has(o.ch)) wander.set(o.ch, smooth(rand, 2500));
      o.legato = (reach.get(o.ch) ?? -Infinity) >= o.tick - near;
      for (const n of o.notes) reach.set(o.ch, Math.max(reach.get(o.ch) ?? 0, n.end));
      const t = map.ms(o.tick);
      const shortest = Math.min(...o.notes.map((n) => map.ms(n.end) - map.ms(n.start)));
      let cap = Math.min(MAX_NOTE_MS, shortest * 0.2);
      for (const step of [-1, 1]) {
        let j = oi + step;
        while (onsets[j] && onsets[j].ch !== o.ch) j += step;
        if (onsets[j]) cap = Math.min(cap, Math.abs(map.ms(onsets[j].tick) - t) * 0.4);
      }
      const ms = clamp(noteMs * (0.6 * wander.get(o.ch)(t) + 0.4 * signed() + 0.8 * noteBias * Math.max(1, 1 / Math.max(0.5, k * group.time))), -cap, cap);
      if (!opt.lockNotes) o.offset = Math.max(-o.tick, Math.round(map.tick(t + ms) - o.tick));
    }

    if (!opt.lockNotes) {
      for (const n of notes) {
        const jitter = n.onset.notes.length > 1 && !n.onset.legato ? Math.round(signed() * Math.min(near / 3, map.tick(map.ms(n.start) + noteMs * 0.3) - n.start)) : 0;
        const limit = Math.floor(map.tick(map.ms(n.start) + MAX_NOTE_MS) - n.start);
        const startOff = Math.max(-n.start, clamp(n.onset.offset + jitter, -limit, limit));
        // Legato: the end moves with the following onset, so the overlap stays the same
        let next = null;
        const line = byCh.get(n.ch);
        let q = n.onset.idx + 1;
        for (; q < line.length && line[q].tick <= n.end + near; q++) if (line[q].tick > n.start + near && n.end - line[q].tick <= song.ppq) next = line[q];
        let endOff;
        if (next) endOff = next.offset;
        else endOff = n.onset.offset + Math.round((map.tick(map.ms(n.end) + signed() * noteMs) - n.end) * 0.7);
        n.newStart = n.start + startOff;
        n.newEnd = Math.max(n.newStart + 1, n.end + endOff);
        if (!next) {
          const after = line[q];
          if (after) n.newEnd = Math.max(n.newStart + 1, Math.min(n.newEnd, after.tick + after.offset - Math.ceil(near / 3) - 1));
        }
      }
      // Keyswitches move with their target note and stay in front of it
      const keys = all.filter(isKey), everyOnset = [...onsets].sort((x, y) => x.tick - y.tick);
      for (const n of keys) {
        n.newStart = n.start; n.newEnd = n.end;
        const pool = byCh.get(n.ch) || everyOnset;
        const i = pool.findIndex((o) => o.tick >= n.start - near);
        if (i < 0) continue;
        const target = pool[i], before = pool[i - 1];
        const first = Math.min(...target.notes.map((x) => x.newStart));
        let start = Math.max(0, n.start + target.offset);
        if (before && before.tick < n.start) start = Math.max(start, Math.min(...before.notes.map((x) => x.newStart)) + 1);
        if (n.start <= target.tick) start = Math.min(start, first);
        n.newStart = start;
        n.newEnd = Math.max(start + 1, n.end + target.offset);
      }
      // Notes of the same pitch must not start to overlap
      const prev = new Map();
      for (const n of [...all].sort((x, y) => x.start - y.start)) {
        const key = n.ch * 128 + n.pitch, p = prev.get(key);
        if (p && p.end <= n.start && p.newEnd > n.newStart) {
          n.newStart = Math.max(n.newStart, p.newStart + 1);
          p.newEnd = n.newStart;
          n.newEnd = Math.max(n.newEnd, n.newStart + 1);
        }
        prev.set(key, n);
      }
      for (const n of all) { n.on.tick = n.newStart; n.off.tick = n.newEnd; }
    }

    const breaths = new Map();
    if (opt.breaths) {
      for (const n of all) { n.newStart ??= n.start; n.newEnd ??= n.end; }
      for (const [ch, line] of byCh) breaths.set(ch, placeBreaths(line, map.ms, map.tick, (seed ^ 0x2f6e2b1) + tr * 97 + ch));
      for (const n of all) n.off.tick = n.newEnd;
    }
    // Phrases (separated by rests of 250 ms or more) for the orchestral swells
    const sways = new Map();
    const swayOf = (ch, pts) => {
      if (!sways.has(ch)) {
        const phrases = [];
        for (const o of byCh.get(ch) || []) {
          const a = map.ms(o.tick), b = map.ms(Math.max(...o.notes.map((n) => n.end))), p = phrases[phrases.length - 1];
          if (p && a - p[1] < 250) p[1] = Math.max(p[1], b); else phrases.push([a, b]);
        }
        if (!phrases.length && pts.length) phrases.push([pts[0].ms, pts[pts.length - 1].ms + 1]);
        sways.set(ch, createSway(phrases, (seed ^ 0x71c9a3) + tr * 97 + ch));
      }
      return sways.get(ch);
    };

    // Controllers, pitch bend etc. follow the notes; the selected CCs are varied on top
    const curves = new Map();
    for (const e of copy) {
      if (e.status === undefined || isOn(e) || isOff(e)) continue;
      const cc = (e.status & 0xf0) === 0xb0 ? e.data[0] : -1;
      const key = `${e.status}:${cc >= 0 ? cc : ''}`;
      if (!curves.has(key)) curves.set(key, { ch: e.status & 15, cc, shaped: ccs.has(cc) && !opt.lockCC, events: [] });
      curves.get(key).events.push(e);
    }
    const grain = RESOLUTION[opt.resolution ?? 'high'];
    if (grain) for (const curve of curves.values()) {
      if (curve.cc < 0 || !canVary(curve.cc)) continue;
      const { status } = curve.events[0];
      let last = -1;
      curve.events = fillRamps(curve.events.map((e) => ({ ms: map.ms(e.tick), v: e.data[1] })), curve.shaped).flatMap((p) => {
        const e = p.from >= 0 ? curve.events[p.from] : { tick: Math.round(map.tick(p.ms)), status, data: [curve.cc, Math.round(p.v)], filled: true };
        if (e.filled && (e.tick <= last)) return [];
        e.exact = p.v; last = e.tick;
        return [e];
      });
    }
    const hands = new Map(), deltas = new Map();
    const starts = [...notes].sort((x, y) => x.start - y.start);
    for (const curve of curves.values()) {
      const own = byCh.get(curve.ch) || [];
      const follow = (tick) => {
        if (!own.length) return 0;
        let i = 0, hi = own.length - 1;
        while (i < hi) { const m = (i + hi + 1) >> 1; if (own[m].tick <= tick) i = m; else hi = m - 1; }
        const a = own[i], b = own[i + 1];
        if (!b || tick <= a.tick) return a.offset;
        return a.offset + ((b.offset - a.offset) * (tick - a.tick)) / (b.tick - a.tick);
      };
      if (curve.shaped) {
        if (!hands.has(curve.ch)) hands.set(curve.ch, createHand((seed ^ 0x1b873593) + tr * 97 + curve.ch * 11));
        const pts = curve.events.map((e) => ({ ms: map.ms(e.tick), v: e.exact ?? e.data[1] }));
        const values = shape(pts, c, bias, hands.get(curve.ch), rng((seed ^ 0x5bd1e995) + tr * 977 + curve.ch * 131 + curve.cc * 7919), { ...uneven, rand: rng((seed ^ 0x510e527f) + tr * 977 + curve.ch * 131 + curve.cc * 7919) });
        const dynamic = DYNAMICS.includes(curve.cc), sway = opt.sway && dynamic ? swayOf(curve.ch, pts) : null, depth = 11 * (opt.swayAmount ?? 1) * (curve.cc === 11 ? 0.6 : 1), rests = (dynamic && breaths.get(curve.ch)) || [];
        curve.events.forEach((e, i) => {
          let v = values[i];
          if (v > 0) {
            if (sway) v = addSoft(v, depth * sway(pts[i].ms));
            if (rests.length) v *= dip(rests, pts[i].ms);
            v = clamp(Math.round(v), 1, 127);
          }
          e.data[1] = v;
        });
        // Remember the difference for the velocities (CC1 first, then CC2, then CC11)
        const known = deltas.get(curve.ch);
        if (dynamic && (!known || curve.cc < known.cc)) deltas.set(curve.ch, { cc: curve.cc, ms: pts.map((p) => p.ms), d: pts.map((p, i) => curve.events[i].data[1] - p.v) });
      }
      let last = 0;
      const times = curve.events.map((e) => (last = Math.max(last, Math.round(e.tick + follow(e.tick)), 0)));
      // Whatever was before or on an onset stays before it (backwards, to keep the order)
      let j = starts.length - 1, bound = Infinity;
      for (let i = curve.events.length - 1; i >= 0; i--) {
        const orig = curve.events[i].tick;
        while (j >= 0 && starts[j].start >= orig) j--;
        for (let q = j + 1; q < starts.length && starts[q].start - orig <= song.ppq / 8; q++)
          if (starts[q].ch === curve.ch) bound = Math.min(bound, starts[q].newStart ?? starts[q].start);
        bound = Math.min(bound, times[i]);
        curve.events[i].newTick = bound;
      }
      // Leave out filled points that hardly change the value, points of the file always stay
      let value = -99;
      for (const e of curve.events) {
        e.tick = e.newTick; delete e.newTick; delete e.exact;
        if (e.filled) {
          delete e.filled;
          if (Math.abs(e.data[1] - value) < grain) continue;
          copy.push(e);
        }
        value = e.data[e.data.length - 1];
      }
    }

    for (const [ch, line] of byCh) {
      velTotal += line.reduce((s, o) => s + o.notes.length, 0);
      if (!opt.varyVel) continue;
      const curve = deltas.get(ch);
      let q = 0;
      const curveDelta = (ms) => {
        if (!curve) return 0;
        while (q + 1 < curve.ms.length && curve.ms[q + 1] <= ms) q++;
        return curve.d[q];
      };
      velVaried += varyVelocity(line, { ms: map.ms, near, amount: vc, bias: velBias, legato: !!opt.velLegato, curveDelta, seed: (seed ^ 0x6a09e667) + tr * 977 + ch * 13 });
    }

    // Stable order: note off, then controllers etc., then note on; end of track last
    const rank = (e) => (e.meta === 0x2f ? 3 : e.zero ? 2.5 : isOff(e) ? (e.tick === 0 ? 1 : 0) : isOn(e) ? 2 : 1);
    for (const n of all) if (n.end === n.start) n.off.zero = true;
    const end = copy.reduce((m, e) => Math.max(m, e.tick), 0);
    for (const e of copy) if (e.meta === 0x2f) e.tick = end;
    copy.sort((a, b) => a.tick - b.tick || rank(a) - rank(b));
    for (const e of copy) { delete e.src; delete e.zero; }
    return copy;
  });
  return { format: song.format, ppq: song.ppq, tracks, velocity: { varied: velVaried, total: velTotal } };
}
module.exports = { vary, canVary };

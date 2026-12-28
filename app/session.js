// Loaded files, generated variations and output (no Electron, so it can be tested)
const fs = require('fs'), path = require('path');
const M = require('./midi'), { vary, canVary } = require('./vary'), { fillRamps } = require('./ramps');
const VARIANTS = 4;

function view(song, bpm, keyBelow, keyAbove, ccs, ramps) {
  const map = M.tempoMap(song, bpm), sec = (t) => map.ms(t) / 1000;
  const notes = [], cc = [];
  song.tracks.forEach((events, tr) => {
    for (const n of M.notesOf(events)) if (n.pitch >= keyBelow && n.pitch <= keyAbove) notes.push({ tr, ch: n.ch, p: n.pitch, s: sec(n.start), e: sec(n.end), v: n.vel });
    for (const e of events) if (e.status !== undefined && (e.status & 0xf0) === 0xb0 && ccs.includes(e.data[0]))
      cc.push({ tr, ch: e.status & 15, n: e.data[0], t: sec(e.tick), v: e.data[1] });
  });
  notes.sort((a, b) => a.s - b.s);
  if (!ramps) return { notes, cc };
  // Show and play the original the way the DAW does: with ramps between the points
  const lanes = new Map();
  for (const c of cc) { const k = `${c.tr}:${c.ch}:${c.n}`; if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(c); }
  return { notes, cc: [...lanes.values()].flatMap((l) => fillRamps(l.map((c) => ({ ms: c.t * 1000, v: c.v }))).map((p) => ({ ...l[0], t: p.ms / 1000, v: p.v }))) };
}

function createSession(outDir) {
  let files = [];
  return {
    load(paths) {
      // Do not read back our own output (dropped back into the window)
      paths = paths.filter((p) => path.dirname(path.resolve(p)) !== path.resolve(outDir));
      if (!paths.length) return { changed: false, errors: [], files: files.map((f) => ({ name: f.name, ...f.info })) };
      const errors = [], next = [];
      if (paths.length > 12) errors.push({ code: 'tooMany' });
      for (const p of paths.slice(0, 12)) {
        try {
          if (!/\.midi?$/i.test(p)) throw new Error('notMidi');
          if (fs.statSync(p).size > 5e6) throw new Error('tooBig');
          const song = M.parse(fs.readFileSync(p));
          const events = song.tracks.flat();
          if (!events.some(M.isOn)) throw new Error('noNotes');
          const ccs = {};
          for (const e of events) if (e.status !== undefined && (e.status & 0xf0) === 0xb0 && canVary(e.data[0])) ccs[e.data[0]] = (ccs[e.data[0]] || 0) + 1;
          next.push({ name: path.basename(p).replace(/\.midi?$/i, ''), song, out: [],
            info: { notes: events.filter(M.isOn).length, ccs, hasTempo: events.some((e) => e.meta === 0x51) } });
        } catch (err) { errors.push({ file: path.basename(p), code: err.message }); }
      }
      if (next.length) files = next;
      return { changed: next.length > 0, errors, files: files.map((f) => ({ name: f.name, ...f.info })) };
    },
    generate(opt, seed) {
      const bpm = opt.bpm || 120, keyBelow = opt.keyswitchBelow ?? 24, keyAbove = opt.keyswitchAbove ?? 127, ccs = opt.ccs || [1, 2, 11];
      // Different settings = different file name, files already dragged out never change
      const tag = require('crypto').createHash('sha1').update(JSON.stringify(opt)).digest('hex').slice(0, 5);
      return files.map((f, i) => {
        // Every file gets its own random values, so several doubled parts differ from each other too
        f.out = Array.from({ length: VARIANTS }, (_x, v) => ({
          song: vary(f.song, opt, (seed * 1009 + v * 31 + i * 7919) >>> 0), name: `${f.name}_F${i + 1}_V${v + 1}_${seed}_${tag}.mid`
        }));
        const original = view(f.song, bpm, keyBelow, keyAbove, ccs, opt.resolution !== 'off');
        return { original, velocity: f.out[0].song.velocity, keyswitches: f.info.notes - original.notes.length, variants: f.out.map((o) => view(o.song, bpm, keyBelow, keyAbove, ccs)) };
      });
    },
    // For saving through a dialog: [{ name, data }] of variation v, of file i or of all files
    output(i, v) {
      return (i === null ? files : [files[i]]).map((f) => f?.out[v]).filter(Boolean).map((o) => ({ name: o.name, data: M.write(o.song) }));
    },
    // The file is only written when it is dragged out
    outFile(i, v) {
      const o = files[i]?.out[v];
      if (!o) return null;
      fs.mkdirSync(outDir, { recursive: true });
      const file = path.join(outDir, o.name);
      fs.writeFileSync(file, M.write(o.song));
      return file;
    }
  };
}
module.exports = { createSession };

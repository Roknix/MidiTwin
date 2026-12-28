// Reads and writes standard MIDI files. All events are preserved.
function parse(buf) {
  if (buf.length < 14 || buf.toString('ascii', 0, 4) !== 'MThd') throw new Error('notMidi');
  const song = { format: buf.readUInt16BE(8), ppq: buf.readUInt16BE(12), tracks: [] };
  if (!song.ppq || song.ppq & 0x8000) throw new Error('smpte');
  let p = 8 + buf.readUInt32BE(4);
  while (p + 8 <= buf.length) {
    const id = buf.toString('ascii', p, p + 4), end = p + 8 + buf.readUInt32BE(p + 4);
    p += 8;
    if (end > buf.length) throw new Error('incomplete');
    if (id !== 'MTrk') { p = end; continue; }
    const events = [];
    let status = 0, tick = 0;
    const byte = () => { if (p >= end) throw new Error('damaged'); return buf[p++]; };
    const vlq = () => { let v = 0, b, n = 0; do { b = byte(); v = v * 128 + (b & 127); if (++n > 4) throw new Error('damaged'); } while (b & 128); return v; };
    const take = (n) => { if (p + n > end) throw new Error('damaged'); const s = buf.subarray(p, p + n); p += n; return Array.from(s); };
    while (p < end) {
      tick += vlq();
      let b = byte();
      if (b === 0xff) { const type = byte(); events.push({ tick, meta: type, data: take(vlq()) }); status = 0; continue; }
      if (b === 0xf0 || b === 0xf7) { events.push({ tick, sysex: b, data: take(vlq()) }); status = 0; continue; }
      let d1;
      if (b & 0x80) { if (b >= 0xf0) throw new Error('damaged'); status = b; d1 = byte(); }
      else { if (!status) throw new Error('damaged'); d1 = b; }
      const kind = status & 0xf0;
      events.push({ tick, status, data: kind === 0xc0 || kind === 0xd0 ? [d1] : [d1, byte()] });
    }
    song.tracks.push(events);
    p = end;
  }
  if (!song.tracks.length) throw new Error('noTrack');
  return song;
}

function vlqBytes(v) {
  const out = [v & 127];
  while ((v = Math.floor(v / 128)) > 0) out.unshift((v & 127) | 128);
  return out;
}

function write(song) {
  const head = Buffer.alloc(14);
  head.write('MThd'); head.writeUInt32BE(6, 4); head.writeUInt16BE(song.format, 8);
  head.writeUInt16BE(song.tracks.length, 10); head.writeUInt16BE(song.ppq, 12);
  const chunks = [head];
  for (const events of song.tracks) {
    const bytes = [];
    let last = 0;
    for (const e of events) {
      for (const x of vlqBytes(e.tick - last)) bytes.push(x);
      last = e.tick;
      if (e.meta !== undefined) bytes.push(0xff, e.meta, ...vlqBytes(e.data.length));
      else if (e.sysex !== undefined) bytes.push(e.sysex, ...vlqBytes(e.data.length));
      else bytes.push(e.status);
      for (const x of e.data) bytes.push(x);
    }
    const h = Buffer.alloc(8);
    h.write('MTrk'); h.writeUInt32BE(bytes.length, 4);
    chunks.push(h, Buffer.from(bytes));
  }
  return Buffer.concat(chunks);
}

const isOn = (e) => e.status !== undefined && (e.status & 0xf0) === 0x90 && e.data[1] > 0;
const isOff = (e) => e.status !== undefined && ((e.status & 0xf0) === 0x80 || ((e.status & 0xf0) === 0x90 && e.data[1] === 0));

// Note pairs of a track (FIFO per channel and pitch)
function notesOf(events) {
  const open = new Map(), notes = [];
  for (const e of events) {
    if (!isOn(e) && !isOff(e)) continue;
    const key = (e.status & 15) * 128 + e.data[0];
    if (isOn(e)) {
      const n = { ch: e.status & 15, pitch: e.data[0], vel: e.data[1], start: e.tick, end: null, on: e, off: null };
      notes.push(n);
      if (!open.has(key)) open.set(key, []);
      open.get(key).push(n);
    } else {
      const n = open.get(key)?.shift();
      if (n) { n.end = e.tick; n.off = e; }
    }
  }
  return notes.filter((n) => n.off);
}

// Ticks <-> milliseconds based on tempo events (otherwise fallbackBpm)
function tempoMap(song, fallbackBpm) {
  const changes = song.tracks.flat().filter((e) => e.meta === 0x51 && e.data.length === 3)
    .map((e) => ({ tick: e.tick, us: e.data[0] * 65536 + e.data[1] * 256 + e.data[2] })).sort((a, b) => a.tick - b.tick);
  const segs = [{ tick: 0, ms: 0, us: 60000000 / fallbackBpm }];
  for (const c of changes) {
    const s = segs[segs.length - 1];
    segs.push({ tick: c.tick, ms: s.ms + ((c.tick - s.tick) * s.us) / song.ppq / 1000, us: c.us });
  }
  const find = (key, v) => { let s = segs[0]; for (const x of segs) if (x[key] <= v) s = x; return s; };
  return {
    fromFile: changes.length > 0,
    ms: (tick) => { const s = find('tick', tick); return s.ms + ((tick - s.tick) * s.us) / song.ppq / 1000; },
    tick: (ms) => { const s = find('ms', ms); return s.tick + ((ms - s.ms) * 1000 * song.ppq) / s.us; }
  };
}
module.exports = { parse, write, notesOf, tempoMap, isOn, isOff };

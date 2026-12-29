// Simple string-like preview synth: CC1 (or CC2 if there is no CC1) = brightness and volume, CC11 = volume
const synth = (() => {
  // One audio output for the whole session: Safari only lets a click start a new one, not a slider that restarts playback
  let ctx = null, out = null, voices = new Set(), timer = null, origin = 0, onEnd = null;
  function silence() {
    clearInterval(timer);
    out?.disconnect(); out = null;
    for (const o of voices) o.stop();
    voices = new Set();
  }
  function stop() { silence(); ctx?.suspend().catch(() => {}); const f = onEnd; onEnd = null; if (f) f(); }
  // parts: [{notes, cc, pan}], from: start position in seconds
  function play(parts, from = 0, ended = null) {
    silence(); onEnd = ended;
    ctx ??= new AudioContext();
    ctx.resume().catch(() => {});
    const begin = ctx.currentTime + 0.08, t0 = begin - from, comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination); out = comp;
    const queue = [], buses = new Map();
    const level = Math.min(0.16, 0.3 / Math.sqrt(parts.length));
    parts.forEach((part, pi) => {
      const bus = (tr, ch) => {
        const key = `${pi}:${tr}:${ch}`;
        if (!buses.has(key)) {
          const filter = ctx.createBiquadFilter(), mod = ctx.createGain(), expr = ctx.createGain(), pan = ctx.createStereoPanner();
          filter.type = 'lowpass'; filter.frequency.value = 2200; pan.pan.value = part.pan;
          filter.connect(mod).connect(expr).connect(pan).connect(comp);
          buses.set(key, { filter, mod, expr, seen: new Set() });
        }
        return buses.get(key);
      };
      const main = part.cc.some((c) => c.n === 1) ? 1 : 2;
      // Before the start position only the last value per controller counts
      const early = new Map(), later = [];
      for (const c of part.cc) if (c.n !== main && c.n !== 11) continue; else if (c.t <= from) early.set(`${c.tr}:${c.ch}:${c.n}`, c); else later.push(c);
      for (const c of [...early.values(), ...later]) {
        const b = bus(c.tr, c.ch), x = c.v / 127, at = t0 + c.t;
        // The first value applies immediately, later ones are approached smoothly
        const set = (param, v) => { if (b.seen.has(c.n)) param.setTargetAtTime(v, at, 0.03); else { param.value = v; param.setValueAtTime(v, begin); } };
        if (c.n === main) { set(b.filter.frequency, 400 + 5000 * x * x); set(b.mod.gain, 0.35 + 0.65 * x); } else set(b.expr.gain, x * x);
        b.seen.add(c.n);
      }
      for (const n of part.notes) if (n.e > from) queue.push({ n: { ...n, s: Math.max(n.s, from) }, to: bus(n.tr, n.ch).filter });
    });
    queue.sort((a, b) => a.n.s - b.n.s);
    let i = 0;
    const tick = () => {
      while (i < queue.length && t0 + queue[i].n.s < ctx.currentTime + 0.6) {
        const { n, to } = queue[i++], g = ctx.createGain(), on = t0 + n.s, off = t0 + Math.max(n.e, n.s + 0.05);
        const peak = level * (0.3 + 0.7 * (n.v / 127) ** 1.5), attack = Math.min(0.08, (off - on) / 2);
        g.gain.setValueAtTime(0, on);
        g.gain.linearRampToValueAtTime(peak, on + attack);
        g.gain.setValueAtTime(peak, off);
        g.gain.linearRampToValueAtTime(0, off + 0.12);
        g.connect(to);
        for (const detune of [-7, 7]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** ((n.p - 69) / 12); o.detune.value = detune;
          o.connect(g); o.start(on); o.stop(off + 0.15);
          voices.add(o); o.onended = () => { voices.delete(o); g.disconnect(); };
        }
      }
    };
    origin = t0;
    const end = t0 + Math.max(0, ...queue.map((q) => q.n.e)) + 0.5;
    tick();
    timer = setInterval(() => { if (ctx.currentTime > end) stop(); else tick(); }, 100);
  }
  return { play, stop, position: () => (out ? Math.max(0, ctx.currentTime - origin) : null) };
})();

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(key, def) { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } },
  set(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* still usable without storage */ } }
};

const SOURCE = 'https://github.com/Roknix/MidiTwin';

// ---------- Settings: preset -> amount -> details ----------
const SLIDERS = {
  curveAmount: { def: 100, needs: 'cc', hint: 'hintAmount', text: 'amount' }, noteAmount: { def: 100, needs: 'notes', hint: 'hintAmount', text: 'amount' }, swayAmount: { def: 100, needs: 'cc', text: 'swayAmount' },
  onset: { needs: 'cc', ends: ['earlier', 'later'], hint: 'hintOnset' }, rise: { needs: 'cc', ends: ['slower', 'faster'], hint: 'hintRise' },
  range: { needs: 'cc', ends: ['narrower', 'wider'], hint: 'hintRange' }, level: { needs: 'cc', ends: ['softer', 'louder'], hint: 'hintLevel' },
  unevenness: { def: 100, needs: 'cc', hint: 'hintUnevenness' },
  velAmount: { def: 100, needs: 'vel', hint: 'hintAmount' }, velLevel: { needs: 'vel', ends: ['softer', 'louder'], hint: 'hintVelLevel' },
  noteOnset: { needs: 'notes', ends: ['earlier', 'later'], hint: 'hintNoteOnset' }
};
const SWITCHES = ['varyCC', 'varyNotes', 'varyVel', 'velLegato', 'sway', 'breaths'], NUMBERS = { keyswitchBelow: [0, 127, 24], keyswitchAbove: [0, 127, 127], bpm: [20, 300, 120] };
const NEUTRAL = { group: 'semi', varyCC: true, varyNotes: true, varyVel: false, velLegato: false, velAmount: 100, velLevel: 0, sway: false, breaths: false, curveAmount: 100, noteAmount: 100, swayAmount: 100, unevenness: 100, onset: 0, rise: 0, range: 0, level: 0, noteOnset: 0 };
const BUILTIN = {
  pro: { group: 'pro' }, semi: { group: 'semi' }, amateur: { group: 'amateur' }, soloist: { group: 'soloist' },
  winds: { group: 'semi', breaths: true }, late: { group: 'semi', onset: 0.5, rise: -0.4, level: -0.2, noteOnset: 0.5 }
};
const START = { ...NEUTRAL, strength: 'medium', keyswitchBelow: 24, keyswitchAbove: 127, bpm: 120, resolution: 'high', ccs: [1, 2, 11] };

// Accept stored values only with matching types and limits
function clean(p) {
  const out = {};
  for (const [k, v] of Object.entries(p || {})) {
    if (k in SLIDERS && Number.isFinite(+v)) out[k] = SLIDERS[k].ends ? Math.max(-1, Math.min(1, +v)) : Math.max(0, Math.min(200, +v));
    else if (k in NUMBERS && Number.isFinite(+v)) out[k] = Math.max(NUMBERS[k][0], Math.min(NUMBERS[k][1], Math.round(+v)));
    else if (SWITCHES.includes(k)) out[k] = v === true;
    else if (k === 'ccs' && Array.isArray(v)) out[k] = v.filter((n) => Number.isInteger(n) && n > 0 && n < 120);
    else if (k === 'strength' && ['subtle', 'medium', 'high', 'random'].includes(v)) out[k] = v;
    else if (k === 'resolution' && ['high', 'medium', 'low', 'off'].includes(v)) out[k] = v;
    else if (k === 'group' && ['pro', 'semi', 'amateur', 'soloist'].includes(v)) out[k] = v;
  }
  return out;
}
const last = store.get('last', {});
let S = { ...START, ...clean(last.settings) };
let active = typeof last.active === 'string' ? last.active : 'semi'; // preset key, user presets start with "my:"
const mine = () => store.get('presets', {});
const presetOf = (key) => (key.startsWith('my:') ? (mine()[key.slice(3)] ? { ...NEUTRAL, ...clean(mine()[key.slice(3)]) } : null) : BUILTIN[key] ? { ...NEUTRAL, ...BUILTIN[key] } : null);
const isAdjusted = () => { const p = presetOf(active); return !p || Object.keys(p).some((k) => p[k] !== S[k]); };

function change(patch) { Object.assign(S, patch); afterChange(); }
function choosePreset(key) { const p = presetOf(key); if (!p) return; active = key; change(p); }
function afterChange() { store.set('last', { settings: S, active }); renderPanel(); schedule(); }

const options = () => ({
  strength: S.strength, group: S.group, lockCC: !S.varyCC, lockNotes: !S.varyNotes, curveAmount: S.curveAmount / 100, unevenness: S.unevenness / 100, noteAmount: S.noteAmount / 100,
  onset: S.onset, rise: S.rise, range: S.range, level: S.level, noteOnset: S.noteOnset, sway: S.sway, swayAmount: S.swayAmount / 100, breaths: S.breaths, ccs: S.ccs, resolution: S.resolution,
  varyVel: S.varyVel, velAmount: S.velAmount / 100, velLevel: S.velLevel, velLegato: S.velLegato,
  keyswitchBelow: S.keyswitchBelow, keyswitchAbove: S.keyswitchAbove, bpm: S.bpm
});

// ---------- Results ----------
let files = [], data = null, errors = [], fileIdx = 0, varIdx = 0, mode = 'both', busy = false, dirty = false, timer = null, startAt = 0;
const history = [];
const seed = () => Math.max(1, Math.min(999999, Math.round(+$('seed').value) || 1));

function schedule() { clearTimeout(timer); timer = setTimeout(generate, 80); }
async function generate() {
  clearTimeout(timer);
  if (!files.length) return;
  if (busy) { dirty = true; return; }
  busy = true;
  try {
    do {
      dirty = false;
      const res = await window.api.generate(options(), seed());
      if (res.error) errors = [{ code: 'failed' }]; else data = res.data;
    } while (dirty);
  } finally { busy = false; }
  renderPanel(); render();
  if (playing) startPlay(synth.position() ?? startAt); // already playing: continue at the same position with the new variation
}
function roll() { history.push(seed()); $('seed').value = 1 + Math.floor(Math.random() * 999999); return generate(); }

async function load(paths) { return loaded(await window.api.load(paths)); }
async function loaded(res) {
  errors = res.errors;
  if (!res.changed) return render();
  stopPlay();
  files = res.files; fileIdx = 0; varIdx = 0; data = null; startAt = 0; history.length = 0;
  $('seed').value = 1 + Math.floor(Math.random() * 999999);
  await generate();
}

// ---------- Left side ----------
const noteName = (n) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', lang === 'de' ? 'H' : 'B'][n % 12] + (Math.floor(n / 12) - 2);

for (const box of document.querySelectorAll('[data-slider]')) {
  const id = box.dataset.slider, d = SLIDERS[id];
  box.className = 'sl'; box.dataset.needs = d.needs;
  if (d.hint) box.dataset.hint = d.hint;
  if (d.ends) box.dataset.tendency = '';
  const input = el('input', { type: 'range', id, min: d.ends ? -1 : 0, max: d.ends ? 1 : 200, step: d.ends ? 0.05 : 5 });
  box.append(el('div', { className: 'cap' }, el('span'), el('small', { className: 'dim' })), input);
  box.querySelector('span').dataset.t = d.text || id;
  input.oninput = () => change({ [id]: +input.value });
  input.ondblclick = () => change({ [id]: presetOf(active)?.[id] ?? d.def ?? 0 });
}
for (const id of SWITCHES) $(id).onchange = () => change({ [id]: $(id).checked });
for (const [id, [lo, hi, def]] of Object.entries(NUMBERS)) $(id).onchange = () => change({ [id]: $(id).value === '' ? def : Math.max(lo, Math.min(hi, Math.round(+$(id).value))) });

function segments(box, keys, current, pick) {
  box.replaceChildren(...keys.map((k) => el('button', { textContent: t(k), className: k === current ? 'on' : '', ariaPressed: k === current, onclick: () => pick(k) })));
}

function renderPanel() {
  $('presets').replaceChildren(...Object.keys(BUILTIN).map((k) => {
    const b = el('button', { textContent: t(k), className: k === active ? 'on' : '', ariaPressed: k === active, onclick: () => choosePreset(k) });
    b.dataset.hint = 'hint' + k[0].toUpperCase() + k.slice(1);
    return b;
  }));
  $('mine').replaceChildren(...Object.keys(mine()).sort((a, b) => a.localeCompare(b)).map((n) => {
    const del = el('button', { textContent: '×', onclick: () => { const all = mine(); delete all[n]; store.set('presets', all); if (active === 'my:' + n) active = 'semi'; renderPanel(); } });
    del.dataset.hint = 'del';
    return el('div', {}, el('button', { textContent: n, className: 'my:' + n === active ? 'on' : '', onclick: () => choosePreset('my:' + n) }), del);
  }));
  $('adjusted').style.visibility = isAdjusted() ? 'visible' : 'hidden';
  segments($('strength'), ['subtle', 'medium', 'high', 'random'], S.strength, (k) => change({ strength: k }));
  $('strength').lastChild.dataset.hint = 'hintRandom';
  $('resolution').replaceChildren(...['high', 'medium', 'low', 'off'].map((k) => el('button', { textContent: t('res_' + k), className: k === S.resolution ? 'on' : '', onclick: () => change({ resolution: k }) })));

  for (const id of SWITCHES) $(id).checked = S[id];
  for (const id of Object.keys(NUMBERS)) $(id).value = S[id];
  for (const [id, d] of Object.entries(SLIDERS)) {
    const input = $(id), v = S[id];
    if (+input.value !== v) input.value = v;
    input.previousSibling.lastChild.textContent = !d.ends ? `${v} %` : Math.abs(v) < 0.001 ? t('neutral') : `${Math.round(Math.abs(v) * 100)} % ${t(d.ends[v < 0 ? 0 : 1])}`;
  }
  // Collapsed details reveal whether something inside was changed
  for (const [box, ids] of [['dCurves', ['onset', 'rise', 'range', 'level', 'unevenness']], ['dNotes', ['noteOnset']], ['dVel', ['velLevel', 'velLegato']]]) $(box).querySelector('i').hidden = ids.every((k) => Math.abs(+S[k] - (SLIDERS[k]?.def ?? 0)) < 0.001);
  $('velInfo').textContent = data && S.varyVel ? t('velCount', data[fileIdx].velocity.varied, data[fileIdx].velocity.total) : '';
  const found = [...new Set(files.flatMap((f) => Object.keys(f.ccs).map(Number)))].sort((a, b) => a - b);
  $('ccs').replaceChildren(...(files.length ? found : [1, 2, 11]).map((n) => el('button', { textContent: `CC${n}`, title: ccName(n), className: S.ccs.includes(n) ? 'on' : '',
    onclick: () => change({ ccs: S.ccs.includes(n) ? S.ccs.filter((x) => x !== n) : [...S.ccs, n].sort((a, b) => a - b) }) })));
  $('swayBox').hidden = !S.sway;
  $('belowName').textContent = S.keyswitchBelow === 0 ? t('none') : noteName(S.keyswitchBelow);
  $('aboveName').textContent = S.keyswitchAbove === 127 ? t('none') : noteName(S.keyswitchAbove);
  $('ksFound').textContent = data ? t('ksFound', data[fileIdx].keyswitches) : '';

  const wild = S.strength === 'random';
  for (const e of document.querySelectorAll('[data-needs]')) {
    const need = e.dataset.needs;
    let why = '';
    if (need === 'any' && !S.varyCC && !S.varyNotes && !S.varyVel) why = 'tipBoth';
    if (need === 'cc' && !S.varyCC) why = 'tipCC';
    if (need === 'vel' && !S.varyVel) why = 'tipVel';
    if (need === 'notes' && !S.varyNotes) why = 'tipNotes';
    if (need === 'bpm' && files.length && files.every((f) => f.hasTempo)) why = 'tipBpm';
    if (!why && wild && 'tendency' in e.dataset) why = 'tipWild';
    e.classList.toggle('off', !!why);
    e.dataset.why = why;
    e.querySelectorAll('input,button').forEach((x) => { x.disabled = !!why; });
  }
}

$('reset').onclick = () => { if (!presetOf(active)) active = 'semi'; choosePreset(active); };
$('saveAs').onclick = () => { $('saveAs').hidden = true; $('presetName').hidden = false; $('presetName').focus(); };
const closeSave = () => { $('presetName').value = ''; $('presetName').hidden = true; $('saveAs').hidden = false; };
$('presetName').onkeydown = (e) => {
  if (e.key === 'Escape') closeSave();
  const name = $('presetName').value.trim();
  if (e.key !== 'Enter' || !name) return;
  const p = {};
  for (const k of [...Object.keys(NEUTRAL), 'strength']) p[k] = S[k];
  store.set('presets', { ...mine(), [name]: p });
  active = 'my:' + name; closeSave(); store.set('last', { settings: S, active }); renderPanel();
};
$('presetName').onblur = closeSave;
$('go').onclick = roll;
$('back').onclick = () => { $('seed').value = history.pop(); generate(); };
$('seed').onchange = () => { $('seed').value = seed(); generate(); };

// ---------- Right side ----------
const web = window.api.platform === 'web', canDrag = !web || window.api.canDrag;
function render() {
  const list = errors.map((e) => (e.file ? `${e.file}: ` : '') + t(e.code in TEXT.en ? e.code : 'failed'));
  if (files.length && !S.varyCC && !S.varyNotes && !S.varyVel && !S.breaths) list.push(t('bothOff'));
  const without = files.filter((f) => !S.ccs.some((n) => f.ccs[n])).map((f) => f.name);
  if (without.length && S.varyCC) list.push(t('noCC', without.join(', ')));
  $('msg').textContent = list.join(' · '); $('msg').hidden = !list.length;
  $('empty').hidden = !!data; $('work').hidden = !data; $('replace').hidden = !data;
  $('go').disabled = !files.length; $('back').disabled = !history.length;
  $('play').textContent = t(playing ? 'stop' : 'play');
  segments($('mode'), ['original', 'variant', 'both'], mode, (k) => { mode = k; render(); if (playing) startPlay(synth.position() ?? 0); });
  $('allBox').hidden = files.length < 2; $('saveAll').hidden = files.length < 2;
  $('save').textContent = t('save', varIdx + 1); $('saveAll').textContent = t('saveAll');
  $('files').replaceChildren(...files.map((f, i) => el('button', { textContent: f.name, title: `${t('notesCount', f.notes)} ${Object.entries(f.ccs).map(([n, c]) => ` · CC${n}: ${c}`).join('')}`, className: i === fileIdx ? 'on' : '',
    onclick: () => { fileIdx = i; startAt = 0; stopPlay(); renderPanel(); render(); } })));
  if (!data) return $('cards').replaceChildren();
  if ($('cards').children.length !== 4) buildCards();
  [...$('cards').children].forEach((c, v) => {
    c.classList.toggle('on', v === varIdx);
    c.querySelector('span').textContent = `${t('variation')} ${v + 1}`; c.querySelector('small').textContent = canDrag ? '⇧ ' + t(web ? 'dragHintWeb' : 'dragHint') : '';
    thumb(c.querySelector('canvas'), data[fileIdx].original, data[fileIdx].variants[v]);
  });
  draw();
}

function buildCards() {
  $('cards').replaceChildren(...[0, 1, 2, 3].map((v) => {
    const card = el('div', { className: 'card', draggable: canDrag, tabIndex: 0 }, el('div', { className: 'cap' }, el('span'), el('small')), el('canvas'));
    card.dataset.hint = !canDrag ? 'hintCardClick' : web ? 'hintCardWeb' : 'hintCard';
    const pick = () => { varIdx = v; render(); if (playing && mode !== 'original') startPlay(synth.position() ?? 0); };
    card.onclick = pick;
    card.onkeydown = (e) => { if (e.key === 'Enter') pick(); };
    card.ondragstart = (e) => {
      if (busy || !data) return e.preventDefault();
      varIdx = v; $('tip').hidden = true;
      if (web) return window.api.dragOut(e, fileIdx, v);
      e.preventDefault(); window.api.drag(fileIdx, v);
    };
    return card;
  }));
}

const ccName = (n) => `CC${n}` + ({ 1: ' Modulation', 2: ' Breath', 11: ' Expression' }[n] || '');
const COLORS = ['#f0a546', '#73b8ff'];
function canvas(cv, w, h) {
  const r = window.devicePixelRatio || 1;
  cv.width = Math.round(w * r); cv.height = Math.round(h * r);
  const g = cv.getContext('2d'); g.scale(r, r); g.clearRect(0, 0, w, h);
  return g;
}
function curvesOf(l, num) {
  const m = new Map();
  for (const c of l.cc) if (c.n === num) { const k = `${c.tr}:${c.ch}`; if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
  return [...m.values()];
}
// Dense points as a line, sparse values as steps (the way an instrument holds them)
function trace(g, pts, x, y, endT) {
  g.beginPath();
  pts.forEach((p, i) => { if (!i) return g.moveTo(x(p.t), y(p.v)); if (p.t - pts[i - 1].t > 0.15) g.lineTo(x(p.t), y(pts[i - 1].v)); g.lineTo(x(p.t), y(p.v)); });
  g.lineTo(x(endT), y(pts[pts.length - 1].v)); g.stroke();
}
const lengthOf = (...ls) => Math.max(0.5, ls.reduce((m, l) => l.notes.reduce((q, n) => Math.max(q, n.e), m), 0));

function thumb(cv, orig, vari) {
  const w = cv.clientWidth, h = cv.clientHeight, g = canvas(cv, w, h), num = [1, 2, 11].find((n) => orig.cc.some((c) => c.n === n)) ?? orig.cc[0]?.n, len = lengthOf(orig, vari);
  const ls = [orig, vari];
  if (orig.cc.length) {
    let lo = 127, hi = 0;
    for (const l of ls) for (const c of l.cc) if (c.n === num) { lo = Math.min(lo, c.v); hi = Math.max(hi, c.v); }
    ls.forEach((l, i) => { g.strokeStyle = COLORS[i]; g.globalAlpha = i ? 1 : 0.75; g.lineWidth = i ? 1.8 : 1.3; for (const p of curvesOf(l, num)) trace(g, p, (s) => 2 + (s / len) * (w - 4), (v) => h - 4 - ((v - lo) / Math.max(12, hi - lo)) * (h - 8), len); });
  } else {
    const ps = ls.flatMap((l) => l.notes.map((n) => n.p)), hi = ps.reduce((a, b) => Math.max(a, b), 0), lo = ps.reduce((a, b) => Math.min(a, b), 127);
    ls.forEach((l, i) => { g.fillStyle = COLORS[i]; for (const n of l.notes) g.fillRect(2 + (n.s / len) * (w - 4), 4 + ((hi - n.p) / Math.max(1, hi - lo)) * (h - 14) + i * 3, Math.max(1.5, ((n.e - n.s) / len) * (w - 4) - 1), 2.5); });
  }
}

let geo = { len: 1, w: 1 };
const xOf = (s) => 6 + (s / geo.len) * (geo.w - 12);
function draw() {
  if (!data || $('work').hidden) return;
  const ls = [data[fileIdx].original, data[fileIdx].variants[varIdx]];
  // Only show lanes that contain something
  const lanes = [...new Set(ls[0].cc.map((c) => c.n))].sort((a, b) => a - b).map((n) => [n, ccName(n)]);
  if (S.varyVel) lanes.push(['vel', t('velocity')]);
  lanes.push([0, t('noteLane')]);
  const view = $('view'), H = Math.max(lanes.length * (lanes.length > 3 ? 74 : 36), view.clientHeight - ($('zoom').value > 1 ? 14 : 2)), W = Math.min(14000, Math.round(view.clientWidth * +$('zoom').value)), cv = $('cv');
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const g = canvas(cv, W, H);
  geo = { len: lengthOf(...ls), w: W };
  const h = H / lanes.length;
  lanes.forEach(([num, title], row) => {
    const top = row * h;
    g.globalAlpha = 1;
    if (row) { g.fillStyle = '#2f3544'; g.fillRect(0, top, W, 1); }
    if (num === 'vel') {
      // Stems: thin original, dot for the variation
      const y = (v) => top + h - 6 - (v / 127) * (h - 28);
      ls.forEach((l, i) => { g.fillStyle = COLORS[i]; for (const n of l.notes) { const x = xOf(n.s) + i * 3; g.globalAlpha = 0.55; g.fillRect(x, y(n.v), 1.5, y(0) - y(n.v)); g.globalAlpha = 1; g.fillRect(x - 1.5, y(n.v) - 1.5, 4.5, 3); } });
    } else if (num) {
      const y = (v) => top + h - 8 - (v / 127) * (h - 30);
      g.fillStyle = '#1b1f29'; for (const v of [0, 64, 127]) g.fillRect(0, y(v), W, 1);
      ls.forEach((l, i) => { g.strokeStyle = COLORS[i]; g.lineWidth = i ? 2 : 1.5; g.globalAlpha = i ? 1 : 0.8; for (const p of curvesOf(l, num)) trace(g, p, xOf, y, geo.len); });
    } else {
      const ps = ls.flatMap((l) => l.notes.map((n) => n.p)), hi = ps.reduce((a, b) => Math.max(a, b), 0), lo = ps.reduce((a, b) => Math.min(a, b), 127);
      const step = (h - 32) / (hi - lo + 1), bar = Math.max(1.5, Math.min(12, step) / 2);
      ls.forEach((l, i) => { g.fillStyle = COLORS[i]; g.globalAlpha = i ? 1 : 0.8; for (const n of l.notes) g.fillRect(xOf(n.s), top + 26 + (hi - n.p) * step + i * bar, Math.max(2, xOf(n.e) - xOf(n.s) - 1), bar); });
    }
    g.globalAlpha = 1; g.fillStyle = '#959db0'; g.font = '12px "Segoe UI", system-ui, sans-serif'; g.fillText(title, 8, top + 16);
  });
  placeHead();
}

// ---------- Playback ----------
let playing = false;
function startPlay(from = startAt) {
  if (!data) return;
  if (from >= geo.len - 0.05) from = 0;
  const parts = [];
  for (const d of $('allFiles').checked && files.length > 1 ? data : [data[fileIdx]]) {
    if (mode !== 'variant') parts.push({ ...d.original, pan: mode === 'both' ? -0.6 : 0 });
    if (mode !== 'original') parts.push({ ...d.variants[varIdx], pan: mode === 'both' ? 0.6 : 0 });
  }
  synth.play(parts, from, () => { playing = false; $('play').textContent = t('play'); placeHead(); });
  if (!playing) { playing = true; requestAnimationFrame(follow); }
  $('play').textContent = t('stop');
}
function stopPlay() { synth.stop(); }
const toggle = () => (playing ? stopPlay() : startPlay());
function placeHead() {
  const pos = playing ? synth.position() : startAt, head = $('head');
  head.hidden = !playing && !startAt;
  head.style.left = xOf(Math.min(pos ?? 0, geo.len)) + 'px';
  return xOf(pos ?? 0);
}
function follow() {
  if (!playing) return;
  const x = placeHead(), v = $('view');
  if (+$('zoom').value > 1 && (x > v.scrollLeft + v.clientWidth - 30 || x < v.scrollLeft)) v.scrollLeft = x - 60;
  requestAnimationFrame(follow);
}
$('play').onclick = toggle;
$('allFiles').onchange = () => { if (playing) startPlay(synth.position() ?? 0); };
$('cv').onclick = (e) => { startAt = Math.max(0, Math.min(geo.len, ((e.offsetX - 6) / (geo.w - 12)) * geo.len)); if (startAt < 0.1) startAt = 0; if (playing) startPlay(startAt); else placeHead(); };
$('zoom').oninput = () => { const v = $('view'), mid = (v.scrollLeft + v.clientWidth / 2) / geo.w; draw(); v.scrollLeft = mid * geo.w - v.clientWidth / 2; };
$('view').addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); $('zoom').value = +$('zoom').value * (e.deltaY < 0 ? 1.25 : 0.8); $('zoom').oninput(); }, { passive: false });
window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/^(text|number)$/.test(e.target.type || '') && e.target.tagName !== 'SELECT') { e.preventDefault(); if (data && !e.repeat) toggle(); } });
window.addEventListener('keyup', (e) => { if (e.code === 'Space' && e.target.tagName === 'BUTTON') e.preventDefault(); });
window.addEventListener('resize', () => { if (data) render(); });

// ---------- Files, language, tooltips ----------
const loadList = (list) => { const p = [...list].map((f) => window.api.pathOf(f)).filter(Boolean); if (p.length) load(p); };
window.addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) document.body.classList.add('over'); });
window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('over'); });
window.addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('over'); loadList(e.dataTransfer.files); });
$('browse').onclick = $('replace').onclick = () => $('picker').click();
$('tryExample').onclick = async () => loaded(await window.api.example());
$('picker').onchange = () => { loadList($('picker').files); $('picker').value = ''; };
async function save(button, i) {
  if (busy || !data) return;
  const result = await window.api.save(i, varIdx);
  if (result === 'canceled') return;
  errors = result === 'saved' ? [] : [{ code: 'saveFailed' }];
  render();
  if (result === 'saved') button.textContent = t('saved');
}
$('save').onclick = () => save($('save'), fileIdx);
$('saveAll').onclick = () => save($('saveAll'), null);
if (web) {
  $('webNote').hidden = false; $('source').href = SOURCE; $('version').textContent = window.api.version;
  if (window.api.imprint) { $('imprint').href = window.api.imprint; $('imprintBox').hidden = false; }
} else window.api.onDragFailed(() => { errors = [{ code: 'dragFailed' }]; render(); });

// ---------- Help: stays open next to the controls, so they can be tried while reading ----------
function buildHelp() {
  const part = (x) => {
    if (typeof x === 'string') return [el('p', { textContent: x })];
    if (Array.isArray(x)) return [el('ol', {}, ...x.map((s) => el('li', { textContent: s })))];
    if (x.terms) return [el('dl', {}, ...x.terms.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]))];
    const own = web ? x.web : x.desktop;
    return own ? [el('p', { textContent: own })] : [];
  };
  const open = new Set([...$('helpText').querySelectorAll('details[open]')].map((d) => d.dataset.topic));
  $('helpText').replaceChildren(...HELP[lang].map((h) => {
    const d = el('details', { open: open.has(h.id) }, el('summary', { textContent: h.title }), ...h.body.flatMap(part));
    d.dataset.topic = h.id;
    return d;
  }), el('p', { className: 'dim', style: 'margin-top:16px' }, `MidiTwin ${window.api.version}, `, el('a', { href: SOURCE, target: '_blank', rel: 'noopener', textContent: t('webSource') })));
}
let helpFrom = null;
function showHelp(topic, from) {
  helpFrom = from; $('helpBox').hidden = false; $('tip').hidden = true; document.body.classList.add('helping'); render();
  for (const d of $('helpText').querySelectorAll('details')) { d.open = d.dataset.topic === topic; if (d.open) d.scrollIntoView(); }
  $('helpTitle').focus({ preventScroll: true });
}
function closeHelp() { $('helpBox').hidden = true; document.body.classList.remove('helping'); render(); helpFrom?.focus(); }
$('help').onclick = () => ($('helpBox').hidden ? showHelp('start', $('help')) : closeHelp());
$('helpClose').onclick = closeHelp;
for (const b of document.querySelectorAll('[data-help]')) b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); showHelp(b.dataset.help, b); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('helpBox').hidden && e.target.id !== 'presetName') closeHelp(); });

function setLanguage(l) {
  lang = l === 'de' ? 'de' : 'en';
  $('lang').value = lang; document.documentElement.lang = lang; store.set('lang', lang);
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
  $('presetName').placeholder = t('presetName'); $('back').title = t('back');
  for (const b of document.querySelectorAll('[data-help]')) b.ariaLabel = b.title = t('explain', HELP[lang].find((h) => h.id === b.dataset.help).title);
  buildHelp(); renderPanel(); render();
}
$('lang').onchange = () => setLanguage($('lang').value);

document.addEventListener('mousemove', (e) => {
  const tip = $('tip'), key = e.buttons ? '' : e.target.closest?.('[data-why]:not([data-why=""])')?.dataset.why || e.target.closest?.('[data-hint]')?.dataset.hint;
  tip.hidden = !key;
  if (!key) return;
  tip.textContent = t(key);
  tip.style.left = `${Math.min(window.innerWidth - tip.offsetWidth - 8, e.clientX + 14)}px`;
  tip.style.top = `${Math.min(window.innerHeight - tip.offsetHeight - 8, e.clientY + 18)}px`;
});
document.addEventListener('mouseleave', () => { $('tip').hidden = true; });

setLanguage(store.get('lang', 'en'));

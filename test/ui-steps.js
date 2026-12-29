// Runs inside the app window (started by ui.js) and clicks through the interface
async function selfTest(paths, language, shot) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  const cc = () => JSON.stringify(data[0].variants[0].cc), preset = (i) => $('presets').children[i].click();
  Object.assign(S, START); active = 'semi'; $('dCurves').open = false; afterChange();
  if (shot === 'empty') {
    setLanguage(language); await wait(2200);
    ok(HELP.en.length === HELP.de.length && HELP.en.every((h, i) => h.id === HELP.de[i].id && h.body.length === HELP.de[i].body.length && h.body.every((x, k) => (x.terms || []).length === (HELP.de[i].body[k].terms || []).length)), 'help translation');
    for (const b of document.querySelectorAll('[data-help]')) { b.click(); ok(document.querySelector('#helpText details[open]')?.dataset.topic === b.dataset.help, 'help ' + b.dataset.help); }
    ok(S.varyCC && S.varyNotes && !S.varyVel, 'help does not switch anything'); $('helpClose').click(); ok($('helpBox').hidden, 'help closed');
    ok($('empty').scrollHeight <= $('empty').clientHeight, 'start page fits');
    return bad;
  }
  if (shot === 'help') { await loaded(await window.api.example()); ok(files.length === 1 && files[0].name === 'Example', 'example'); setLanguage(language); showHelp('curves'); await wait(300); return bad; }
  await load(paths); ok(files.length === paths.length, 'load');
  preset(1); $('strength').children[1].click(); await wait(300);
  const first = cc();
  ok($('adjusted').style.visibility === 'hidden', 'fresh preset');
  $('rise').value = -0.8; $('rise').oninput(); await wait(300);
  ok(cc() !== first, 'slider has effect'); ok($('adjusted').style.visibility === 'visible', 'marked as adjusted'); ok(!$('dCurves').querySelector('i').hidden, 'details marker');
  $('reset').click(); await wait(300); ok(cc() === first, 'reset');
  const s0 = seed(); $('go').click(); await wait(300); ok(cc() !== first, 'new variations'); $('back').click(); await wait(300); ok(cc() === first && seed() === s0, 'back');
  $('rise').value = 0.6; $('rise').oninput(); await wait(250); const own = cc();
  $('saveAs').click(); $('presetName').value = 'Test'; $('presetName').onkeydown({ key: 'Enter' }); ok(active === 'my:Test' && !isAdjusted(), 'save preset');
  preset(0); await wait(250); choosePreset('my:Test'); await wait(250); ok(cc() === own, 'user preset');
  $('mine').querySelector('div').lastChild.click(); ok(!Object.keys(mine()).includes('Test'), 'delete preset');
  preset(4); await wait(250); ok(S.breaths, 'winds'); preset(1); await wait(250);
  $('varyNotes').click(); await wait(250); ok(JSON.stringify(data[0].variants[0].notes) === JSON.stringify(data[0].original.notes), 'notes locked'); ok($('noteAmount').disabled, 'greyed out');
  $('varyVel').click(); await wait(250); ok(data[0].velocity.varied > 0 && data[0].velocity.varied < data[0].velocity.total, 'legato left out');
  ok(JSON.stringify(data[2].variants[0].notes.map((n) => n.v)) !== JSON.stringify(data[2].original.notes.map((n) => n.v)), 'velocity varies');
  ok(data[2].original.cc.every((c) => c.n === 2), 'CC2 preselected, CC21 not'); const chip = () => [...$('ccs').children].find((b) => b.textContent === 'CC21');
  chip().click(); await wait(250); ok(data[2].original.cc.some((c) => c.n === 21), 'CC21 selectable'); chip().click(); await wait(250); $('varyVel').click(); await wait(250);
  const points = () => data[0].variants[0].cc.length, fine = points(); $('resolution').children[3].click(); await wait(250); ok(points() < fine, 'resolution'); $('resolution').children[0].click(); await wait(250); ok(points() === fine, 'resolution back');
  $('save').click(); await wait(250); ok($('save').textContent === t('saved'), 'save'); $('saveAll').click(); await wait(1000); ok($('saveAll').textContent === t('saved'), 'save all');
  mode = 'both'; toggle(); await wait(900); const p1 = synth.position(); ok(p1 > 0.4 && p1 < 1.5, 'position ' + p1);
  $('mode').children[1].click(); await wait(200); const p2 = synth.position(); ok(p2 >= p1 && p2 < p1 + 0.8, 'seamless ' + p1 + ' ' + p2);
  $('cards').children[2].click(); $('level').value = 0.5; $('level').oninput(); await wait(400); ok(playing && synth.position() > p2, 'slider during playback');
  toggle(); ok(!playing && synth.position() === null, 'stop');
  startPlay(geo.len - 0.3); await wait(1600); ok(!playing, 'end of playback');
  await load([]); ok(files.length === paths.length, 'empty load keeps files');
  $('mode').children[2].click(); $('varyNotes').click(); preset(1); await wait(250);
  setLanguage(language);
  for (const e of document.querySelectorAll('[data-t],[data-hint]')) for (const k of [e.dataset.t, e.dataset.hint]) if (k) ok(k in TEXT.en && k in TEXT.de, 'text ' + k);
  for (const k of new Set([...Object.keys(TEXT.en), ...Object.keys(TEXT.de)])) ok(k in TEXT.en && k in TEXT.de, 'translation ' + k);
  if (shot === 'small') { $('dFile').open = true; $('dFile').scrollIntoView(); }
  if (shot === 'velocity') { $('varyVel').click(); await wait(250); $('files').children[2].click(); }
  if (shot === 'detail') { $('dCurves').open = true; $('strength').children[2].click(); $('rise').value = -0.5; $('rise').oninput(); $('varyNotes').click(); await wait(300); $('noteAmount').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 120, clientY: $('noteAmount').getBoundingClientRect().top })); }
  await wait(200);
  ok(document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight, 'overflow');
  for (const b of document.querySelectorAll('.seg')) ok(b.scrollWidth <= b.clientWidth + 1, 'row too wide: ' + b.textContent);
  for (const b of document.querySelectorAll('#presets button,.seg button,.card .cap')) ok(b.scrollWidth <= b.clientWidth + 1, 'text too wide: ' + b.textContent);
  return bad;
}

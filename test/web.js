// Tests the finished web app (dist/web/index.html) in real browsers, opened as a file and from a server.
// Usage: node test/web.js chromium firefox webkit   (chrome = installed Google Chrome)
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
const playwright = require('playwright'), { writeDemo } = require('./demo'), M = require('../app/midi'), { createSession } = require('../app/session');
const page0 = path.join(__dirname, '../dist/web/index.html'), out = path.join(__dirname, 'output');
const demo = writeDemo(fs.mkdtempSync(path.join(os.tmpdir(), 'miditwin-demo-'))).map((f) => ({ name: path.basename(f), data: new Uint8Array(fs.readFileSync(f)) }));
const steps = fs.readFileSync(path.join(__dirname, 'ui-steps.js'), 'utf8');
const plain = demo.map((d) => ({ name: d.name, b64: Buffer.from(d.data).toString('base64') }));
const toFiles = `window.demoFiles = ${JSON.stringify(plain)}.map((d) => new File([Uint8Array.from(atob(d.b64), (c) => c.charCodeAt(0))], d.name));`;
let failed = false;
const report = (good, ...text) => { console.log(good ? 'ok' : 'FAIL', ...text); failed ||= !good; };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((_q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(fs.readFileSync(page0)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const reference = createSession(); reference.load(demo);
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['chrome']) {
    const engine = name === 'chrome' ? 'chromium' : name;
    const browser = await playwright[engine].launch({ channel: name === 'chrome' ? 'chrome' : undefined, });
    for (const [kind, url] of [['file', pathToFileURL(page0).href], ['server', `http://127.0.0.1:${server.address().port}/`]]) {
      const context = await browser.newContext({ viewport: { width: 1220, height: 820 }, acceptDownloads: true });
      const page = await context.newPage(), errors = [], requests = [], downloads = [];
      page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && r.url() !== url && !r.url().endsWith('/favicon.ico')) requests.push(r.url()); });
      page.on('download', (d) => downloads.push(d));
      await page.goto(url);
      // The page forbids foreign scripts, so the steps are evaluated by the test driver
      await page.evaluate(`(() => { ${toFiles} })()`);
      await page.evaluate(`window.selfTest = (() => { ${steps}; return selfTest; })()`);
      errors.length = 0;
      // Sound starts with a real click, as browsers demand it
      await page.click('#tryExample'); await page.click('#play'); await page.waitForTimeout(900);
      const heard = await page.evaluate('synth.position()');
      report(heard > 0.3, name, kind, 'plays after a click', heard);
      await page.click('#play');
      await page.evaluate("files = []; data = null; render()");
      for (const [shot, lang, width, height] of [['empty', 'en', 1220, 820], ['main', 'en', 1220, 820], ['detail', 'de', 1220, 820], ['small', 'de', 900, 640], ['help', 'en', 1220, 820]]) {
        await page.setViewportSize({ width, height });
        const problems = await page.evaluate(`selfTest(window.demoFiles, '${lang}', '${shot}')`);
        report(!problems.length, name, kind, shot, problems.join('; '));
        if (kind === 'server') await page.screenshot({ path: path.join(out, `web-${name}-${shot}.png`) });
      }
      const saved = [];
      for (const d of downloads) saved.push([d.suggestedFilename(), new Uint8Array(fs.readFileSync(await d.path()))]);
      report(saved.length >= 4 && saved.every(([f, d]) => f.endsWith('.mid') && M.parse(d).tracks[0].some(M.isOn)), name, kind, 'saved files', saved.length);
      // Same settings and number must give the same MIDI files as in the desktop apps
      let same = 0, total = 0;
      for (const strength of ['subtle', 'medium', 'high', 'random']) for (const group of ['pro', 'amateur']) for (const seed of [1, 77, 4242]) {
        const opt = { strength, group, varyVel: true, sway: true, breaths: true };
        reference.generate(opt, seed);
        const want = reference.output(null, 1).map((o) => Buffer.from(o.data).toString('base64'));
        const got = await page.evaluate(async ([o, s]) => { await window.api.load(window.demoFiles); await window.api.generate(o, s); const r = []; for (let i = 0; i < 3; i++) { let u; window.api.dragOut({ preventDefault() {}, dataTransfer: { setData: (_t, v) => { u = v; } } }, i, 1); r.push(u.split('base64,')[1]); } return r; }, [opt, seed]);
        want.forEach((w, i) => { total++; if (w === got[i]) same++; });
      }
      report(same === total, name, kind, `same result as desktop ${same}/${total}`);
      report(!requests.length, name, kind, 'nothing requested', requests.join(' '));
      report(!errors.length, name, kind, 'no errors', errors.join('; '));
      if (kind === 'server') {
        await page.setViewportSize({ width: 390, height: 844 });
        report(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), name, 'phone width');
        await page.screenshot({ path: path.join(out, `web-${name}-phone.png`) });
      }
      await context.close();
    }
    await browser.close();
  }
  server.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });

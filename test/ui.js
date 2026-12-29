// UI test: starts the real app, runs ui-steps.js in its window and saves screenshots to test/output.
const { app, dialog } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path');
const { writeDemo } = require('./demo');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'miditwin-ui-')));
const files = writeDemo(fs.mkdtempSync(path.join(os.tmpdir(), 'miditwin-demo-')));
const steps = fs.readFileSync(path.join(__dirname, 'ui-steps.js'), 'utf8');
const out = path.join(__dirname, 'output');
// Answers the save dialogs without a person
const saveDir = fs.mkdtempSync(path.join(os.tmpdir(), 'miditwin-save-'));
dialog.showSaveDialog = async (_w, o) => ({ canceled: false, filePath: path.join(saveDir, 'single-' + o.defaultPath) });
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [saveDir] });
const runs = [['empty', 'en', 1220, 820], ['main', 'en', 1220, 820], ['detail', 'de', 1220, 820], ['velocity', 'en', 1220, 820], ['small', 'de', 900, 640], ['help', 'de', 1220, 820]];

app.once('browser-window-created', (_e, win) => {
  const errors = [];
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.once('did-finish-load', async () => {
    let failed = false;
    fs.mkdirSync(out, { recursive: true });
    try {
      await win.webContents.executeJavaScript(steps + '\n;0');
      for (const [name, lang, w, h] of runs) {
        win.setContentSize(w, h);
        await new Promise((r) => setTimeout(r, 300));
        const problems = await win.webContents.executeJavaScript(`selfTest(${JSON.stringify(files)}, '${lang}', '${name}')`);
        await new Promise((r) => setTimeout(r, 400));
        fs.writeFileSync(path.join(out, `${name}.png`), (await win.webContents.capturePage()).toPNG());
        console.log(problems.length ? 'FAIL' : 'ok', name, problems.join('; '));
        failed ||= problems.length > 0;
      }
      const { parse, isOn } = require('../app/midi'), saved = fs.readdirSync(saveDir);
      const good = saved.filter((f) => f.startsWith('single-')).length > 0 && ['Violin', 'Cello', 'Spiccato'].every((n) => saved.some((f) => f.startsWith(n))) && saved.every((f) => parse(fs.readFileSync(path.join(saveDir, f))).tracks[0].some(isOn));
      console.log(good ? 'ok' : 'FAIL', 'saved files', saved.length); failed ||= !good;
    } catch (err) { console.log('FAIL', err.message); failed = true; }
    if (errors.length) console.log('FAIL console:', errors.join('; '));
    app.exit(failed || errors.length ? 1 : 0);
  });
});
require('../app/main.js');

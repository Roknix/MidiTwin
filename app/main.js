// Desktop apps for Windows and macOS (Electron)
const { app, BrowserWindow, dialog, ipcMain, nativeImage, Menu, shell } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os');
const { createSession, MAX_BYTES } = require('./session');
const { example } = require('./example');
const session = createSession(), mac = process.platform === 'darwin';
const outDir = path.join(os.tmpdir(), 'miditwin'); // files being dragged out

function read(file) {
  const name = path.basename(file);
  try {
    if (!/\.midi?$/i.test(name)) return { name, error: 'notMidi' };
    return fs.statSync(file).size > MAX_BYTES ? { name, error: 'tooBig' } : { name, data: fs.readFileSync(file) };
  } catch { return { name, error: 'failed' }; }
}
// Our own output is not read back if it is dropped into the window
ipcMain.handle('load', (_e, paths) => session.load(paths.filter((p) => path.dirname(path.resolve(p)) !== path.resolve(outDir)).slice(0, 13).map(read)));
ipcMain.handle('example', () => session.load([example()]));
ipcMain.handle('generate', (_e, opt, seed) => {
  try { return { data: session.generate(opt, seed) }; } catch (err) { return { error: err.message }; }
});
ipcMain.on('drag', (e, i, v) => {
  const [o] = session.output(i, v), file = o && path.join(outDir, o.name);
  if (!file) return;
  try { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(file, o.data); } catch { return e.sender.send('drag-failed'); }
  e.sender.startDrag({ file, icon: nativeImage.createFromPath(path.join(__dirname, 'drag.png')) });
});
// For DAWs that do not accept dragged files. i = null saves variation v of all files into a folder
ipcMain.handle('save', async (e, i, v) => {
  try {
    const win = BrowserWindow.fromWebContents(e.sender), list = session.output(i, v);
    if (!list.length) return 'failed';
    if (i !== null) {
      const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: list[0].name, filters: [{ name: 'MIDI', extensions: ['mid'] }] });
      if (canceled || !filePath) return 'canceled';
      fs.writeFileSync(filePath, list[0].data);
    } else {
      const { canceled, filePaths } = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
      if (canceled || !filePaths.length) return 'canceled';
      for (const f of list) fs.writeFileSync(path.join(filePaths[0], f.name), f.data);
    }
    return 'saved';
  } catch { return 'failed'; }
});

app.setAppUserModelId('miditwin');
app.whenReady().then(() => {
  // macOS needs a menu for shortcuts such as copy, paste and quit
  Menu.setApplicationMenu(mac ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  const win = new BrowserWindow({
    width: 1220, height: 820, icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'), minWidth: 900, minHeight: 640, backgroundColor: '#12141a', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), additionalArguments: ['--app-version=' + require('./package.json').version] }
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // The only link leads to the project page, it opens in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (url === 'https://github.com/Roknix/MidiTwin') shell.openExternal(url); return { action: 'deny' }; });
  win.loadFile(path.join(__dirname, 'index.html'));
});
app.on('window-all-closed', () => app.quit());

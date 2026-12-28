const { app, BrowserWindow, ipcMain, nativeImage, Menu } = require('electron');
const path = require('path'), os = require('os');
const { createSession } = require('./session');
const session = createSession(path.join(os.tmpdir(), 'miditwin'));

ipcMain.handle('load', (_e, paths) => session.load(paths));
ipcMain.handle('generate', (_e, opt, seed) => {
  try { return { data: session.generate(opt, seed) }; } catch (err) { return { error: err.message }; }
});
ipcMain.on('drag', (e, i, v) => {
  let file = null;
  try { file = session.outFile(i, v); } catch { e.sender.send('drag-failed'); }
  if (file) e.sender.startDrag({ file, icon: nativeImage.createFromPath(path.join(__dirname, 'drag.png')) });
});

app.setAppUserModelId('miditwin');
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1220, height: 820, icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'), minWidth: 900, minHeight: 640, backgroundColor: '#12141a', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'index.html'));
});
app.on('window-all-closed', () => app.quit());

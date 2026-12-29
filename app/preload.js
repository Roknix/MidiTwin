const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('api', {
  platform: 'desktop', version: (process.argv.find((a) => a.startsWith('--app-version=')) || '').slice(14),
  example: () => ipcRenderer.invoke('example'),
  load: (paths) => ipcRenderer.invoke('load', paths),
  pathOf: (file) => webUtils.getPathForFile(file),
  generate: (opt, seed) => ipcRenderer.invoke('generate', opt, seed),
  save: (i, v) => ipcRenderer.invoke('save', i, v),
  drag: (i, v) => ipcRenderer.send('drag', i, v),
  onDragFailed: (fn) => ipcRenderer.on('drag-failed', () => fn())
});

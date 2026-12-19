window.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.electronDesktop = 'true' })
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('jianyingDesktop', {
  pickMedia: () => ipcRenderer.invoke('pick-media'),
  readMediaFiles: (paths) => ipcRenderer.invoke('read-media-files', paths),
  windowControl: (action) => ipcRenderer.send('window-control', action),
  onMenuAction: (callback) => {
    const listener = (_event, action, payload) => callback(action, payload)
    ipcRenderer.on('menu-action', listener)
    return () => ipcRenderer.removeListener('menu-action', listener)
  },
})

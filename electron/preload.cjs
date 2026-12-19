const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('jianyingDesktop', {
  pickMedia: () => ipcRenderer.invoke('pick-media'),
  readMediaFiles: (paths) => ipcRenderer.invoke('read-media-files', paths),
  onMenuAction: (callback) => {
    const listener = (_event, action) => callback(action)
    ipcRenderer.on('menu-action', listener)
    return () => ipcRenderer.removeListener('menu-action', listener)
  },
})

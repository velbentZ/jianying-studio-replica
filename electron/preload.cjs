const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('jianyingDesktop', {
  pickMedia: () => ipcRenderer.invoke('pick-media'),
  onMenuAction: (callback) => {
    const listener = (_event, action) => callback(action)
    ipcRenderer.on('menu-action', listener)
    return () => ipcRenderer.removeListener('menu-action', listener)
  },
})

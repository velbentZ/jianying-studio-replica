const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron')
const path = require('node:path')

const isDev = !app.isPackaged
let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({ width: 1440, height: 920, minWidth: 1180, minHeight: 720, title: '剪映专业版', titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 14 }, backgroundColor: '#17181c', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true } })
  if (isDev) mainWindow.loadURL('http://127.0.0.1:5173')
  else mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  mainWindow.on('closed', () => { mainWindow = null })
}

function buildMenu() {
  const template = [
    { label: '剪映专业版', submenu: [{ role: 'about', label: '关于剪映专业版' }, { type: 'separator' }, { role: 'quit', label: '退出剪映专业版' }] },
    { label: '文件', submenu: [{ label: '新建项目', accelerator: 'CmdOrCtrl+N', click: () => mainWindow?.webContents.send('menu-action', 'new-project') }, { label: '打开项目…', accelerator: 'CmdOrCtrl+O', click: () => mainWindow?.webContents.send('menu-action', 'open-project') }, { type: 'separator' }, { label: '导出视频…', accelerator: 'CmdOrCtrl+E', click: () => mainWindow?.webContents.send('menu-action', 'export') }] },
    { label: '编辑', submenu: [{ role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' }, { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' }] },
    { label: '视图', submenu: [{ role: 'toggleDevTools', label: '开发者工具' }, { role: 'reload', label: '重新加载' }, { role: 'togglefullscreen', label: '全屏' }] },
    { label: '窗口', submenu: [{ role: 'minimize', label: '最小化' }, { role: 'zoom', label: '缩放' }] },
    { label: '帮助', submenu: [{ label: '剪映专业版帮助' }] },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

app.whenReady().then(() => {
  ipcMain.handle('pick-media', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openFile', 'multiSelections'], filters: [{ name: '媒体文件', extensions: ['mp4', 'mov', 'webm', 'm4v', 'mp3', 'wav', 'png', 'jpg', 'jpeg'] }] })
    return result.canceled ? [] : result.filePaths
  })
  buildMenu(); createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })

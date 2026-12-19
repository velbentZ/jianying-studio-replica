const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron')
const path = require('node:path')
const fs = require('node:fs/promises')

const isDev = !app.isPackaged
let mainWindow

function sendMenuAction(action) {
  mainWindow?.webContents.send('menu-action', action)
}

async function sendHistoryAction(action) {
  if (!mainWindow || mainWindow.isDestroyed()) return
  try {
    const editingText = await mainWindow.webContents.executeJavaScript(`(() => { const element = document.activeElement; if (!element) return false; if (element.isContentEditable || element.tagName === 'TEXTAREA') return true; if (element.tagName === 'INPUT') { const type = String(element.type || 'text').toLowerCase(); return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color'].includes(type); } return false; })()`, true)
    if (editingText) {
      await mainWindow.webContents.executeJavaScript(`document.execCommand(${JSON.stringify(action)})`, true)
      return
    }
  } catch {
    // If the focused frame cannot be queried, preserve the project shortcut.
  }
  sendMenuAction(action === 'undo' ? 'undo' : 'redo')
}

function createWindow() {
  mainWindow = new BrowserWindow({ width: 1440, height: 920, minWidth: 1180, minHeight: 720, title: '剪映专业版', titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 8 }, backgroundColor: '#17181c', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true } })
  if (isDev) mainWindow.loadURL('http://127.0.0.1:5173')
  else mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  mainWindow.on('closed', () => { mainWindow = null })
}

function buildMenu() {
  const template = [
    { label: '剪映专业版', submenu: [{ role: 'about', label: '关于剪映专业版' }, { type: 'separator' }, { role: 'quit', label: '退出剪映专业版' }] },
    { label: '文件', submenu: [{ label: '新建项目', accelerator: 'CmdOrCtrl+N', click: () => sendMenuAction('new-project') }, { label: '打开项目…', accelerator: 'CmdOrCtrl+O', click: async () => { const result = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'], filters: [{ name: '剪映项目', extensions: ['json'] }] }); if (!result.canceled && result.filePaths[0]) { const data = await fs.readFile(result.filePaths[0], 'utf8'); mainWindow?.webContents.send('menu-action', 'open-project', { path: result.filePaths[0], data }) } } }, { label: '保存项目…', accelerator: 'CmdOrCtrl+S', click: () => sendMenuAction('save-project') }, { type: 'separator' }, { label: '导出视频…', accelerator: 'CmdOrCtrl+E', click: () => sendMenuAction('export') }] },
    { label: '编辑', submenu: [{ label: '撤销', accelerator: 'CmdOrCtrl+Z', click: () => void sendHistoryAction('undo') }, { label: '重做', accelerator: 'Shift+CmdOrCtrl+Z', click: () => void sendHistoryAction('redo') }, { type: 'separator' }, { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' }] },
    { label: '视图', submenu: [{ role: 'toggleDevTools', label: '开发者工具' }, { role: 'reload', label: '重新加载' }, { role: 'togglefullscreen', label: '全屏' }] },
    { label: '窗口', submenu: [{ role: 'minimize', label: '最小化' }, { role: 'zoom', label: '缩放' }] },
    { label: '帮助', submenu: [{ label: '剪映专业版帮助', click: () => mainWindow?.webContents.send('menu-action', 'help') }] },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

app.whenReady().then(() => {
  ipcMain.on('window-control', (event, action) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window) return
    if (action === 'close') window.close()
    if (action === 'minimize') window.minimize()
    if (action === 'maximize') window.isMaximized() ? window.unmaximize() : window.maximize()
  })
  ipcMain.handle('pick-media', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openFile', 'multiSelections'], filters: [{ name: '媒体文件', extensions: ['mp4', 'mov', 'webm', 'm4v', 'mp3', 'wav', 'png', 'jpg', 'jpeg'] }] })
    return result.canceled ? [] : result.filePaths
  })
  ipcMain.handle('read-media-files', async (_event, paths) => {
    const list = Array.isArray(paths) ? paths.filter((item) => typeof item === 'string') : []
    const mimeByExtension = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/x-m4v', mp3: 'audio/mpeg', wav: 'audio/wav', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }
    return Promise.all(list.map(async (filePath) => {
      const [buffer, stat] = await Promise.all([fs.readFile(filePath), fs.stat(filePath)])
      const name = path.basename(filePath)
      const extension = path.extname(name).slice(1).toLowerCase()
      return { name, type: mimeByExtension[extension] || 'application/octet-stream', size: stat.size, data: buffer.toString('base64') }
    }))
  })
  buildMenu(); createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })

const {app, BrowserWindow, shell} = require('electron');

const APP_URL =
  process.env.LIBRO_OBRA_URL ||
  'https://ais-pre-ukpfqcpao6gpagt4b4ehyv-162950379372.us-east1.run.app';

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'LIBRO DE OBRA',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Open Google OAuth popups in system browser when required
  win.webContents.setWindowOpenHandler(({url}) => {
    if (
      url.includes('accounts.google.com') ||
      url.includes('firebaseapp.com') ||
      url.includes('googleapis.com')
    ) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
        },
      };
    }
    shell.openExternal(url);
    return {action: 'deny'};
  });

  win.loadURL(APP_URL);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

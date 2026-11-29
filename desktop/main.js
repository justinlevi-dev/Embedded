'use strict';
/**
 * Embedded — Windows desktop shell.
 *
 * Loads the same app/index.html that ships on iOS and runs in the browser.
 * Its jobs are the ones a browser tab can't do:
 *   - be a real installed application with its own window, icon and uninstaller
 *   - keep folder-sync permission across restarts (no "Reconnect" click)
 *   - check GitHub Releases for versioned updates
 */
const { app, BrowserWindow, shell, session, Menu, dialog, nativeTheme, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const isDev = !app.isPackaged;
// In a packaged build the web app is copied in as an extra resource (see package.json → build.extraResources).
const APP_DIR = isDev ? path.join(__dirname, '..', 'app') : path.join(process.resourcesPath, 'app');
const INDEX = path.join(APP_DIR, 'index.html');
const BG = '#050609';

// ---------- window bounds, remembered between runs ----------
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    if (Number.isFinite(b.width) && Number.isFinite(b.height)) return b;
  } catch { /* first run, or unreadable — fall through to defaults */ }
  return { width: 1280, height: 860 };
}
function saveBounds(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const b = win.getNormalBounds ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() }));
  } catch { /* not worth bothering the user about */ }
}

let mainWindow = null;

function createWindow() {
  const saved = loadBounds();
  mainWindow = new BrowserWindow({
    ...saved,
    minWidth: 420,
    minHeight: 520,
    backgroundColor: BG,          // no white flash before the page paints
    autoHideMenuBar: true,        // the app has its own top bar
    show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    title: 'Embedded',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      preload: path.join(__dirname, 'preload.js'),
      // read back in preload.js, so the page can label the menu item with the version
      additionalArguments: ['--app-version=' + app.getVersion()],
    },
  });

  if (saved.maximized) mainWindow.maximize();
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', () => saveBounds(mainWindow));
  mainWindow.on('closed', () => { mainWindow = null; });

  // Links to the web open in the real browser, never inside the app shell.
  const external = url => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  };
  mainWindow.webContents.setWindowOpenHandler(({ url }) => external(url));
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); external(url); }
  });

  mainWindow.loadFile(INDEX);
}

// ---------- permissions ----------
// The folder-sync feature uses the File System Access API. In a browser the grant is
// per-session, which is why the web version asks you to click "Reconnect" after a
// restart. This is our own bundled page, so we can grant it outright and skip that.
function wirePermissions() {
  const ses = session.defaultSession;
  const ALLOWED = new Set(['fileSystem', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock']);
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(ALLOWED.has(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => ALLOWED.has(permission));
}

// ---------- updates ----------
// electron-updater reads the feed published by electron-builder to GitHub Releases.
// It downloads in the background and installs on the next launch.
let updater = null;          // the module, resolved once
let updaterReady = false;    // handlers attached?
let interactiveCheck = false;

function getUpdater() {
  if (updater !== null) return updater;
  try { updater = require('electron-updater').autoUpdater; }
  catch { updater = false; return false; }

  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;

  // An EventEmitter with no 'error' listener throws when it emits one, so this
  // handler is attached unconditionally and before any check runs.
  updater.on('error', err => {
    if (interactiveCheck && mainWindow && !mainWindow.isDestroyed()) {
      dialog.showMessageBox(mainWindow, {
        type: 'error',
        title: 'Update check failed',
        message: 'Could not check for updates.',
        detail: String(err && err.message ? err.message : err),
      });
    }
    interactiveCheck = false;   // offline, or no release published yet — not worth nagging
  });

  updater.on('update-not-available', () => {
    if (interactiveCheck && mainWindow && !mainWindow.isDestroyed()) {
      dialog.showMessageBox(mainWindow, {
        title: 'No update available',
        message: `Embedded ${app.getVersion()} is the latest version.`,
      });
    }
    interactiveCheck = false;
  });

  updater.on('update-downloaded', info => {
    interactiveCheck = false;
    if (!mainWindow || mainWindow.isDestroyed()) return;
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      title: 'Update ready',
      message: `Embedded ${info.version} is ready to install.`,
      detail: 'Your boards are untouched by updating.',
    }).then(({ response }) => { if (response === 0) updater.quitAndInstall(); });
  });

  updaterReady = true;
  return updater;
}

function checkForUpdates({ interactive = false } = {}) {
  const up = getUpdater();
  if (!up || !updaterReady) {
    if (interactive) dialog.showMessageBox({ message: 'Update support is not available in this build.' });
    return;
  }
  if (isDev) {
    if (interactive) dialog.showMessageBox({ message: 'Updates are disabled while running from source.' });
    return;
  }
  interactiveCheck = interactive;
  up.checkForUpdates().catch(() => { /* handled by the 'error' listener above */ });
}

function buildMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        { role: 'reload' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' }, { role: 'togglefullscreen' },
        { type: 'separator' }, { role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Check for Updates…', click: () => checkForUpdates({ interactive: true }) },
        {
          label: 'Project page',
          click: () => shell.openExternal('https://github.com/justinlevi-dev/Embedded'),
        },
        { type: 'separator' },
        {
          label: 'About Embedded',
          click: () => dialog.showMessageBox(mainWindow, {
            title: 'About Embedded',
            message: `Embedded ${app.getVersion()}`,
            detail: 'A neon mind map for planning software.\nYour data stays on this device.',
          }),
        },
      ],
    },
  ]));
}

// Only one copy of the app may run; a second launch focuses the first.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    nativeTheme.themeSource = 'dark';
    // The page's own "..." menu offers this, since the native menu bar is hidden.
    ipcMain.on('embedded:check-updates', () => checkForUpdates({ interactive: true }));
    wirePermissions();
    buildMenu();
    createWindow();
    checkForUpdates();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => app.quit());
}

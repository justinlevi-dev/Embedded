'use strict';
/**
 * Bridges a tiny desktop-only surface into the page.
 *
 * The page is shared with iOS and the browser, so everything here is behind
 * `window.EmbeddedDesktop`, which only exists in the Electron shell. The page
 * checks for it before showing desktop-only menu items.
 */
const { contextBridge, ipcRenderer } = require('electron');

const flag = '--app-version=';
const arg = process.argv.find(a => a.startsWith(flag));

contextBridge.exposeInMainWorld('EmbeddedDesktop', {
  version: arg ? arg.slice(flag.length) : '',
  checkForUpdates: () => ipcRenderer.send('embedded:check-updates'),
});

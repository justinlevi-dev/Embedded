/* The dock is the only way to add, connect, undo or act on a selection by
   touch, and it used to be wider than every iPhone it shipped on: centred at
   448px, it hung off both edges of a 375-402pt screen and cut Undo and the
   actions button in half. Each button has to be wholly on screen at every
   width the app supports. */
const { app, BrowserWindow, session } = require('electron');
const INDEX = 'C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

/* Points, not pixels. 375 is the narrowest phone iOS 16 runs on (SE, mini). */
const WIDTHS = [
  { w: 375, h: 667, name: 'iPhone SE' },
  { w: 390, h: 844, name: 'iPhone 14' },
  { w: 402, h: 874, name: 'iPhone 16 Pro' },
  { w: 440, h: 956, name: 'iPhone 16 Pro Max' },
  { w: 820, h: 1180, name: 'iPad' },
];

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1100, height: 900, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false, session: session.fromPartition('d-' + Date.now()) } });
  await win.loadFile(INDEX); await sleep(2200);
  const dbg = win.webContents.debugger; dbg.attach('1.3');

  for (const d of WIDTHS) {
    await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width: d.w, height: d.h, deviceScaleFactor: 2, mobile: d.w < 700 });
    await sleep(350);
    const m = await win.webContents.executeJavaScript(`(() => {
      const vw = document.documentElement.clientWidth;
      const dock = document.getElementById('dock').getBoundingClientRect();
      const btns = [...document.querySelectorAll('#dock button')].map(b => {
        const r = b.getBoundingClientRect();
        return { title: b.title, left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) };
      });
      return { vw, dockL: Math.round(dock.left), dockR: Math.round(dock.right), btns };
    })()`);
    const off = m.btns.filter(b => b.left < 0 || b.right > m.vw);
    const small = m.btns.filter(b => b.w < 34 || b.h < 40);
    console.log('--- ' + d.name + ' (' + d.w + 'pt): dock ' + m.dockL + '..' + m.dockR + ', buttons ' + Math.min(...m.btns.map(b => b.w)) + '-' + Math.max(...m.btns.map(b => b.w)) + 'pt wide ---');
    ok('the dock is inside the screen', m.dockL >= 0 && m.dockR <= m.vw, m.dockL + '..' + m.dockR + ' of ' + m.vw);
    ok('every button is wholly on screen', off.length === 0, off.map(b => b.title).join(', '));
    ok('and still big enough to hit', small.length === 0, small.map(b => b.title + ' ' + b.w + 'x' + b.h).join(', '));
  }
  dbg.detach();
  console.log('');
  console.log(pass + ' passed, ' + fail + ' failed');
  app.exit(fail ? 1 : 0);
});

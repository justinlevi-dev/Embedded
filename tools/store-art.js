// Renders the two App Store "creative assets" (iOS 27 and later) from the real app.
//
//   cd desktop && ./node_modules/.bin/electron ../tools/store-art.js
//   python ../tools/store-art-check.py        (strips alpha, verifies, draws safe-area proofs)
//
// Apple's specification, read from
// developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/
// on 2026-11-29:
//   Product page header  3840 x 1646 (21:9)  PNG   safe area 1646 x 661  at (1097, 493)
//   Search results       3840 x 2560 (3:2)   PNG/JPEG  safe area 2168 x 1030 at (836, 765)
//   No alpha channel in either.
// Both are the app's own canvas drawing the demo board, so they show nothing the
// build does not do (guideline 2.3).
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const ROOT  = path.join(__dirname, '..');
const INDEX = path.join(ROOT, 'app', 'index.html');
const DATA  = path.join(__dirname, 'demo-board.json');
const OUT   = path.join(ROOT, 'store-art');

const ASSETS = [
  { name:'header', W:3840, H:1646, css:[1920, 823], dpr:2,
    safe:{ x:1097, y:493, w:1646, h:661 },
    chrome:false, mapW: Number(process.env.HEADER_MAPW || 2700), mapCy: 823, headline:null },
  { name:'search', W:3840, H:2560, css:[1536, 1024], dpr:2.5,
    safe:{ x:836, y:765, w:2168, h:1030 },
    chrome:true, mapW: Number(process.env.SEARCH_MAPW || 2150), mapCy: Number(process.env.SEARCH_MAPCY || 1452),
    headline:{ text:'Mind maps <b>your AI</b> can read', top:812, size:150 } },
];

const sleep = ms => new Promise(r=>setTimeout(r,ms));
fs.mkdirSync(OUT, { recursive:true });

app.whenReady().then(() => main().catch(e => { console.log('FAILED:', e && e.message || e); app.exit(1); }));
async function main() {
  const part = session.fromPartition('art-'+Date.now());
  const win = new BrowserWindow({ show:false, width:1200, height:900,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, sandbox:false, session:part } });
  // same iOS stand-in as tools/screenshots.js, so every string is the iOS one
  const SHIM = '<body><script>window.webkit={messageHandlers:{embedded:{postMessage(){}}}};</script>';
  const src = fs.readFileSync(INDEX,'utf8');
  if (!src.includes('<body>')) throw new Error('index.html has no bare <body> to shim');
  const COPY = path.join(path.dirname(INDEX), '.store-art.html');
  fs.writeFileSync(COPY, src.replace('<body>', SHIM), 'utf8');
  process.on('exit', () => { try { fs.unlinkSync(COPY); } catch (e) {} });
  await win.loadFile(COPY);
  await sleep(2200);
  const run = js => win.webContents.executeJavaScript(js);
  if (!await run('NATIVE===true && window.__embBooted===true')) throw new Error('the app did not boot');

  await run(`(() => {
    mergeIncoming(JSON.parse(${JSON.stringify(fs.readFileSync(DATA,'utf8'))}));
    S.boards = S.boards.filter(b=>b.name==='Habit Tracker'); S.current = S.boards[0].id;
    S.prefs.neon = true; S.prefs.glow = 0.85; S.prefs.ambience = 0.75;
    applyPrefs(); save(false,false); renderAll();
    const st = document.createElement('style'); st.id='artStyle'; document.head.appendChild(st);
    const hd = document.createElement('div'); hd.id='artHead'; document.body.appendChild(hd);
  })()`);

  const dbg = win.webContents.debugger; dbg.attach('1.3');
  for (const a of ASSETS) {
    await dbg.sendCommand('Emulation.setDeviceMetricsOverride',
      { width:a.css[0], height:a.css[1], deviceScaleFactor:a.dpr, mobile:false });
    await sleep(500);
    const info = await run(`(() => {
      const A = ${JSON.stringify(a)}, d = A.dpr;
      closeAll(); toggleOutline(false); select(null); multi.clear();
      // Do not freeze the aurora to make runs repeatable: a hidden window that
      // stops animating stops producing frames, and Page.captureScreenshot then
      // waits for one forever.
      artStyle.textContent = '#toast,#empty{display:none!important}' +
        (A.chrome ? '' : '#topbar,#dock,#zoomCtl,#chips,#searchBar{display:none!important}') +
        '#artHead{position:fixed;z-index:50;pointer-events:none;text-align:center;white-space:nowrap;' +
        'font-weight:750;letter-spacing:-.015em;color:#F4F7FF;text-shadow:0 0 28px rgba(0,229,255,.28)}' +
        '#artHead b{font-weight:inherit;background:linear-gradient(90deg,#00E5FF,#9D4DFF 60%,#FF2BD6);' +
        '-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none}';
      const H = A.headline;
      artHead.innerHTML = H ? H.text : '';
      if (H) Object.assign(artHead.style, { left:A.safe.x/d+'px', width:A.safe.w/d+'px', top:H.top/d+'px',
        fontSize:H.size/d+'px', lineHeight:'1.1', display:'block' }); else artHead.style.display='none';
      fit();
      // scale and place the whole map: its width becomes mapW device px, its
      // centre lands on the canvas centre line at mapCy
      const rs = [...document.querySelectorAll('#nodeLayer > *')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
      const L=Math.min(...rs.map(r=>r.left)), R=Math.max(...rs.map(r=>r.right)),
            T=Math.min(...rs.map(r=>r.top)),  B=Math.max(...rs.map(r=>r.bottom));
      const v = board().view, o = viewport.getBoundingClientRect();
      const f = (A.mapW/d) / (R-L), cx=(L+R)/2, cy=(T+B)/2, tx=A.W/d/2, ty=A.mapCy/d;
      v.x = tx - o.left - (cx - o.left - v.x)*f;
      v.y = ty - o.top  - (cy - o.top  - v.y)*f;
      v.k *= f; applyView();
      const hr = H ? artHead.firstChild && (()=>{ const r=document.createRange(); r.selectNodeContents(artHead); return r.getBoundingClientRect(); })() : null;
      return { k:+v.k.toFixed(3), mapPx:[Math.round(A.mapW), Math.round((B-T)*f*d)],
               mapTop:Math.round((ty-(B-T)*f/2)*d), mapBottom:Math.round((ty+(B-T)*f/2)*d),
               head: hr ? [Math.round(hr.left*d), Math.round(hr.top*d), Math.round(hr.right*d), Math.round(hr.bottom*d)] : null };
    })()`);
    await sleep(1200);
    const shot = await dbg.sendCommand('Page.captureScreenshot', { format:'png' });
    const file = path.join(OUT, `${a.name}-raw.png`);
    fs.writeFileSync(file, Buffer.from(shot.data,'base64'));
    const buf = fs.readFileSync(file);
    console.log(a.name, buf.readUInt32BE(16)+'x'+buf.readUInt32BE(20), JSON.stringify(info));
  }
  dbg.detach();
  app.exit(0);
}

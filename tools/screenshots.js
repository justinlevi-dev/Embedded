// Generates App Store screenshots at exactly the pixel sizes Apple requires.
//
//   cd desktop && ./node_modules/.bin/electron ../tools/screenshots.js
//
// It renders the real app through Chrome DevTools Protocol with an explicit
// deviceScaleFactor, so the output is the required resolution rather than
// something scaled afterwards. Board content comes from tools/demo-board.json,
// which tools/demo-board.mjs builds through the MCP server.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const ROOT  = path.join(__dirname, '..');
const INDEX = path.join(ROOT, 'app', 'index.html');
const DATA  = path.join(__dirname, 'demo-board.json');
const OUT   = path.join(ROOT, 'store-screenshots');

// Apple's required store sizes
const DEVICES = [
  // Apple accepts iPad screenshots in landscape, which suits a wide mind map far
  // better than portrait, where fit() shrinks it to a band in the middle.
  { name:'ipad-13',   w:1376, h:1032, dpr:2, boost:1.00, label:'iPad 13" landscape (2752x2064)' },
  // App Store Connect's iPhone slot is now "iPhone with Dynamic Island (medium
  // display)" and the page itself lists what it takes: 1179x2556 or 1206x2622.
  // The old 6.5"/6.7"/6.9" sizes (1242x2688 ... 1320x2868) are all refused.
  { name:'iphone-dyn-1206', w:402, h:874, dpr:3, boost:1.65, centre:'iOS app', label:'iPhone Dynamic Island (1206x2622)' },
  { name:'iphone-dyn-1179', w:393, h:852, dpr:3, boost:1.65, centre:'iOS app', label:'iPhone Dynamic Island (1179x2556)' },
];

// zoom about the viewport centre, which fit() has already put the content at
const CENTRE = `function centreRoot(t){ if(!t) return; const n=S.boards[0].nodes.find(x=>x.title===t)||S.boards[0].nodes.find(x=>!x.parent); if(n) centerOn(n.id); }`;
const FRAME = `function frame(f){ if(!f||f===1) return; const v=board().view,
  W=viewport.clientWidth, H=(viewport.clientHeight-70)/2;
  v.x = W/2 - (W/2 - v.x)*f; v.y = H - (H - v.y)*f; v.k *= f; applyView(); }`;

const SHOTS = [
  { id:'1-map',     setup:`fit(); select(null); frame(BOOST); centreRoot(CENTRE_ON);` },
  { id:'2-details', setup:`fit(); frame(BOOST); centreRoot(CENTRE_ON); const n=S.boards[0].nodes.find(x=>x.title==='Conflict resolution'); selectOnly(n.id); openNode(n.id);` },
  { id:'3-outline', setup:`fit(); select(null); frame(BOOST); centreRoot(CENTRE_ON); toggleOutline(true);` },
  { id:'4-ai',      setup:`fit(); select(null); frame(BOOST); centreRoot(CENTRE_ON); toggleMenu('#shareMenu',buildShareMenu);` },
];

const sleep = ms => new Promise(r=>setTimeout(r,ms));

fs.mkdirSync(OUT, { recursive: true });

app.whenReady().then(async () => {
  const part = session.fromPartition('shot-'+Date.now());
  const win = new BrowserWindow({ show:false, width:1100, height:1400,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, sandbox:false, session:part } });
  /* These are iPhone and iPad screenshots, so the page has to believe it is in
     the iOS shell: several strings differ there (the sync note names only the
     providers iOS can actually pick), and a store screenshot showing text the
     iOS build never displays is exactly what guideline 2.3 is about. The shim
     is the same message handler the Swift side registers, swallowing what it
     is sent. The copy sits beside index.html and is removed on exit. */
  const SHIM = '<body><script>window.webkit={messageHandlers:{embedded:{postMessage(){}}}};</script>';
  const src = fs.readFileSync(INDEX,'utf8');
  if (!src.includes('<body>')) throw new Error('index.html has no bare <body> to shim');
  const IOS = path.join(path.dirname(INDEX), '.ios-shots.html');
  fs.writeFileSync(IOS, src.replace('<body>', SHIM), 'utf8');
  process.on('exit', () => { try { fs.unlinkSync(IOS); } catch (e) {} });
  await win.loadFile(IOS);
  await sleep(2200);
  if (!await win.webContents.executeJavaScript('NATIVE===true && window.__embBooted===true'))
    throw new Error('the iOS stand-in did not boot as native');

  const run = js => win.webContents.executeJavaScript(js);
  const data = fs.readFileSync(DATA,'utf8');

  // load the demo board through the app's own merge path
  const loaded = await run(`(() => {
    const d = ${JSON.stringify(data)};
    const ok = mergeIncoming(JSON.parse(d));
    S.current = S.boards.find(b=>b.name==='Habit Tracker')?.id || S.current;
    S.boards = S.boards.filter(b=>b.name==='Habit Tracker');
    S.current = S.boards[0].id;
    S.prefs.neon = true; S.prefs.glow = 0.85; S.prefs.ambience = 0.75;
    applyPrefs(); save(false,false); renderAll();
    return { merged: ok, board: S.boards[0].name, topics: S.boards[0].nodes.length };
  })()`);
  console.log('loaded:', JSON.stringify(loaded));

  const dbg = win.webContents.debugger;
  dbg.attach('1.3');

  for (const d of DEVICES) {
    for (const s of SHOTS) {
      await dbg.sendCommand('Emulation.setDeviceMetricsOverride',
        { width:d.w, height:d.h, deviceScaleFactor:d.dpr, mobile:d.dpr>2 });
      await sleep(450);
      // closeAll() does not cover the outline panel, so an outline shot would leak
      // into every shot after it. Reset everything explicitly.
      await run(`(() => { closeAll(); toggleOutline(false); select(null); multi.clear(); })()`).catch(e=>console.log('  reset warn', e.message));
      await sleep(200);
      await run(`(() => { const BOOST=${d.boost}, CENTRE_ON=${JSON.stringify(d.centre||null)}; ${FRAME}; ${CENTRE}; ${s.setup} })()`).catch(e=>console.log('  setup warn', s.id, e.message));
      await sleep(900);
      const shot = await dbg.sendCommand('Page.captureScreenshot', { format:'png' });
      const file = path.join(OUT, `${d.name}-${s.id}.png`);
      fs.writeFileSync(file, Buffer.from(shot.data,'base64'));
      // verify real pixel size
      const buf = fs.readFileSync(file);
      const W = buf.readUInt32BE(16), H = buf.readUInt32BE(20);
      const want = `${d.w*d.dpr}x${d.h*d.dpr}`;
      console.log(`  ${path.basename(file).padEnd(24)} ${W}x${H}  ${W+'x'+H===want?'OK':'MISMATCH expected '+want}`);
    }
  }
  dbg.detach();
  app.exit(0);
});

/* Two devices linked to one folder must end up with the same boards, whatever
   order their first writes land in.

   The failure this guards against was seen for real: a phone linked to an
   iCloud folder before iCloud had delivered the PC's embedded.json, so it wrote
   its own single board. iCloud kept the PC's file as "embedded 2.json". The PC
   read the phone's file, merged the phone's board in - and wrote nothing back,
   because a merge was never a reason to write. The file stayed one board long
   and the phone never saw the PC's boards.

   Run:  cd desktop && ./node_modules/.bin/electron ../tools/sync-converge-test.js */
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const INDEX = path.join(__dirname, '..', 'app', 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

/* The iOS shell stand-in used by the other suites: records what the page sends. */
const SHIM = '<body><script>window.__sent=[];window.webkit={messageHandlers:{embedded:{postMessage:m=>window.__sent.push(m)}}};</script>';
const COPY = path.join(path.dirname(INDEX), '.variant-sync.html');

app.whenReady().then(() => main().catch(e => { console.log('FAILED:', e && e.message || e); fail++; }).finally(() => {
  try { fs.unlinkSync(COPY); } catch (e) {}
  console.log(`\n${pass} passed, ${fail} failed`); app.exit(fail ? 1 : 0);
}));

async function main(){
  const src = fs.readFileSync(INDEX, 'utf8');
  if (!src.includes('<body>')) throw new Error('index.html has no bare <body>');
  fs.writeFileSync(COPY, src.replace('<body>', SHIM), 'utf8');
  const win = new BrowserWindow({ show:false, width:900, height:700,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, sandbox:false, session:session.fromPartition('sync-'+Date.now()) } });
  await win.loadURL(pathToFileURL(COPY).href); await sleep(2200);
  const ev = js => win.webContents.executeJavaScript('(() => {' + js + '})()');
  const writes = () => ev(`return window.__sent.filter(m=>m.cmd==='write').map(m=>JSON.parse(m.json).boards.map(b=>b.id))`);
  const clear  = () => ev(`window.__sent.length=0`);
  const file = (boards, deleted=[]) => JSON.stringify({format:'embedded',version:3,app:'Embedded',updated:Date.now(),deleted,boards});

  ok('boots as the iOS shell', await ev(`return NATIVE===true && window.__embBooted===true`));
  const mine = await ev(`return S.boards.map(b=>({id:b.id,updated:b.updated||0}))`);
  ok('starts with one board of its own', mine.length === 1);

  console.log('\nlinking to an empty folder');
  await clear(); await ev(`EmbeddedNative.linked('Shared', null)`); await sleep(300);
  let w = await writes();
  ok('writes its own board straight away', w.length === 1 && w[0].length === 1 && w[0][0] === mine[0].id, JSON.stringify(w));

  console.log('\nthe other device overwrote the file with only its own board');
  const other = { id:'b_other', name:'From the other device', updated: 5, nodes:[], edges:[] };
  await clear(); await ev(`EmbeddedNative.external(${JSON.stringify(file([other]))})`); await sleep(1100);
  const have = await ev(`return S.boards.map(b=>b.id)`);
  ok('takes the other device\'s board', have.includes('b_other'), JSON.stringify(have));
  ok('keeps its own board', have.includes(mine[0].id));
  w = await writes();
  ok('writes back, because the file was missing its board', w.length === 1, w.length + ' writes');
  ok('...and the file it writes holds both', w.length === 1 && w[0].includes('b_other') && w[0].includes(mine[0].id), JSON.stringify(w));

  console.log('\nthe file now matches this device');
  const full = await ev(`return Sync.payload()`);
  await clear(); await ev(`EmbeddedNative.external(${JSON.stringify(full)})`); await sleep(1100);
  ok('writes nothing - no ping-pong between devices', (await writes()).length === 0);

  console.log('\nthe file is ahead of this device');
  const newer = JSON.parse(full); newer.boards.push({ id:'b_third', name:'Third', updated: 9, nodes:[], edges:[] });
  await clear(); await ev(`EmbeddedNative.external(${JSON.stringify(JSON.stringify(newer))})`); await sleep(1100);
  ok('takes the new board', (await ev(`return S.boards.map(b=>b.id)`)).includes('b_third'));
  ok('writes nothing - it had nothing to add', (await writes()).length === 0);

  console.log('\nthe file holds an older copy of a board edited here');
  await ev(`S.current='b_other'; board().name='Renamed here'; board().updated=Date.now(); renderAll();`);
  const stale = JSON.parse(await ev(`return Sync.payload()`));
  stale.boards.find(b=>b.id==='b_other').updated = 5; stale.boards.find(b=>b.id==='b_other').name = 'From the other device';
  await clear(); await ev(`EmbeddedNative.external(${JSON.stringify(JSON.stringify(stale))})`); await sleep(1100);
  ok('keeps the newer local edit', await ev(`return S.boards.find(b=>b.id==='b_other').name`) === 'Renamed here');
  w = await writes();
  ok('writes the newer edit back', w.length === 1, w.length + ' writes');

  console.log('\na board deleted here that the file still lists');
  await ev(`S.deleted=[...(S.deleted||[]),'b_third']; S.boards=S.boards.filter(b=>b.id!=='b_third'); renderAll();`);
  const undeleted = JSON.parse(await ev(`return Sync.payload()`)); undeleted.deleted = [];
  undeleted.boards.push({ id:'b_third', name:'Third', updated: 9, nodes:[], edges:[] });
  await clear(); await ev(`EmbeddedNative.external(${JSON.stringify(JSON.stringify(undeleted))})`); await sleep(1100);
  ok('stays deleted', !(await ev(`return S.boards.map(b=>b.id)`)).includes('b_third'));
  w = await writes();
  ok('writes the deletion back', w.length === 1 && !w[0].includes('b_third'), JSON.stringify(w));

  console.log('\nnot linked');
  await ev(`EmbeddedNative.unlinked()`); await clear();
  await ev(`Sync.applyText(${JSON.stringify(file([other]))}, false)`); await sleep(1100);
  ok('writes nothing when no folder is linked', (await writes()).length === 0);
}

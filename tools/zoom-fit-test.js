/* Any board, however large, can be seen whole on any screen.

   Zoom used to stop at 15%. A real 147-topic map measured 10,000px across, and
   on an iPhone "fit to screen" needs about 4% for that - so fit stopped short,
   pinching stopped short, and the far side of the board was unreachable except
   by panning. The floor now follows the board.

   Run:  cd desktop && ./node_modules/.bin/electron ../tools/zoom-fit-test.js */
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const INDEX = path.join(__dirname, '..', 'app', 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

app.whenReady().then(() => main().catch(e => { console.log('FAILED:', e && e.message || e); fail++; }).finally(() => {
  console.log(`\n${pass} passed, ${fail} failed`); app.exit(fail ? 1 : 0);
}));

/* A chain forty topics deep: the mind-map layout puts each level further out,
   which is the cheapest honest way to get a board several thousand px wide. */
function wideBoard(){
  const nodes = [];
  for (let i = 0; i < 40; i++) nodes.push({ id:'n'+(i+1), title:'Level '+(i+1)+' of a long chain', description:'', color:null,
    parent: i ? 'n'+i : null, order:0, collapsed:false, markers:[], tags:[], floating:false, boundary:null, x:0, y:0 });
  return { format:'embedded', version:3, app:'Embedded', updated:Date.now(), deleted:[],
    boards:[{ id:'b_wide', name:'Wide', created:1, updated:Date.now(), v:3, layout:'mindmap', nodeStyle:'card', branchColors:true,
      nextNode:41, nextEdge:1, nextSum:1, view:{x:0,y:0,k:1}, nodes, edges:[], summaries:[] }] };
}

async function main(){
  const win = new BrowserWindow({ show:false, width:900, height:900,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, sandbox:false, session:session.fromPartition('zoom-'+Date.now()) } });
  await win.loadURL(pathToFileURL(INDEX).href); await sleep(2200);
  const ev = js => win.webContents.executeJavaScript('(() => {' + js + '})()');
  const dbg = win.webContents.debugger; dbg.attach('1.3');
  const size = async (w, h) => { await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width:w, height:h, deviceScaleFactor:2, mobile:w < 500 }); await sleep(500); };
  /* every topic's box, and whether all of them are inside the canvas */
  const inside = () => ev(`const v=viewport.getBoundingClientRect(); const rs=[...document.querySelectorAll('#nodeLayer > *')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
    return { n:rs.length, all:rs.every(r=>r.left>=v.left-1&&r.right<=v.right+1&&r.top>=v.top-1&&r.bottom<=v.bottom+1), k:board().view.k,
             span:Math.round((Math.max(...rs.map(r=>r.right))-Math.min(...rs.map(r=>r.left)))/board().view.k) }`);

  ok('boots', await ev(`return window.__embBooted===true`));
  const welcome = await ev(`return board().id`);

  for (const [name, w, h] of [['iPhone 390x844', 390, 844], ['iPad 820x1180', 820, 1180], ['desktop 1400x900', 1400, 900]]) {
    console.log('\n' + name);
    await size(w, h);

    await ev(`S.current=${JSON.stringify(welcome)}; renderAll(); fit();`); await sleep(400);
    let r = await inside();
    ok('small board: fit shows every topic', r.all && r.n > 5, JSON.stringify(r));
    ok('small board: fit never magnifies past 150%', r.k <= 1.5001, 'k=' + r.k);
    ok('small board: the floor is still 15%', Math.abs(await ev(`return zoomFloor()`) - 0.15) < 1e-9);

    await ev(`mergeIncoming(${JSON.stringify(wideBoard())}); S.current='b_wide'; renderAll();`); await sleep(500);
    await ev(`fit();`); await sleep(400);
    r = await inside();
    ok('wide board is genuinely wide (' + r.span + 'px)', r.span > 5000, 'span=' + r.span);
    ok('wide board: fit shows every topic', r.all && r.n === 40, JSON.stringify(r));
    if (w < 1000) ok('wide board: that takes less than the old 15% limit', r.k < 0.15, 'k=' + r.k);
    const fitK = r.k;

    await ev(`for (let i=0;i<60;i++) zoomAt(.8, viewport.clientWidth/2, viewport.clientHeight/2);`);
    const out = await ev(`return board().view.k`), floor = await ev(`return zoomFloor()`);
    ok('zooming out stops at the floor', Math.abs(out - floor) < 1e-9, out + ' vs ' + floor);
    ok('the floor is beyond fit, so the whole board has room around it', floor < fitK && floor > 0, floor + ' vs fit ' + fitK);
    ok('the floor is not so far out that the board is lost', floor >= fitK * 0.5, floor + ' vs fit ' + fitK);

    await ev(`for (let i=0;i<80;i++) zoomAt(1.25, viewport.clientWidth/2, viewport.clientHeight/2);`);
    ok('zooming in still stops at 250%', Math.abs(await ev(`return board().view.k`) - 2.5) < 1e-9);
    ok('the zoom readout is a whole percentage', /^\d+%$/.test(await ev(`fit(); return document.querySelector('#zoomLabel').textContent`)));
  }

  console.log('\nsource');
  const src = fs.readFileSync(INDEX, 'utf8');
  ok('pinch uses the same floor as the buttons', /p0\.k\*d\/pinch\.d,zoomFloor\(\),ZOOM_MAX/.test(src));
  ok('no fixed 15% limit is left on zoom', !/,\.15,(2\.5|1\.5)\)/.test(src));
  dbg.detach();
}

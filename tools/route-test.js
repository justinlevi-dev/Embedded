/* Link routing: hand-curved lines and tree lines must detour around topics
   rather than cutting across them, on boards of any size.

   The bug this guards: orthoRoute gave up whenever more than 45 topics sat in
   the link's bounding box, and a link spanning a large board always does. Every
   long hand-curved line on a big map fell back to a straight diagonal that
   ploughed through everything in its way. The cost is really the search grid
   (one gridline per topic edge), not the topic count, so the cap belongs there. */
const { app, BrowserWindow, session } = require('electron');
const INDEX = 'C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

/* Path helpers, injected into the page. roundedPath emits
   "M x,y L x,y Q cx,cy ex,ey L x,y ..." - space separated, comma inside a point.
   No regular expressions here: these travel through a template literal. */
const HELPERS = `
  const _pt = s => s.split(',').map(Number);
  /* Every vertex, control points included - the outermost outline of the path. */
  function polyOf(d){
    const t = d.split(' '), out = []; let i = 0;
    while (i < t.length){
      const c = t[i][0];
      if (c === 'M' || c === 'L'){ out.push(_pt(t[i].slice(1))); i++; }
      else if (c === 'Q'){ out.push(_pt(t[i].slice(1))); out.push(_pt(t[i+1])); i += 2; }
      else i++;
    }
    return out;
  }
  /* Only the straight runs between corners. A Q is a rounded corner, not a run. */
  function runsOf(d){
    const t = d.split(' '), out = []; let cur = null, i = 0;
    while (i < t.length){
      const c = t[i][0];
      if (c === 'M'){ cur = _pt(t[i].slice(1)); i++; }
      else if (c === 'L'){ const p = _pt(t[i].slice(1)); out.push([cur, p]); cur = p; i++; }
      else if (c === 'Q'){ cur = _pt(t[i+1]); i += 2; }
      else i++;
    }
    return out.filter(s => Math.hypot(s[1][0]-s[0][0], s[1][1]-s[0][1]) > 1.5);
  }
  const diagonals = d => runsOf(d).filter(s =>
    Math.abs(s[0][0]-s[1][0]) > 1.5 && Math.abs(s[0][1]-s[1][1]) > 1.5).length;
  /* Topics the drawn path cuts through, ignoring the two it connects. */
  function crossings(d, fromId, toId){
    const poly = polyOf(d), hits = new Set();
    for (const id of sizes.keys()){
      if (id === fromId || id === toId || !D.by.has(id)) continue;
      const r = inflate(boxOf(id), 2);
      for (let i = 1; i < poly.length; i++) if (segHits(poly[i-1], poly[i], r)) { hits.add(id); break; }
    }
    return [...hits];
  }
  const allBoxes = () => [...sizes.keys()].filter(id => D.by.has(id)).map(id => ({id, ...boxOf(id)}));
  /* A tidy grid of topics, the shape arrange_board produces. */
  function gridBoard(rows, cols){
    const b = newBoard('R','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    const ids = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++){
      const n = createNode({title:'T'+r+'-'+c}); n.x = 60 + c*110; n.y = 200 + r*56; ids.push(n.id);
    }
    save(false,false); renderAll();
    return {b, ids};
  }
  /* Two runs along the same line in opposite directions: the path overlaps itself. */
  function selfOverlap(d){
    const runs = runsOf(d).map(g => {
      const a = g[0], b = g[1], dx = b[0]-a[0], dy = b[1]-a[1];
      return Math.abs(dx) >= Math.abs(dy)
        ? {h:1, c:(a[1]+b[1])/2, lo:Math.min(a[0],b[0]), hi:Math.max(a[0],b[0]), s:Math.sign(dx)}
        : {h:0, c:(a[0]+b[0])/2, lo:Math.min(a[1],b[1]), hi:Math.max(a[1],b[1]), s:Math.sign(dy)};
    });
    for (let i = 0; i < runs.length; i++) for (let j = i+1; j < runs.length; j++){
      const u = runs[i], v = runs[j];
      if (u.h === v.h && u.s !== v.s && Math.abs(u.c-v.c) <= 14 &&
          Math.min(u.hi,v.hi) - Math.max(u.lo,v.lo) > 24) return true;
    }
    return false;
  }
  const pathOf = id => document.querySelector('.edge[data-id="' + id + '"] .line').getAttribute('d');
`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1400, height: 900, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false, session: session.fromPartition('r-' + Date.now()) } });
  win.webContents.on('console-message', (_e, l, m) => { if (l >= 3) console.log('[renderer]', m.slice(0, 200)); });
  await win.loadFile(INDEX); await sleep(2200);
  const run = js => win.webContents.executeJavaScript('(() => {' + HELPERS + 'return (() => {' + js + '})(); })()');

  console.log('--- a hand-curved line across a crowded board ---');
  const wide = await run(`
    const {b, ids} = gridBoard(8, 16);
    const A = ids[0], B = ids[ids.length-1];
    b.edges.push({id:'e1', from:A, to:B, via:{dx:0, dy:260}, color:'amber'});
    save(false,false); renderAll();
    const d = pathOf('e1');
    const t0 = performance.now();
    for (let i=0;i<5;i++) viaPath(boxOf(A), boxOf(B), b.edges[0].via, allBoxes());
    return {d, diag: diagonals(d), runs: runsOf(d).length, overlap: selfOverlap(d),
            cross: crossings(d, A, B), ms: (performance.now()-t0)/5,
            via: viaPoint(boxOf(A), boxOf(B), b.edges[0].via)};
  `);
  console.log('    runs=' + wide.runs + ' diagonals=' + wide.diag + ' crossings=' + wide.cross.length + ' ' + wide.ms.toFixed(1) + 'ms');
  ok('spans 128 topics without a single diagonal run', wide.diag === 0, 'd=' + wide.d.slice(0, 160));
  ok('actually detours rather than going straight', wide.runs >= 5, 'runs=' + wide.runs);
  ok('cuts through no topic', wide.cross.length === 0, wide.cross.join(','));
  ok('routes in under 60ms', wide.ms < 60, wide.ms.toFixed(1) + 'ms');
  ok('does not overlap itself', wide.overlap === false);

  console.log('--- the bend you dragged is still honoured ---');
  const near = await run(`
    const {b, ids} = gridBoard(8, 16);
    const A = ids[0], B = ids[ids.length-1];
    const via = {dx:0, dy:260};
    b.edges.push({id:'e1', from:A, to:B, via, color:'amber'});
    save(false,false); renderAll();
    const V = viaPoint(boxOf(A), boxOf(B), via), poly = polyOf(pathOf('e1'));
    /* Distance to the line itself, not to a corner of it - a detour normally
       runs straight through the bend rather than turning at it. */
    let best = Infinity;
    for (let i = 1; i < poly.length; i++){
      const a = poly[i-1], c = poly[i], dx = c[0]-a[0], dy = c[1]-a[1];
      const len = dx*dx + dy*dy;
      const t = len ? Math.max(0, Math.min(1, ((V[0]-a[0])*dx + (V[1]-a[1])*dy) / len)) : 0;
      best = Math.min(best, Math.hypot(a[0]+t*dx-V[0], a[1]+t*dy-V[1]));
    }
    return {best, V};
  `);
  console.log('    nearest path vertex to the bend: ' + near.best.toFixed(1) + 'px');
  ok('path passes through the bend point', near.best < 20, near.best.toFixed(1) + 'px');

  console.log('--- an unobstructed hand-curved line keeps its easy curve ---');
  const clear = await run(`
    const b = newBoard('R','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    const a = createNode({title:'A'}); a.x=100; a.y=200;
    const c = createNode({title:'B'}); c.x=700; c.y=200;
    b.edges.push({id:'e1', from:a.id, to:c.id, via:{dx:0, dy:160}, color:'amber'});
    save(false,false); renderAll();
    const d = pathOf('e1');
    return {runs: runsOf(d).length, diag: diagonals(d)};
  `);
  ok('nothing in the way means no detour machinery', clear.runs <= 4 && clear.diag > 0,
     'runs=' + clear.runs + ' diag=' + clear.diag);

  console.log('--- tree lines on the same crowded board ---');
  const tree = await run(`
    const b = newBoard('R','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    const root = createNode({title:'Root'}); root.x=60; root.y=200;
    const far  = createNode({title:'Far', parent:root.id}); far.x=1600; far.y=640;
    for (let r=0;r<7;r++) for (let c=0;c<14;c++){
      const n = createNode({title:'F'+r+'-'+c}); n.x=240+c*100; n.y=240+r*56;
    }
    save(false,false); renderAll();
    const d = pathOf('t:'+far.id);
    return {diag: diagonals(d), cross: crossings(d, root.id, far.id), runs: runsOf(d).length};
  `);
  console.log('    runs=' + tree.runs + ' diagonals=' + tree.diag + ' crossings=' + tree.cross.length);
  ok('a long tree line clears the topics between', tree.cross.length === 0, tree.cross.join(','));

  console.log('--- no bend position makes a line overlap itself ---');
  /* A bend is a point the route must touch. Park one where neither end can carry
     on afterwards and the route used to spike out to it and come straight back,
     drawing two lines a few pixels apart that read as one thick one. Which bends
     do that depends on how A* breaks ties, so sweep the whole plane rather than
     guessing at one. 10 of these 400 overlapped before the guard went in. */
  const sweep = await run(`
    const b = newBoard('R','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    const a = createNode({title:'Start'}); a.x=60;   a.y=300;
    const z = createNode({title:'End'});   z.x=1700; z.y=300;
    for (let r=0;r<7;r++) for (let c=0;c<13;c++){
      const n = createNode({title:'F'+r+'-'+c}); n.x=250+c*110; n.y=300+r*56;
    }
    save(false,false); renderAll();
    const A = boxOf(a.id), Z = boxOf(z.id), boxes = allBoxes();
    let seed = 99; const rnd = () => (seed = (seed*1103515245+12345) & 0x7fffffff) / 0x7fffffff;
    const bad = [];
    let slowest = 0;
    for (let k = 0; k < 400; k++){
      const via = {dx: -900 + rnd()*1800, dy: -500 + rnd()*1400};
      const t0 = performance.now();
      const d = viaPath(A, Z, via, boxes);
      slowest = Math.max(slowest, performance.now() - t0);
      if (selfOverlap(d)) bad.push({V: viaPoint(A, Z, via).map(Math.round), d: d.slice(0, 200)});
    }
    return {bad, tried: 400, slowest};
  `);
  console.log('    ' + sweep.bad.length + ' of ' + sweep.tried + ' overlapped, slowest ' + sweep.slowest.toFixed(1) + 'ms');
  for (const x of sweep.bad.slice(0, 3)) console.log('      bend ' + x.V + '  ' + x.d);
  ok('no bend position produces a self-overlapping line', sweep.bad.length === 0, sweep.bad.length + ' of ' + sweep.tried);
  ok('the sweep stays responsive throughout', sweep.slowest < 60, sweep.slowest.toFixed(1) + 'ms');

  console.log('--- a board too scattered to search gives up quickly ---');
  const huge = await run(`
    const b = newBoard('R','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    let seed = 12345; const rnd = () => (seed = (seed*1103515245+12345) & 0x7fffffff) / 0x7fffffff;
    const ids = [];
    for (let i=0;i<600;i++){ const n = createNode({title:'N'+i}); n.x = Math.round(60+rnd()*1700); n.y = Math.round(150+rnd()*800); ids.push(n.id); }
    const A = ids[0], B = ids[ids.length-1];
    b.edges.push({id:'e1', from:A, to:B, via:{dx:120, dy:320}, color:'amber'});
    save(false,false); renderAll();
    const t0 = performance.now(); const d = viaPath(boxOf(A), boxOf(B), b.edges[0].via, allBoxes());
    return {ms: performance.now()-t0, drawn: typeof d === 'string' && d.length > 0};
  `);
  console.log('    ' + huge.ms.toFixed(1) + 'ms');
  ok('still draws a line', huge.drawn === true);
  ok('bails fast instead of hanging', huge.ms < 50, huge.ms.toFixed(1) + 'ms');

  console.log('');
  console.log(pass + ' passed, ' + fail + ' failed');
  app.exit(fail ? 1 : 0);
});

/* Selection emphasis. Selecting something used to be a difference of degree -
   0.9px of stroke, a slightly wider glow - inside a canvas where everything
   already glows. It is now a difference of kind: the selected thing is the only
   thing out here that moves.

   Three states have to hold up, and the last two are the ones that rot quietly:
     glow on      flare, then breathe
     glow off     no shadow to animate, so geometry: halo ring and line ripple
     less motion  neither, held at the bright end of the breath                */
const { app, BrowserWindow, session } = require('electron');
const INDEX = 'C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

const SETUP = `
  function board2(){
    const b = newBoard('S','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    const a = createNode({title:'Alpha'}); a.x=80;  a.y=120;
    const z = createNode({title:'Omega'}); z.x=520; z.y=320;
    const c = createNode({title:'Spare'}); c.x=300; c.y=40;
    const e = addEdge(a.id, z.id);
    const e2 = addEdge(a.id, c.id);          /* left unselected, as the control */
    save(false,false); renderAll();
    return {a:a.id, z:z.id, c:c.id, e:e.id, e2:e2.id};
  }
  const pickEdge = id => { sel={type:'edge',id}; refresh(); };
  const pickNode = id => { selectOnly(id); refresh(); };
  const anim = el => getComputedStyle(el).animationName;
  const edgeLine = id => document.querySelector('.edge[data-id="'+id+'"] .line');
  const nodeEl = id => document.querySelector('.node[data-id="'+id+'"]');
  const setNeon = on => { S.prefs.neon = on; S.prefs.glow = on ? 1 : 0; applyPrefs(); refresh(); };
`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1200, height: 800, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false, session: session.fromPartition('s-' + Date.now()) } });
  win.webContents.on('console-message', (_e, l, m) => { if (l >= 3) console.log('[renderer]', m.slice(0, 200)); });
  await win.loadFile(INDEX); await sleep(2200);
  win.webContents.debugger.attach('1.3');
  const run = js => win.webContents.executeJavaScript('(() => {' + SETUP + 'return (() => {' + js + '})(); })()');

  console.log('--- glow on: flare, then breathe ---');
  const neon = await run(`
    const ids = board2(); setNeon(true); pickEdge(ids.e);
    const le = anim(edgeLine(ids.e));
    pickNode(ids.a);
    const ne = anim(nodeEl(ids.a));
    const un = anim(nodeEl(ids.z));
    return {line:le, node:ne, unselected:un};
  `);
  console.log('    line=' + neon.line + '  node=' + neon.node + '  unselected=' + neon.unselected);
  ok('a selected line flares then breathes', neon.line === 'sel-line-strike, sel-line-breathe', neon.line);
  ok('a selected topic flares then breathes', neon.node === 'sel-node-strike, sel-node-breathe', neon.node);
  ok('an unselected topic stays still', neon.unselected === 'none', neon.unselected);

  console.log('--- glow off: movement instead of light ---');
  const flat = await run(`
    const ids = board2(); setNeon(false); pickEdge(ids.e);
    /* getComputedStyle hands back a LIVE object. Re-rendering detaches the old
       element and every field reads back empty, so snapshot to strings here. */
    const cs = getComputedStyle(edgeLine(ids.e));
    const got = {lineFilter: cs.filter, lineAnim: cs.animationName, dash: cs.strokeDasharray,
                 timing: cs.animationTimingFunction, duration: cs.animationDuration};
    const other = document.querySelector('.edge:not(.selected) .line');
    got.otherDash = other ? getComputedStyle(other).strokeDasharray : 'n/a';
    got.otherAnim = other ? getComputedStyle(other).animationName : 'n/a';
    pickNode(ids.a);
    const halo = getComputedStyle(nodeEl(ids.a), '::after');
    got.haloAnim = halo.animationName; got.haloBorder = halo.borderTopWidth;
    return got;
  `);
  console.log('    dash=' + flat.dash + '  anim=' + flat.lineAnim + ' ' + flat.duration + ' ' + flat.timing);
  ok('the line carries no glow to animate', flat.lineFilter === 'none', flat.lineFilter);
  ok('a dash travels the connector instead', flat.lineAnim === 'sel-flow', flat.lineAnim);
  /* 13 + 10 = 23, and the keyframe shifts by exactly -23, so the pattern lands
     back where it started and the loop has no visible seam. */
  ok('the dash pattern loops seamlessly', flat.dash.replace(/px/g, '').replace(/,\s*/g, ' ') === '13 10', flat.dash);
  ok('it moves at a constant speed', flat.timing === 'linear', flat.timing);
  ok('unselected lines are solid and still', flat.otherDash === 'none' && flat.otherAnim === 'none',
     flat.otherDash + ' / ' + flat.otherAnim);
  ok('a selected topic gets the halo ring', flat.haloAnim === 'sel-halo', flat.haloAnim);
  ok('the ring is drawn as a border, needing no glow', flat.haloBorder === '2px', flat.haloBorder);

  console.log('--- glow off, reduced motion: no dashed-looking draft line ---');
  const rm = await run(`
    const ids = board2(); setNeon(false); pickEdge(ids.e);
    return {id: ids.e};
  `);
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',
    {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await sleep(250);
  const still = await run(`
    const l = document.querySelector('.edge.selected .line'), cs = getComputedStyle(l);
    /* The app animates other things (the aurora, panel pops). Only the
       selection animations are this test's business. */
    const ours = document.getAnimations()
      .map(a => a.animationName || '')
      .filter(n => n.startsWith('sel-'));
    return {anim: cs.animationName, dash: cs.strokeDasharray, ours};
  `);
  ok('no selection animation runs', still.anim === 'none' && still.ours.length === 0,
     still.anim + ' / ' + still.ours.join(','));
  ok('and the line goes solid rather than dashed', still.dash === 'none', still.dash);
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {features:[]});
  await sleep(200);

  console.log('--- several topics selected: no animation ---');
  const many = await run(`
    const ids = board2(); setNeon(true);
    multi = new Set([ids.a, ids.z]); sel = {type:'node', id:ids.z}; refresh();
    const flagged = document.body.classList.contains('multi-sel');
    const a1 = anim(nodeEl(ids.a)), a2 = anim(nodeEl(ids.z));
    multi.clear(); selectOnly(ids.a); refresh();
    return {flagged, a1, a2, backAfterOne: anim(nodeEl(ids.a)),
            unflagged: !document.body.classList.contains('multi-sel')};
  `);
  ok('a multi-selection is flagged', many.flagged === true);
  ok('and none of it breathes', many.a1 === 'none' && many.a2 === 'none', many.a1 + ',' + many.a2);
  ok('one topic on its own breathes again', many.backAfterOne === 'sel-node-strike, sel-node-breathe', many.backAfterOne);
  ok('the flag clears', many.unflagged === true);

  console.log('--- mid-drag: nothing animates ---');
  const drag = await run(`
    const ids = board2(); setNeon(true); pickEdge(ids.e);
    document.body.classList.add('dragging');
    const during = anim(edgeLine(ids.e));
    document.body.classList.remove('dragging');
    return {during, after: anim(edgeLine(ids.e))};
  `);
  ok('the flare is suspended while dragging', drag.during === 'none', drag.during);
  ok('and resumes afterwards', drag.after !== 'none');

  console.log('');
  console.log(pass + ' passed, ' + fail + ' failed');
  app.exit(fail ? 1 : 0);
});

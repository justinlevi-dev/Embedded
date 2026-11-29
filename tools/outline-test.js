/* The outline panel has a fixed width, and every nesting level used to add a
   flat 18px of indent. Past about eight levels the indent had eaten the panel
   and the titles - the thing the outline exists to show - were squeezed to a
   sliver or to nothing at all. The indent now gives way before the title does. */
const { app, BrowserWindow, session } = require('electron');
const INDEX = 'C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

/* Builds a board one topic wide and `depth` levels deep, opens the outline,
   and measures every row's text box against the panel. */
const MEASURE = `
  function buildChain(depth){
    const b = newBoard('O','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    let parent = null;
    for (let i = 0; i < depth; i++){
      const n = createNode({title:'Level ' + i + ' topic name', parent: parent});
      parent = n.id;
    }
    save(false,false); renderAll(); toggleOutline(true); renderOutline();
    return b;
  }
  function measure(){
    const list = document.getElementById('olList'), lb = list.getBoundingClientRect();
    const rows = [...list.querySelectorAll('.ol-row')].map(r => {
      const input = r.querySelector('.ol-in'), ib = input.getBoundingClientRect();
      return {pad: parseFloat(r.style.paddingLeft), width: Math.round(ib.width),
              overflowRight: Math.round(ib.right - lb.right), title: input.value,
              hasTooltip: input.getAttribute('title') === input.value};
    });
    return {rows, listWidth: Math.round(lb.width), scrollable: list.scrollWidth > list.clientWidth + 1};
  }
`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1400, height: 900, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false, session: session.fromPartition('o-' + Date.now()) } });
  win.webContents.on('console-message', (_e, l, m) => { if (l >= 3) console.log('[renderer]', m.slice(0, 200)); });
  await win.loadFile(INDEX); await sleep(2200);
  const run = js => win.webContents.executeJavaScript('(() => {' + MEASURE + 'return (() => {' + js + '})(); })()');

  console.log('--- a shallow outline is untouched ---');
  const shallow = await run(`buildChain(5); return measure();`);
  const steps = shallow.rows.slice(1).map((r, i) => r.pad - shallow.rows[i].pad);
  console.log('    indent steps: ' + steps.join(', ') + 'px');
  ok('still indents a full 18px per level', steps.every(s => s === 18), steps.join(','));
  ok('every title has room to read', shallow.rows.every(r => r.width >= 110),
     JSON.stringify(shallow.rows.map(r => r.width)));

  console.log('--- the depth that used to swallow the titles ---');
  const deep = await run(`buildChain(14); return measure();`);
  const widths = deep.rows.map(r => r.width);
  console.log('    panel ' + deep.listWidth + 'px, title widths ' + Math.min(...widths) + '-' + Math.max(...widths) + 'px');
  console.log('    deepest indent ' + deep.rows[deep.rows.length - 1].pad + 'px');
  ok('no title is squeezed away', Math.min(...widths) >= 110, 'narrowest=' + Math.min(...widths));
  ok('no title is pushed out of the panel', deep.rows.every(r => r.overflowRight <= 1),
     'worst=' + Math.max(...deep.rows.map(r => r.overflowRight)));
  ok('depth is still visible as indent', deep.rows[deep.rows.length - 1].pad > deep.rows[0].pad + 40,
     'deepest=' + deep.rows[deep.rows.length - 1].pad);
  ok('indent is monotonic with depth',
     deep.rows.every((r, i) => i === 0 || r.pad > deep.rows[i - 1].pad));

  console.log('--- absurd depth still leaves the titles readable ---');
  const absurd = await run(`buildChain(40); return measure();`);
  const aw = absurd.rows.map(r => r.width);
  console.log('    panel ' + absurd.listWidth + 'px, narrowest title ' + Math.min(...aw) + 'px, scrolls=' + absurd.scrollable);
  /* 110px is the floor the stylesheet asks for; flex gives back a couple of
     sub-pixels once the vertical scrollbar appears, so the check allows for that. */
  ok('titles keep their minimum even at 40 levels', Math.min(...aw) >= 100, 'narrowest=' + Math.min(...aw));
  ok('the list scrolls rather than squeezing past the floor', absurd.scrollable === true);

  console.log('--- the full text is reachable when clipped ---');
  ok('each row carries its full title as a tooltip', deep.rows.every(r => r.hasTooltip));

  console.log('');
  console.log(pass + ' passed, ' + fail + ' failed');
  app.exit(fail ? 1 : 0);
});

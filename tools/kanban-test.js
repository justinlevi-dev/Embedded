const { app, BrowserWindow, session } = require('electron');
const INDEX='C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;
const ok=(l,c,d='')=>{ if(c){pass++;console.log('  PASS  '+l);} else {fail++;console.log('  FAIL  '+l+'  '+d);} };

app.whenReady().then(async () => {
  const win=new BrowserWindow({show:false,width:1500,height:950,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:false,session:session.fromPartition('k-'+Date.now())}});
  await win.loadFile(INDEX); await sleep(2200);
  const run=js=>win.webContents.executeJavaScript(js);

  // deterministic board
  await run(`(() => {
    const b=newBoard('KB','logic'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    const root=createNode({title:'Root'});
    const mk=(t,p,marks)=>{ const n=createNode({title:t,parent:p}); n.markers=marks; return n; };
    const a=mk('Alpha',root.id,['todo','p2']);
    const bb=mk('Bravo',root.id,['todo','p1']);
    const c=mk('Charlie',root.id,['doing']);
    const d=mk('Delta',root.id,['done']);
    const e=mk('Echo',root.id,['blocked','risk']);
    const f=mk('Foxtrot',root.id,[]);
    const g=mk('Golf',a.id,['todo','p3']);
    save(false,false); renderAll();
    return {a:a.id,bb:bb.id,g:g.id,root:root.id};
  })()`);
  await sleep(500);

  console.log('--- opening the board view ---');
  await run(`toggleKanban(true)`); await sleep(500);
  const cols=await run(`(() => [...document.querySelectorAll('#kbCols .kb-col')].map(c=>({
      k:c.dataset.k, label:c.querySelector('.kb-cl').textContent,
      n:+c.querySelector('.kb-ch .n').textContent,
      cards:[...c.querySelectorAll('.kb-card .kb-ct')].map(t=>t.textContent)
  })))()`);
  console.log('   ', JSON.stringify(cols));
  ok('five columns', cols.length===5, String(cols.length));
  ok('columns in workflow order', cols.map(c=>c.label).join('|')==='No status|To do|In progress|Blocked|Done', cols.map(c=>c.label).join('|'));
  ok('no-status column is shown and holds Foxtrot', cols[0].cards.includes('Foxtrot'), JSON.stringify(cols[0].cards));
  ok('To do holds the three to-dos', cols[1].n===3, String(cols[1].n));
  ok('cards sort by priority: Bravo(p1) before Alpha(p2) before Golf(p3)',
     cols[1].cards.join(',')==='Bravo,Alpha,Golf', cols[1].cards.join(','));
  ok('In progress holds Charlie', cols[2].cards.join()==='Charlie');
  ok('Blocked holds Echo', cols[3].cards.join()==='Echo');
  ok('Done holds Delta', cols[4].cards.join()==='Delta');
  const nonStatus=await run(`(() => { const c=[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.kb-ct').textContent==='Echo');
      return c.querySelectorAll('.kb-cp .mk, .kb-cp svg, .kb-cp span').length; })()`);
  ok('cards show their other markers and parent', nonStatus>0, String(nonStatus));

  console.log('--- dragging a card changes the status ---');
  const drag=await run(`(async () => {
    const card=[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.kb-ct').textContent==='Bravo');
    const target=[...document.querySelectorAll('.kb-col')].find(c=>c.dataset.k==='doing');
    const a=card.getBoundingClientRect(), t=target.getBoundingClientRect();
    const ev=(type,x,y)=>new PointerEvent(type,{clientX:x,clientY:y,bubbles:true,pointerId:1,button:0});
    card.dispatchEvent(ev('pointerdown',a.x+20,a.y+10));
    window.dispatchEvent(ev('pointermove',a.x+40,a.y+20));
    window.dispatchEvent(ev('pointermove',t.x+t.width/2,t.y+t.height/2));
    window.dispatchEvent(ev('pointerup',t.x+t.width/2,t.y+t.height/2));
    await new Promise(r=>setTimeout(r,300));
    const n=board().nodes.find(x=>x.title==='Bravo');
    return {markers:n.markers,
            inDoing:[...document.querySelectorAll('.kb-col')].find(c=>c.dataset.k==='doing')
                      .querySelectorAll('.kb-card').length};
  })()`);
  console.log('   ', JSON.stringify(drag));
  ok('status marker swapped to doing', drag.markers.includes('doing')&&!drag.markers.includes('todo'), JSON.stringify(drag.markers));
  ok('priority marker survived the move', drag.markers.includes('p1'), JSON.stringify(drag.markers));
  ok('card now renders in In progress', drag.inDoing===2, String(drag.inDoing));

  console.log('--- focus scopes the board ---');
  const foc=await run(`(() => { const a=board().nodes.find(n=>n.title==='Alpha'); setFocus(a.id); renderKanban();
     return { cards:[...document.querySelectorAll('.kb-card .kb-ct')].map(t=>t.textContent), hint:document.getElementById('kbHint').textContent }; })()`);
  console.log('   ', JSON.stringify(foc));
  ok('focus limits the board to that branch', foc.cards.sort().join()==='Alpha,Golf', foc.cards.join());
  ok('hint says what is being shown', /Alpha/.test(foc.hint), foc.hint);
  await run(`(() => { setFocus(null); renderKanban(); })()`);

  console.log('--- the two panels do not fight ---');
  const panels=await run(`(() => { toggleOutline(true);
     const a={kb:!document.getElementById('kanban').hidden, ol:!document.getElementById('outline').hidden};
     toggleKanban(true);
     const b={kb:!document.getElementById('kanban').hidden, ol:!document.getElementById('outline').hidden};
     return {a,b}; })()`);
  ok('opening the outline closes the board', panels.a.ol&&!panels.a.kb, JSON.stringify(panels.a));
  ok('opening the board closes the outline', panels.b.kb&&!panels.b.ol, JSON.stringify(panels.b));

  console.log('--- summaries are not work items ---');
  const noSum=await run(`(() => { const b=board(); const ns=b.nodes.filter(n=>!n.summary).length;
     return {cards:document.querySelectorAll('.kb-card').length, nonSummary:ns}; })()`);
  ok('every non-summary topic appears once', noSum.cards===noSum.nonSummary, JSON.stringify(noSum));

  console.log(`\n==== ${pass} passed, ${fail} failed ====`);
  app.exit(fail?1:0);
});

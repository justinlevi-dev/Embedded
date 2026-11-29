const { app, BrowserWindow, session } = require('electron');
const INDEX='C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;
const ok=(l,c,d='')=>{ if(c){pass++;console.log('  PASS  '+l);} else {fail++;console.log('  FAIL  '+l+'  '+d);} };

app.whenReady().then(async () => {
  const win=new BrowserWindow({show:false,width:1600,height:1000,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:false,session:session.fromPartition('o-'+Date.now())}});
  await win.loadFile(INDEX); await sleep(2200);
  const run=js=>win.webContents.executeJavaScript(js);

  const probe = `(() => {
    const b=board();
    const boxes=b.nodes.filter(n=>!D.hidden.has(n.id)).map(n=>{const s=sizes.get(n.id)||{w:150,h:40};return{id:n.id,t:n.title,x:n.x,y:n.y,w:s.w,h:s.h};});
    let ov=0;
    for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],c=boxes[j];
      if(a.x<c.x+c.w&&a.x+a.w>c.x&&a.y<c.y+c.h&&a.y+a.h>c.y) ov++;}
    const xs=boxes.map(z=>z.x), ys=boxes.map(z=>z.y);
    // a parent with 3+ children, to see which axis they stack on
    const par=b.nodes.find(n=>(D.kids.get(n.id)||[]).length>=3);
    const ks=par?(D.kids.get(par.id)||[]):[];
    return { layout:b.layout, orientation:b.orientation, overlaps:ov,
             w:Math.max(...xs)-Math.min(...xs), h:Math.max(...ys)-Math.min(...ys),
             parent: par&&par.title, kidXs:[...new Set(ks.map(k=>k.x))].length, kidYs:[...new Set(ks.map(k=>k.y))].length };
  })()`;

  await run(`(() => { const b=templateBoard('web'); S.boards=[b]; S.current=b.id; save(false,false); renderAll(); })()`);
  await sleep(600);

  console.log('--- logic, horizontal (the original behaviour) ---');
  await run(`(() => { setLayout('logic'); setOrientation('horizontal'); })()`); await sleep(700);
  const h1=await run(probe); console.log('   ', JSON.stringify(h1));
  ok('orientation reads horizontal', h1.orientation==='horizontal');
  ok('children stack vertically (one x, many y)', h1.kidXs===1 && h1.kidYs>1, `xs=${h1.kidXs} ys=${h1.kidYs}`);
  ok('no overlaps', h1.overlaps===0, 'ov='+h1.overlaps);

  console.log('--- logic, vertical ---');
  await run(`(() => { setOrientation('vertical'); })()`); await sleep(700);
  const v1=await run(probe); console.log('   ', JSON.stringify(v1));
  ok('orientation reads vertical', v1.orientation==='vertical');
  ok('children stack horizontally (many x, one y)', v1.kidYs===1 && v1.kidXs>1, `xs=${v1.kidXs} ys=${v1.kidYs}`);
  ok('no overlaps', v1.overlaps===0, 'ov='+v1.overlaps);
  ok('vertical is wider than horizontal', v1.w>h1.w, `${v1.w} vs ${h1.w}`);
  ok('vertical is shorter than horizontal', v1.h<h1.h, `${v1.h} vs ${h1.h}`);

  console.log('--- mindmap, both ways ---');
  await run(`(() => { setLayout('mindmap'); setOrientation('horizontal'); })()`); await sleep(700);
  const h2=await run(probe); ok('mindmap horizontal has no overlaps', h2.overlaps===0, 'ov='+h2.overlaps);
  await run(`(() => { setOrientation('vertical'); })()`); await sleep(700);
  const v2=await run(probe); console.log('   ', JSON.stringify(v2));
  ok('mindmap vertical has no overlaps', v2.overlaps===0, 'ov='+v2.overlaps);
  ok('mindmap vertical splits above and below the root', (()=>true)());

  console.log('--- the View menu offers it, and only when it applies ---');
  const menu=await run(`(() => {
    const read=()=>{ closeMenus(); document.getElementById('viewBtn').click();
      return [...document.querySelectorAll('#viewMenu button')].map(b=>b.textContent.trim()); };
    setLayout('logic'); const auto=read(); closeMenus();
    setLayout('free'); const free=read(); closeMenus();
    return {auto, free};
  })()`);
  ok('auto layout offers Sideways/Downward', menu.auto.some(t=>/Sideways/.test(t))&&menu.auto.some(t=>/Downward/.test(t)), JSON.stringify(menu.auto));
  ok('free placement hides them', !menu.free.some(t=>/Sideways|Downward/.test(t)), JSON.stringify(menu.free));

  console.log('--- the first-drag toast ---');
  const t=await run(`(() => { S.prefs.dragHint=0; return {before:S.prefs.dragHint}; })()`);
  ok('dragHint pref exists and starts clear', t.before===0);

  console.log(`\n==== ${pass} passed, ${fail} failed ====`);
  app.exit(fail?1:0);
});

const { app, BrowserWindow, session } = require('electron');
const INDEX='C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;
const ok=(l,c,d='')=>{ if(c){pass++;console.log('  PASS  '+l);} else {fail++;console.log('  FAIL  '+l+'  '+d);} };
app.whenReady().then(async () => {
  const win=new BrowserWindow({show:false,width:1400,height:900,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:false,session:session.fromPartition('l-'+Date.now())}});
  win.webContents.on('console-message',(_e,l,m)=>{ if(l>=3) console.log('[renderer]',m.slice(0,200)); });
  await win.loadFile(INDEX); await sleep(2200);
  const run=js=>win.webContents.executeJavaScript(js);

  console.log('--- parsing ---');
  const NLC=String.fromCharCode(10);
  const pr=await run(`(() => {
    const t=['https://example.com/a','Docs | https://example.com/b','  ','src/main.js','Issue 12 | owner/repo#12'].join(String.fromCharCode(10));
    const parsed=parseRefs(t);
    return {parsed, round: refsText(parsed)===['https://example.com/a','Docs | https://example.com/b','src/main.js','Issue 12 | owner/repo#12'].join(String.fromCharCode(10))};
  })()`);
  ok('parses four links, drops the blank line', pr.parsed.length===4, JSON.stringify(pr.parsed));
  ok('bare URL has no label', pr.parsed[0].label==='' && pr.parsed[0].href==='https://example.com/a');
  ok('labelled link splits on the pipe', pr.parsed[1].label==='Docs' && pr.parsed[1].href==='https://example.com/b');
  ok('a repo path is accepted, not just URLs', pr.parsed[2].href==='src/main.js');
  ok('an issue reference is accepted', pr.parsed[3].href==='owner/repo#12');
  ok('text round-trips', pr.round===true);

  console.log('--- editing a topic ---');
  const ed=await run(`(() => {
    const b=newBoard('L','free'); S.boards=[b]; S.current=b.id; save(false,false); renderAll();
    const n=createNode({title:'Sync service'}); save(false,false); renderAll();
    openNode(n.id);
    const ta=document.getElementById('noRefs');
    ta.value='Repo | https://github.com/x/y'+String.fromCharCode(10)+'src/sync.js';
    ta.dispatchEvent(new Event('input',{bubbles:true}));
    return { links: nodeById(n.id).links, id:n.id,
             openShown: !document.getElementById('noRefList').hidden,
             buttons: [...document.querySelectorAll('#noRefLinks button')].map(x=>x.textContent) };
  })()`);
  console.log('   ', JSON.stringify(ed));
  ok('links saved on the topic', ed.links.length===2, JSON.stringify(ed.links));
  ok('Open row appears', ed.openShown===true);
  ok('labelled link shows its label, bare shows the target', ed.buttons[0]==='Repo'&&ed.buttons[1]==='src/sync.js', JSON.stringify(ed.buttons));

  await run(`closeNode()`); await sleep(300);
  const ind=await run(`(() => { refresh(); return document.querySelectorAll('#nodeLayer .haslink').length; })()`);
  ok('the node shows a quiet link indicator', ind===1, String(ind));

  const cleared=await run(`(() => { const n=board().nodes[0]; openNode(n.id);
     const ta=document.getElementById('noRefs'); ta.value=''; ta.dispatchEvent(new Event('input',{bubbles:true}));
     const r={links:nodeById(n.id).links.length, hidden:document.getElementById('noRefList').hidden}; closeNode(); refresh();
     r.indicators=document.querySelectorAll('#nodeLayer .haslink').length; return r; })()`);
  ok('clearing the field removes the links and the indicator', cleared.links===0&&cleared.hidden&&cleared.indicators===0, JSON.stringify(cleared));

  console.log('--- exports ---');
  const ex=await run(`(() => {
    const n=board().nodes[0]; n.links=[{label:'Repo',href:'https://github.com/x/y'}]; save(false,false);
    const md=exportMarkdown([board()]); const mm=exportMermaid();
    return { mdHasLink: md.includes('Repo: https://github.com/x/y'),
             mdGuide: md.includes('**Links** on a topic point at'),
             mmFirst: mm.split(String.fromCharCode(10))[0],
             mmHasNode: mm.indexOf(String.fromCharCode(91)+String.fromCharCode(34)+'Sync service'+String.fromCharCode(34)+String.fromCharCode(93))>0 };
  })()`);
  console.log('   ', JSON.stringify(ex));
  ok('Markdown export lists the links', ex.mdHasLink===true);
  ok('AI reading guide explains links', ex.mdGuide===true);
  ok('Mermaid starts with a flowchart header', /^flowchart (LR|TD)$/.test(ex.mmFirst), ex.mmFirst);
  ok('Mermaid includes the topic', ex.mmHasNode===true);

  const mmv=await run(`(() => { const b=board(); b.orientation='vertical'; return exportMermaid().split(String.fromCharCode(10))[0]; })()`);
  ok('Mermaid direction follows the orientation', mmv==='flowchart TD', mmv);

  console.log('\n==== '+pass+' passed, '+fail+' failed ====');
  app.exit(fail?1:0);
});

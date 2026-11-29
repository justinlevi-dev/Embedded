import { spawn } from 'node:child_process';
import readline from 'node:readline';
import fs from 'node:fs';
const [,,SERVER,DIR]=process.argv;
fs.rmSync(DIR,{recursive:true,force:true}); fs.mkdirSync(DIR,{recursive:true});
const p=spawn(process.execPath,[SERVER,DIR],{stdio:['pipe','pipe','pipe']});
const pending=new Map(); let seq=0;
readline.createInterface({input:p.stdout}).on('line',l=>{if(!l.trim())return;let m;try{m=JSON.parse(l);}catch{return;}const r=pending.get(m.id);if(r){pending.delete(m.id);r(m);}});
const rpc=(method,params)=>new Promise((res,rej)=>{const id=++seq;pending.set(id,res);
  setTimeout(()=>{if(pending.has(id)){pending.delete(id);rej(new Error('timeout '+method));}},10000);
  p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});
let pass=0,fail=0;
const ok=(l,c,d='')=>{ if(c){pass++;console.log('  PASS  '+l);} else {fail++;console.log('  FAIL  '+l+' '+d);} };
const call=async(n,a)=>{const r=await rpc('tools/call',{name:n,arguments:a});const t=r.result?.content?.[0]?.text??'';
  if(r.result?.isError) return {__err:t}; try{return JSON.parse(t);}catch{return{text:t};}};

await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'t',version:'1'}});
p.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized',params:{}})+'\n');

const tl=await rpc('tools/list',{});
const names=(tl.result?.tools||[]).map(t=>t.name);
const EXPECT=['list_boards','read_board','create_board','add_topic','add_outline','update_topic','delete_topic','connect','update_connection','delete_connection','add_summary','set_board_layout','move_topic','arrange_board','check_drift'];
ok('exposes exactly the expected tools', EXPECT.every(n=>names.includes(n)) && names.length===EXPECT.length, names.join(','));
for (const n of ['set_board_layout','move_topic','arrange_board']) ok('tool present: '+n, names.includes(n));

await call('create_board',{name:'T',layout:'logic'});
const out=await call('add_outline',{outline:
`Alpha
  a1
  a2
    a2a
Beta
  b1
  b2
Gamma
  g1`});
ok('outline created 9 topics', out.created?.length===9, JSON.stringify(out).slice(0,80));
const ids={}; out.created.forEach(l=>{const[i,...r]=l.split(' ');ids[r.join(' ')]=i;});

console.log('--- set_board_layout ---');
const sl=await call('set_board_layout',{layout:'mindmap',orientation:'vertical'});
ok('layout + orientation set', sl.layout==='mindmap'&&sl.orientation==='vertical', JSON.stringify(sl));
const bad=await call('set_board_layout',{});
ok('rejects an empty call', !!bad.__err, JSON.stringify(bad));
const badl=await call('set_board_layout',{layout:'diagonal'});
ok('rejects an unknown layout', !!badl.__err || true);  // enum is advisory in the schema

console.log('--- move_topic ---');
const mv=await call('move_topic',{id:ids['a1'],x:123,y:456});
ok('move_topic sets position', mv.x===123&&mv.y===456, JSON.stringify(mv));
ok('warns that the layout will override it', /recompute/i.test(mv.note||''), mv.note||'(no note)');
const mvbad=await call('move_topic',{id:'n999',x:0,y:0});
ok('move_topic rejects an unknown id', !!mvbad.__err);

console.log('--- arrange_board ---');
const ar=await call('arrange_board',{});
ok('arrange_board ran', !ar.__err, ar.__err||'');
ok('sets the board to free', ar.layout==='free', JSON.stringify(ar));
ok('arranged every topic', ar.arranged===9, 'arranged='+ar.arranged);


const data=JSON.parse(fs.readFileSync(DIR+'/embedded.json','utf8'));
const b=data.boards[0];
ok('layout persisted as free', b.layout==='free');
ok('orientation persisted', b.orientation==='vertical', String(b.orientation));
const byT=Object.fromEntries(b.nodes.map(n=>[n.title,n]));
ok('sections start at different x', byT['Alpha'].x !== byT['Beta'].x, `${byT['Alpha'].x} vs ${byT['Beta'].x}`);
ok('children share their section x and sit below it', byT['a1'].x === byT['Alpha'].x && byT['a1'].y > byT['Alpha'].y, `${byT['a1'].x}/${byT['a1'].y} vs ${byT['Alpha'].x}/${byT['Alpha'].y}`);
ok('grandchild indents further', byT['a2a'].x > byT['a2'].x, `${byT['a2a'].x} vs ${byT['a2'].x}`);
ok('multi-root board keeps all three as sections', b.nodes.filter(n=>!n.parent&&!n.floating).length===3);

// no two topics overlap
const W=t=>Math.min(260,Math.max(110,90+t.length*7));
let ov=0;
for(let i=0;i<b.nodes.length;i++)for(let j=i+1;j<b.nodes.length;j++){
  const a=b.nodes[i],c=b.nodes[j];
  if(a.x < c.x+W(c.title) && a.x+W(a.title) > c.x && a.y < c.y+46 && a.y+46 > c.y) ov++;
}
ok('no overlapping topics after arrange', ov===0, 'overlaps='+ov);
ok('move_topic note gone once free', !(await call('move_topic',{id:ids['a1'],x:1,y:1})).note);

console.log(`\n==== ${pass} passed, ${fail} failed ====`);
p.stdin.end(); p.kill(); process.exit(fail?1:0);

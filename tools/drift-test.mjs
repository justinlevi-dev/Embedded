import { spawn } from 'node:child_process';
import readline from 'node:readline';
import fs from 'node:fs';
const [,,SERVER,DIR,ROOT]=process.argv;
fs.rmSync(DIR,{recursive:true,force:true}); fs.mkdirSync(DIR,{recursive:true});
const p=spawn(process.execPath,[SERVER,DIR],{stdio:['pipe','pipe','pipe']});
const pend=new Map(); let seq=0;
readline.createInterface({input:p.stdout}).on('line',l=>{if(!l.trim())return;let m;try{m=JSON.parse(l);}catch{return;}const r=pend.get(m.id);if(r){pend.delete(m.id);r(m);}});
const rpc=(method,params)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,res);
  setTimeout(()=>{if(pend.has(id)){pend.delete(id);rej(new Error('timeout '+method));}},15000);
  p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});
let pass=0,fail=0;
const ok=(l,c,d='')=>{ if(c){pass++;console.log('  PASS  '+l);} else {fail++;console.log('  FAIL  '+l+'  '+d);} };
const call=async(n,a)=>{const r=await rpc('tools/call',{name:n,arguments:a});const t=r.result?.content?.[0]?.text??'';
  if(r.result?.isError) return {__err:t}; try{return JSON.parse(t);}catch{return{text:t};}};

await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'d',version:'1'}});
p.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized',params:{}})+'\n');

const tl=await rpc('tools/list',{});
const names=(tl.result?.tools||[]).map(t=>t.name);
ok('15 tools exposed', names.length===15, String(names.length));
ok('check_drift present', names.includes('check_drift'));

// a board that half-describes this repo
await call('create_board',{name:'Embedded',layout:'logic'});
await call('add_outline',{outline:
`Embedded
  app
  ios
  mcp
  desktop
  docs
  Telepathy module
  Quantum sync`});
const done=await call('add_topic',{title:'Hologram renderer',markers:['done']});

console.log('--- running the drift check against the real repo ---');
const dr=await call('check_drift',{root:ROOT,depth:2});
if (dr.__err){ console.log('   ERROR:',dr.__err); }
else {
  console.log('    scanned:', dr.scanned);
  console.log('    in_map_not_in_code:', JSON.stringify(dr.in_map_not_in_code.map(t=>t.title)));
  console.log('    marked_done_but_not_found:', JSON.stringify(dr.marked_done_but_not_found));
  console.log('    in_code_not_in_map (first 8):', JSON.stringify(dr.in_code_not_in_map.slice(0,8)));
}
ok('ran without error', !dr.__err, dr.__err||'');
const unmatched=(dr.in_map_not_in_code||[]).map(t=>t.title);
ok('real folders are matched, not flagged', !unmatched.includes('app')&&!unmatched.includes('ios')&&!unmatched.includes('mcp')&&!unmatched.includes('desktop'), JSON.stringify(unmatched));
ok('invented topics are flagged', unmatched.includes('Telepathy module')&&unmatched.includes('Quantum sync'), JSON.stringify(unmatched));
ok('a topic marked done with nothing behind it is called out', (dr.marked_done_but_not_found||[]).includes('Hologram renderer'), JSON.stringify(dr.marked_done_but_not_found));
ok('reports what it scanned', /names under/.test(dr.scanned||''), dr.scanned);
ok('says plainly that this is a hint', /not as a conclusion|list to check/.test(dr.note||''), dr.note);

console.log('--- refuses a path it cannot read ---');
const bad=await call('check_drift',{root:'C:/definitely/not/here'});
ok('missing folder gives a clear error', !!bad.__err && /Cannot read a folder/.test(bad.__err), JSON.stringify(bad).slice(0,120));

console.log('\n==== '+pass+' passed, '+fail+' failed ====');
p.stdin.end(); p.kill(); process.exit(fail?1:0);

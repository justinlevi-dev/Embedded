import { spawn } from 'node:child_process';
import readline from 'node:readline';
const SERVER=process.argv[2], DIR=process.argv[3];
const p=spawn(process.execPath,[SERVER,DIR],{stdio:['pipe','pipe','pipe']});
const pending=new Map(); let seq=0;
readline.createInterface({input:p.stdout}).on('line',l=>{ if(!l.trim())return; let m; try{m=JSON.parse(l);}catch{return;} const r=pending.get(m.id); if(r){pending.delete(m.id); r(m);} });
const rpc=(method,params)=>new Promise((res,rej)=>{ const id=++seq; pending.set(id,res);
  setTimeout(()=>{ if(pending.has(id)){pending.delete(id); rej(new Error('timeout '+method));} },8000);
  p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n'); });
const call=async(name,args)=>{ const r=await rpc('tools/call',{name,arguments:args});
  const t=r.result?.content?.[0]?.text??''; if(r.result?.isError) throw new Error(name+': '+t);
  try{ return JSON.parse(t); }catch{ return {text:t}; } };

await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'demo',version:'1'}});
p.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized',params:{}})+'\n');

await call('create_board',{name:'Habit Tracker',layout:'mindmap'});
const out=await call('add_outline',{outline:
`Habit Tracker
  iOS app
    Onboarding
    Today view
    Streak calendar
    Reminders
  Sync service
    Auth
    Conflict resolution
    Push notifications
  Data
    Local store
    Cloud backup
  Launch
    App Store listing
    Pricing
    Beta testers`});
const id={}; for (const line of out.created){ const [n,...rest]=line.split(' '); id[rest.join(' ')]=n; }

// markers that tell a story about where the project is
await call('update_topic',{id:id['Today view'],markers:['p1','doing'],description:'The screen people open twenty times a day. Must render instantly from the local store, never wait on the network.'});
await call('update_topic',{id:id['Onboarding'],markers:['p2','done']});
await call('update_topic',{id:id['Streak calendar'],markers:['p2','todo']});
await call('update_topic',{id:id['Reminders'],markers:['p3','todo','idea']});
await call('update_topic',{id:id['Auth'],markers:['p1','done','security']});
await call('update_topic',{id:id['Conflict resolution'],markers:['p1','blocked','risk'],description:'Two devices editing the same day offline. Last-write-wins loses data here, so this needs a real merge rule before launch.'});
await call('update_topic',{id:id['Push notifications'],markers:['doing']});
await call('update_topic',{id:id['Local store'],markers:['done'],tags:['sqlite']});
await call('update_topic',{id:id['Cloud backup'],markers:['todo','decision'],description:'Own backend, or lean on iCloud? Decide before the sync service hardens.'});
await call('update_topic',{id:id['App Store listing'],markers:['todo']});
await call('update_topic',{id:id['Pricing'],markers:['question']});
await call('update_topic',{id:id['Beta testers'],markers:['p3','todo']});

// cross-links: the part a plain outline cannot show
await call('connect',{from:id['Today view'],to:id['Local store'],label:'reads from',purpose:'Renders instantly from local data, never blocks on the network.',direction:'forward'});
await call('connect',{from:id['Sync service'],to:id['Local store'],label:'reconciles',purpose:'Pulls remote changes and merges them into the local store.',direction:'both'});
await call('connect',{from:id['Reminders'],to:id['Push notifications'],label:'schedules',direction:'forward'});
await call('connect',{from:id['Conflict resolution'],to:id['Cloud backup'],label:'blocked by',purpose:'The merge rule depends on which backend we choose.',direction:'forward'});

// a boundary and a summary, so both structural tools are visible
await call('update_topic',{id:id['Sync service'],boundary:'Backend'});
await call('add_summary',{members:[id['App Store listing'],id['Pricing'],id['Beta testers']],title:'Ship checklist'});

const boards=await call('list_boards',{});
console.log(JSON.stringify(boards,null,1));
p.stdin.end(); p.kill();

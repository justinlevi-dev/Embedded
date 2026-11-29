import { spawn } from 'node:child_process';
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';

const NL = String.fromCharCode(10);
const SERVER = process.argv[2];
const DIR = process.argv[3];
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(DIR, { recursive: true });

const p = spawn(process.execPath, [SERVER, DIR], { stdio: ['pipe','pipe','pipe'] });
p.stderr.on('data', d => process.stdout.write('[stderr] ' + d));
const pending = new Map();
readline.createInterface({ input: p.stdout }).on('line', l => {
  if (!l.trim()) return;
  let m; try { m = JSON.parse(l); } catch { console.log('[unparsable]', l); return; }
  const r = pending.get(m.id); if (r) { pending.delete(m.id); r(m); }
});
let seq = 0;
const rpc = (method, params) => new Promise(res => {
  const id = ++seq; pending.set(id, res);
  setTimeout(() => { if (pending.has(id)) { pending.delete(id); console.log('  FAIL  timeout waiting for reply to ' + method); process.exit(1); } }, 8000);
  p.stdin.write(JSON.stringify({ jsonrpc:'2.0', id, method, params }) + '\n');
});
let fails = 0, passes = 0;
const check = (label, cond, detail='') => {
  if (cond) { passes++; console.log(`  PASS  ${label}`); }
  else { fails++; console.log(`  FAIL  ${label} ${detail}`); }
};
const call = async (name, args) => {
  const r = await rpc('tools/call', { name, arguments: args });
  const text = r.result?.content?.[0]?.text ?? '';
  if (r.result?.isError) { fails++; console.log(`  FAIL  ${name} -> ${text}`); return { error: text }; }
  passes++; console.log(`  PASS  ${name}`);
  try { return JSON.parse(text); } catch { return { text }; }
};

console.log('--- initialize ---');
const init = await rpc('initialize', { protocolVersion:'2025-06-18', capabilities:{}, clientInfo:{name:'smoke',version:'1'} });
check('initialize returns serverInfo.name=embedded', init.result?.serverInfo?.name === 'embedded', JSON.stringify(init));
check('initialize returns instructions', typeof init.result?.instructions === 'string' && init.result.instructions.length > 20);
check('initialize advertises tools capability', !!init.result?.capabilities?.tools);
p.stdin.write(JSON.stringify({ jsonrpc:'2.0', method:'notifications/initialized', params:{} }) + NL);
const ping = await rpc('ping', {});
check('ping replies', ping.result !== undefined);

console.log('--- tools/list ---');
const tl = await rpc('tools/list', {});
const names = (tl.result?.tools || []).map(t => t.name);
const expected = ['list_boards','read_board','create_board','add_topic','add_outline','update_topic','delete_topic','connect','update_connection','delete_connection','add_summary','set_board_layout','move_topic','arrange_board','check_drift'];
check(`tools/list returns ${expected.length} tools`, names.length === expected.length, `got ${names.length}: ${names}`);
for (const e of expected) check(`tool present: ${e}`, names.includes(e));
check('every tool has description + inputSchema', (tl.result?.tools||[]).every(t => t.description && t.inputSchema?.type === 'object'));

console.log('--- empty state ---');
const lb0 = await call('list_boards', {});
check('list_boards empty at start', Array.isArray(lb0) && lb0.length === 0, JSON.stringify(lb0));
const noBoard = await rpc('tools/call', { name:'read_board', arguments:{} });
check('read_board with no boards errors cleanly', noBoard.result?.isError === true && /No boards yet/.test(noBoard.result.content[0].text));

console.log('--- create_board / add_outline ---');
const b = await call('create_board', { name:'Smoke Board', layout:'logic' });
check('create_board returns id', /^b_/.test(b.id || ''), JSON.stringify(b));
const out = await call('add_outline', { outline:
`Frontend
  Router
  State store
    Reducers
Backend
  API layer
  Database` });
check('add_outline created 7 topics', (out.created||[]).length === 7, JSON.stringify(out));

console.log('--- add_topic ---');
const t1 = await call('add_topic', { title:'Auth service', description:'Handles login.\n\n- OAuth\n- sessions', markers:['p1','doing','security'], tags:['core','mvp'], color:'cyan' });
check('add_topic returns id', /^n\d+$/.test(t1.id||''), JSON.stringify(t1));
const t2 = await call('add_topic', { title:'Token store', parent: t1.id, markers:['todo'] });
check('nested add_topic ok', /^n\d+$/.test(t2.id||''));
const floatNote = await call('add_topic', { title:'Floating note', floating:true });
check('floating topic ok', /^n\d+$/.test(floatNote.id||''));

console.log('--- validation errors ---');
const badColor = await rpc('tools/call', { name:'add_topic', arguments:{ title:'x', color:'chartreuse' } });
check('bad colour rejected', badColor.result?.isError === true && /Unknown colour/.test(badColor.result.content[0].text));
const badMarker = await rpc('tools/call', { name:'add_topic', arguments:{ title:'x', markers:['urgent'] } });
check('bad marker rejected', badMarker.result?.isError === true && /Unknown marker/.test(badMarker.result.content[0].text));
const badParent = await rpc('tools/call', { name:'add_topic', arguments:{ title:'x', parent:'n999' } });
check('bad parent rejected', badParent.result?.isError === true && /No topic n999/.test(badParent.result.content[0].text));
const selfConnect = await rpc('tools/call', { name:'connect', arguments:{ from:t1.id, to:t1.id } });
check('self-connection rejected', selfConnect.result?.isError === true && /itself/.test(selfConnect.result.content[0].text));
const cycle = await rpc('tools/call', { name:'update_topic', arguments:{ id:t1.id, parent:t2.id } });
check('cycle rejected', cycle.result?.isError === true && /own branch/.test(cycle.result.content[0].text));
const unknownTool = await rpc('tools/call', { name:'nope', arguments:{} });
check('unknown tool reported', unknownTool.result?.isError === true);
const badMethod = await rpc('frobnicate', {});
check('unknown method -> JSON-RPC error', badMethod.error?.code === -32601);

console.log('--- marker group exclusivity ---');
await call('update_topic', { id:t1.id, markers:['p2','p3','todo','done','risk'] });
console.log('--- connections ---');
const e1 = await call('connect', { from:t1.id, to:t2.id, direction:'forward', label:'reads from', purpose:'Auth pulls tokens' });
check('connect returns id', /^e\d+$/.test(e1.id||''), JSON.stringify(e1));
await call('update_connection', { id:e1.id, label:'writes to', direction:'both', show_label:true });

console.log('--- summary ---');
const sumRes = await call('add_summary', { members:[t2.id], title:'Token layer' });
check('add_summary returns ids', /^s\d+$/.test(sumRes.summary||''), JSON.stringify(sumRes));
const badSum = await rpc('tools/call', { name:'add_summary', arguments:{ members:[t1.id, t2.id], title:'mixed' } });
check('non-sibling summary rejected', badSum.result?.isError === true && /siblings/.test(badSum.result.content[0].text));

console.log('--- read_board ---');
const rb = await rpc('tools/call', { name:'read_board', arguments:{ board:'Smoke Board' } });
const md = rb.result?.content?.[0]?.text || '';
check('read_board returns markdown', md.length > 100, `len ${md.length}`);
check('read_board shows a topic title', /Auth service/.test(md));
check('read_board shows nesting', /Reducers/.test(md));
check('read_board shows the connection', /writes to/.test(md));
check('read_board resolves board by name', !/No board named/.test(md));

console.log('--- delete paths ---');
const del = await call('delete_topic', { id: floatNote.id });
check('delete_topic ok', (del.deleted||[]).includes(floatNote.id), JSON.stringify(del));
await call('delete_connection', { id:e1.id });
const delAgain = await rpc('tools/call', { name:'delete_connection', arguments:{ id:e1.id } });
check('deleting a gone connection errors', delAgain.result?.isError === true);

console.log('--- second board + routing ---');
const b2 = await call('create_board', { name:'Second', layout:'mindmap' });
await call('add_topic', { board:'Smoke Board', title:'Explicitly routed' });
const lb = await call('list_boards', {});
check('list_boards shows 2 boards', Array.isArray(lb) && lb.length === 2, JSON.stringify(lb));
const smoke = (lb||[]).find(x => x.name === 'Smoke Board');
check('board counts reported', smoke && smoke.topics > 8, JSON.stringify(smoke));
check('updated is a valid ISO date', smoke && !isNaN(Date.parse(smoke.updated)), smoke?.updated);

console.log('--- on-disk file ---');
const FILE = path.join(DIR, 'embedded.json');
check('embedded.json exists', fs.existsSync(FILE));
const raw = fs.readFileSync(FILE, 'utf8');
let data; try { data = JSON.parse(raw); check('embedded.json is valid JSON', true); } catch (e) { check('embedded.json is valid JSON', false, e.message); }
if (data) {
  check('format field = embedded', data.format === 'embedded', JSON.stringify(data.format));
  check('version = 3', data.version === 3, JSON.stringify(data.version));
  check('deleted[] present', Array.isArray(data.deleted));
  check('2 boards on disk', data.boards?.length === 2);
  const sb = data.boards.find(x => x.name === 'Smoke Board');
  check('board has v:3', sb?.v === 3);
  check('board.updated is a recent epoch ms', sb?.updated > Date.now() - 120000 && sb?.updated <= Date.now(), String(sb?.updated));
  check('top-level updated bumped', data.updated > Date.now() - 120000);
  const auth = sb.nodes.find(n => n.title === 'Auth service');
  check('markers deduped by group', JSON.stringify(auth?.markers) === JSON.stringify(['p3','done','risk']), JSON.stringify(auth?.markers));
  check('tags kept', JSON.stringify(auth?.tags) === JSON.stringify(['core','mvp']));
  check('description kept with newlines', /OAuth/.test(auth?.description||''));
  check('colour kept', auth?.color === 'cyan');
  check('nodes have x/y coords', sb.nodes.every(n => typeof n.x === 'number' && typeof n.y === 'number'));
  check('every node id unique', new Set(sb.nodes.map(n=>n.id)).size === sb.nodes.length);
  check('every parent ref resolves', sb.nodes.every(n => !n.parent || sb.nodes.some(m => m.id === n.parent)));
  const reducers = sb.nodes.find(n => n.title === 'Reducers');
  const store = sb.nodes.find(n => n.title === 'State store');
  check('outline nesting is correct (Reducers under State store)', reducers?.parent === store?.id, `${reducers?.parent} vs ${store?.id}`);
  check('outline top level has no parent', sb.nodes.find(n=>n.title==='Frontend')?.parent === null);
  check('summaries recorded', sb.summaries?.length === 1 && sb.summaries[0].members.includes(t2.id));
  check('deleted topic gone from disk', !sb.nodes.some(n => n.id === floatNote.id));
  check('edges emptied after delete', sb.edges.length === 0, JSON.stringify(sb.edges));
  check('nextNode counter ahead of all ids', sb.nextNode > Math.max(...sb.nodes.map(n => +n.id.slice(1))));
  check('no .tmp file left behind', !fs.existsSync(FILE + '.tmp'));
}

console.log('--- restart persistence ---');
p.stdin.end(); p.kill();
await new Promise(r => setTimeout(r, 300));
const p2 = spawn(process.execPath, [SERVER, DIR], { stdio: ['pipe','pipe','pipe'] });
const pending2 = new Map(); let seq2 = 0;
readline.createInterface({ input: p2.stdout }).on('line', l => { if(!l.trim())return; let m; try{m=JSON.parse(l);}catch{return;} const r=pending2.get(m.id); if(r){pending2.delete(m.id);r(m);} });
const rpc2 = (method, params) => new Promise(res => { const id=++seq2; pending2.set(id,res); setTimeout(()=>{ if(pending2.has(id)){ pending2.delete(id); console.log('  FAIL  timeout: '+method); process.exit(1);} },8000); p2.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n'); });
await rpc2('initialize', { protocolVersion:'2025-06-18', capabilities:{}, clientInfo:{name:'smoke2',version:'1'} });
const lb2 = await rpc2('tools/call', { name:'list_boards', arguments:{} });
const boards2 = JSON.parse(lb2.result.content[0].text);
check('state survives a server restart', boards2.length === 2, JSON.stringify(boards2));
const rb2 = await rpc2('tools/call', { name:'read_board', arguments:{} });
check('default board = most recently edited', /Explicitly routed|Smoke Board/.test(rb2.result.content[0].text));
p2.stdin.end(); p2.kill();

console.log(`\n==== ${passes} passed, ${fails} failed ====`);
console.log('MARKDOWN SAMPLE (first 1200 chars):\n' + md.slice(0,1200));
process.exit(fails ? 1 : 0);

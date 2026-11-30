/* The optional PIN lock.

   What has to hold:
     off by default      nobody who has not asked for a lock ever sees a keypad
     a door that shuts   when it is on, nothing of a board is visible, focusable
                         or reachable by keyboard until the PIN is entered
     never the PIN       only a salted hash is stored, in its own key, and it is
                         in no backup, export or sync file
     a way out           a forgotten PIN can be escaped by erasing the device -
                         and that erase cannot be used as a way round the lock

   Run:  cd desktop && ./node_modules/.bin/electron ../tools/lock-test.js
   Pass SHOTS=<dir> to also save pictures of the lock screen. */
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const INDEX = path.join(__dirname, '..', 'app', 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

/* The iOS shell stand-in. Messages go to sessionStorage as well, because one of
   the things under test reloads the page and the list has to survive that. */
const SHIM = '<body><script>window.__sent=JSON.parse(sessionStorage.getItem("__sent")||"[]");' +
  'window.webkit={messageHandlers:{embedded:{postMessage:m=>{window.__sent.push(m.cmd);sessionStorage.setItem("__sent",JSON.stringify(window.__sent));}}}};</script>';
const IOS = path.join(path.dirname(INDEX), '.variant-lock.html');

app.whenReady().then(() => main().catch(e => { console.log('FAILED:', e && e.stack || e); fail++; }).finally(() => {
  try { fs.unlinkSync(IOS); } catch (e) {}
  console.log(`\n${pass} passed, ${fail} failed`); app.exit(fail ? 1 : 0);
}));

async function main(){
  const src = fs.readFileSync(INDEX, 'utf8');
  fs.writeFileSync(IOS, src.replace('<body>', SHIM), 'utf8');
  const win = new BrowserWindow({ show:false, width:900, height:800,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, sandbox:false, session:session.fromPartition('lock-'+Date.now()) } });
  const go = async file => { await win.loadURL(pathToFileURL(file).href); await sleep(1800); };
  const ev = js => win.webContents.executeJavaScript('(() => {' + js + '})()');
  const dbg = win.webContents.debugger; dbg.attach('1.3');
  const size = async (w, h) => { await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width:w, height:h, deviceScaleFactor:2, mobile:Math.min(w,h) < 500 }); await sleep(350); };
  /* The lock hides everything that moves, and a hidden window that draws nothing
     new gives Page.captureScreenshot no frame to return - it waits for ever. So
     while a picture is being taken, one pixel in the corner is repainted in a
     colour a single step away from the background. */
  const shot = async name => { if (!process.env.SHOTS) return;
    await ev(`const d=document.createElement('i'); d.id='shotTick'; d.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;z-index:999'; (document.querySelector('#lock:not([hidden])')||document.body).append(d);   /* inside the lock: everything else in <body> is hidden */
      let n=0; window.__shotT=setInterval(()=>{ d.style.background=(n++%2)?'#05060d':'#05060e'; },30);`);
    await sleep(250);
    const s = await dbg.sendCommand('Page.captureScreenshot', { format:'png' });
    await ev(`clearInterval(window.__shotT); document.querySelector('#shotTick').remove();`);
    fs.writeFileSync(path.join(process.env.SHOTS, name + '.png'), Buffer.from(s.data, 'base64')); };
  const tap = async digits => { for (const d of digits) await ev(`document.querySelector('#lockPad [data-k="${d}"]').click()`); await sleep(260); };
  const type = async digits => { for (const d of digits) await ev(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'${d}',bubbles:true,cancelable:true}))`); await sleep(260); };
  const state = () => ev(`const l=document.querySelector('#lock'); return { shown: !!l && !l.hidden, mode: Lock.mode, title: l?l.querySelector('#lockTitle').textContent:'',
    hint: l?l.querySelector('#lockHint').textContent:'', dots: l?l.querySelectorAll('#lockDots .on').length:0, bodyLocked: document.body.classList.contains('locked'),
    canvas: getComputedStyle(viewport).visibility, bar: getComputedStyle(document.querySelector('#topbar')).visibility, on: Lock.on }`);
  const stored = () => ev(`return localStorage.getItem('embedded.lock')`);
  const menuLabels = () => ev(`toggleMenu('#shareMenu',buildShareMenu); const t=[...document.querySelectorAll('#shareMenu button')].map(b=>b.firstChild.nextSibling.textContent); closeMenus(); return t`);

  /* ---------------------------------------------------------------- */
  console.log('the hash');
  await go(IOS);
  ok('SHA-256 of "abc" is the published value', await ev(`return sha256('abc')`) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  ok('SHA-256 of the empty string is the published value', await ev(`return sha256('')`) === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  ok('...and of a message longer than one block', await ev(`return sha256('a'.repeat(200))`) === 'c2a908d98f5df987ade41b5fce213067efbcc21ef2240212a41e54b5e7c28ae5');

  console.log('\noff by default');
  let s = await state();
  ok('no lock screen on a fresh install', !s.shown && !s.bodyLocked && !s.on, JSON.stringify(s));
  ok('the board is visible', s.canvas === 'visible');
  let labels = await menuLabels();
  ok('the menu offers "Set a PIN…"', labels.includes('Set a PIN…') && !labels.includes('Change PIN…'), JSON.stringify(labels));
  ok('nothing is stored', await stored() === null);

  console.log('\nsetting a PIN');
  await size(390, 844);
  await ev(`window.__set=Lock.setUp()`); await sleep(200);
  s = await state();
  ok('asks to choose a PIN', s.shown && s.mode === 'set1' && s.title === 'Choose a PIN', JSON.stringify(s));
  await shot('phone-set');
  await tap('12'); s = await state();
  ok('dots fill as digits go in', s.dots === 2);
  await ev(`document.querySelector('#lockPad [data-k="del"]').click()`); s = await state();
  ok('delete removes one', s.dots === 1);
  await tap('234'); s = await state();
  ok('four digits moves on to confirming', s.mode === 'set2' && s.title === 'Enter it again' && s.dots === 0, JSON.stringify(s));
  await tap('1235'); s = await state();
  ok('a mismatch starts again and says why', s.mode === 'set1' && /didn.t match/.test(s.hint), JSON.stringify(s));
  ok('...and stores nothing', await stored() === null);
  await tap('1234'); await tap('1234'); s = await state();
  ok('matching entries set the PIN and close the keypad', !s.shown && s.on && !s.bodyLocked, JSON.stringify(s));
  const rec = JSON.parse(await stored());
  ok('a salt and a hash are stored', rec && /^[0-9a-f]{24}$/.test(rec.salt) && /^[0-9a-f]{64}$/.test(rec.hash), JSON.stringify(rec));
  ok('the PIN itself is stored nowhere', await ev(`return Object.keys(localStorage).every(k=>!localStorage.getItem(k).includes('1234'))`));
  ok('the hash is not a bare hash of the PIN', rec.hash !== await ev(`return sha256('1234')`));
  ok('the lock is in no backup or sync file', await ev(`const p=Sync.payload(); return !p.includes('${rec.hash}') && !p.includes('${rec.salt}') && !/"lock"|"pin"/i.test(p)`));
  labels = await menuLabels();
  ok('the menu now offers change and turn off', labels.includes('Change PIN…') && labels.includes('Turn off PIN lock…') && !labels.includes('Set a PIN…'), JSON.stringify(labels));

  console.log('\nopening the app with a PIN set');
  await go(IOS); s = await state();
  ok('the keypad is up', s.shown && s.mode === 'unlock' && s.title === 'Embedded is locked', JSON.stringify(s));
  ok('the board behind it is hidden, not just covered', s.canvas === 'hidden' && s.bar === 'hidden' && s.bodyLocked);
  ok('the app still booted underneath', await ev(`return window.__embBooted===true`));
  await shot('phone-locked');
  const before = await ev(`return JSON.stringify(S.boards.map(b=>[b.nodes.length,b.updated]))`);
  await ev(`for (const k of ['Delete','n','Tab','z']) document.dispatchEvent(new KeyboardEvent('keydown',{key:k,ctrlKey:k==='z',bubbles:true,cancelable:true}))`);
  ok('app shortcuts do nothing while locked', before === await ev(`return JSON.stringify(S.boards.map(b=>[b.nodes.length,b.updated]))`) && (await state()).shown);

  await type('9999'); s = await state();
  ok('a wrong PIN stays locked and says so', s.shown && /isn.t right/.test(s.hint) && s.dots === 0, JSON.stringify(s));
  ok('the wrong try is counted', JSON.parse(await stored()).fails === 1);
  await tap('1234'); s = await state();
  ok('the right PIN opens it', !s.shown && !s.bodyLocked && s.canvas === 'visible', JSON.stringify(s));
  ok('...and clears the count', JSON.parse(await stored()).fails === 0);

  console.log('\ncoming back from the background (iOS)');
  await ev(`EmbeddedNative.background()`); s = await state();
  ok('the shell saying "backgrounded" locks it', s.shown && s.mode === 'unlock');
  await tap('1234');
  await ev(`Lock.lastBeat=Date.now()-60000`); await sleep(1400); s = await state();
  ok('a long gap between timer beats locks it too', s.shown && s.mode === 'unlock', JSON.stringify(s));
  await tap('1234');
  await ev(`window.__chg=Lock.change()`); await sleep(150);
  await ev(`EmbeddedNative.background()`); s = await state();
  ok('backgrounding mid-change falls back to the plain lock', s.mode === 'unlock');
  ok('...and the abandoned change left the PIN alone', await ev(`return Lock.matches('1234')`));
  await tap('1234');

  console.log('\ntoo many wrong tries');
  await ev(`EmbeddedNative.background()`);
  for (let i = 0; i < 5; i++) await tap('0000');
  s = await state();
  ok('after five the keypad rests', /Too many tries/.test(s.hint) && await ev(`return [...document.querySelectorAll('#lockPad button')].every(b=>b.disabled)`), JSON.stringify(s));
  await tap('1234');
  ok('even the right PIN waits', (await state()).shown);
  await go(IOS);
  ok('closing and reopening does not reset the wait', /Too many tries/.test((await state()).hint));
  await ev(`const c=JSON.parse(localStorage.getItem('embedded.lock')); c.until=Date.now()-1; localStorage.setItem('embedded.lock',JSON.stringify(c)); Lock.cfg=Lock.read(); Lock.throttle();`);
  await sleep(700);
  ok('when the wait is over the keypad works again', await ev(`return [...document.querySelectorAll('#lockPad button')].every(b=>!b.disabled)`));
  await tap('1234');
  ok('...and the right PIN opens it', !(await state()).shown);

  console.log('\nchanging and turning off');
  await ev(`window.__chg=Lock.change()`); await sleep(150); s = await state();
  ok('changing asks for the current PIN first', s.mode === 'verify' && s.title === 'Enter your current PIN');
  await tap('1111'); ok('a wrong current PIN does not get through', (await state()).mode === 'verify');
  await tap('1234'); ok('the right one moves on to choosing', (await state()).mode === 'set1');
  await tap('4321'); await tap('4321'); s = await state();
  ok('the new PIN works and the old one does not', !s.shown && await ev(`return Lock.matches('4321') && !Lock.matches('1234')`));
  await ev(`window.__off=Lock.turnOff()`); await sleep(150);
  await ev(`document.querySelector('.lock-alt').click()`); await sleep(100);
  ok('cancelling "turn off" leaves the lock on', (await ev(`return Lock.on`)) && !(await state()).shown);
  await ev(`window.__off=Lock.turnOff()`); await sleep(150); await tap('4321'); await sleep(100);
  ok('turning off removes the stored record', await stored() === null && !(await ev(`return Lock.on`)));
  await go(IOS);
  ok('...and the app opens straight to the board again', !(await state()).shown);

  console.log('\nforgetting the PIN');
  await ev(`window.__set=Lock.setUp()`); await sleep(150); await tap('2468'); await tap('2468');
  await ev(`EmbeddedNative.linked('Shared', null)`); await sleep(200);
  await go(IOS);
  await ev(`document.querySelector('.lock-alt').click()`); await sleep(100);
  ok('"Forgot PIN?" explains the only way out', await ev(`const f=document.querySelector('.lock-forgot'); return !f.hidden && /erase/i.test(f.textContent) && /sync folder/.test(f.textContent)`));
  await shot('phone-forgot');
  await type('2468');
  ok('the keypad is not live behind that panel', (await state()).shown);
  await ev(`[...document.querySelectorAll('.lock-forgot button')].find(b=>/Erase/.test(b.textContent)).click()`); await sleep(150);
  ok('erasing asks first, and the question is visible over the lock',
    await ev(`const o=document.querySelector('#askOverlay'); return !o.hidden && getComputedStyle(o).visibility==='visible' && +getComputedStyle(o).zIndex>150`));
  await ev(`document.querySelector('#askNo').click()`); await sleep(100);
  ok('saying no changes nothing', (await state()).shown && await stored() !== null);
  await ev(`sessionStorage.removeItem('__sent'); window.__sent.length=0; [...document.querySelectorAll('.lock-forgot button')].find(b=>/Erase/.test(b.textContent)).click()`); await sleep(150);
  await ev(`document.querySelector('#askYes').click()`); await sleep(2200);
  s = await state();
  ok('saying yes erases and reopens unlocked', !s.shown && !s.on && await stored() === null, JSON.stringify(s));
  ok('the folder link is dropped, so the boards cannot walk back in round the lock', (await ev(`return JSON.parse(sessionStorage.getItem('__sent')||'[]')`)).includes('unlink'));

  console.log('\n"Wipe all data" from the menu');
  await ev(`window.__set=Lock.setUp()`); await sleep(150); await tap('1357'); await tap('1357');
  await ev(`wipe()`); await sleep(150); await ev(`document.querySelector('#askYes').click()`); await sleep(2200);
  ok('takes the PIN with it, so an empty app is not left locked', await stored() === null && !(await state()).shown);

  console.log('\non a desktop');
  await size(1400, 900);
  await go(INDEX);
  await ev(`window.__set=Lock.setUp()`); await sleep(150); await tap('1234'); await tap('1234');
  await ev(`Lock.away(); document.dispatchEvent(new Event('visibilitychange'))`);
  ok('another window covering the app does not lock it', !(await state()).shown);
  await go(INDEX); s = await state();
  ok('it locks at launch', s.shown && s.mode === 'unlock');
  await shot('desktop-locked');
  await type('1234');
  ok('typing the PIN on the keyboard opens it', !(await state()).shown);
  await ev(`Lock.store(null)`);

  console.log('\nfits every screen');
  await go(IOS); await ev(`Lock.show('unlock')`);
  for (const [name, w, h] of [['iPhone portrait 390x844', 390, 844], ['iPhone landscape 844x390', 844, 390], ['small iPhone 320x568', 320, 568], ['small landscape 568x320', 568, 320], ['iPad 820x1180', 820, 1180]]) {
    await size(w, h);
    const m = await ev(`const bs=[...document.querySelectorAll('#lockPad button, .lock-alt')].map(b=>b.getBoundingClientRect()); const t=document.querySelector('#lockTitle').getBoundingClientRect();
      return { inside: [...bs,t].every(r=>r.left>=0&&r.top>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5), min: Math.min(...bs.slice(0,-1).map(r=>Math.min(r.width,r.height))) }`);
    ok(name + ': everything on screen, keys ' + Math.round(m.min) + 'px', m.inside && m.min >= 44, JSON.stringify(m));
    if (/landscape 844/.test(name)) await shot('phone-landscape');
  }
  dbg.detach();
}

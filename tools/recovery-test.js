/* A web view that throws paints nothing. The user sees a dark rectangle, files
   no report because there is nothing to report from, and App Review calls it a
   crash. The boot guard exists so that the one state nobody can act on - a
   blank screen - is replaced by one they can: their data still saveable, the
   error legible, and somewhere to send it.

   Three things have to hold:
     a healthy app      never shows the panel, however slow it is to start
     a broken app       always does, and can still save the data
     either way         the report carries no board content                  */
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os');
const { pathToFileURL } = require('url');
const INDEX = 'C:/Users/justi/OneDrive/Desktop/Embedded/app/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (l, c, d = '') => { if (c) { pass++; console.log('  PASS  ' + l); } else { fail++; console.log('  FAIL  ' + l + '  ' + d); } };

/* A copy of the real page with one call broken, so the failure is the app's own
   rather than something the test stages afterwards.

   The copy has to sit beside index.html, not in the temp directory: a custom
   session will not load a file: URL from outside the app's own folder, and the
   copy shares the real page's origin here, which is what makes its localStorage
   the same localStorage. Removed again in the finally at the bottom. */
const scratch = [];
function variant(tag, edits){
  let src = fs.readFileSync(INDEX, 'utf8');
  for (const [find, replace] of edits){
    if (!src.includes(find)) throw new Error('anchor missing from index.html: ' + find);
    src = src.replace(find, replace);
  }
  const out = path.join(path.dirname(INDEX), '.variant-' + tag + '.html');
  fs.writeFileSync(out, src, 'utf8');
  scratch.push(out);
  return out;
}
const BREAK_BOOT = ['load(); applyTheme();', 'load(); notAFunction(); applyTheme();'];
/* Stands in for the iOS shell: the same message handler the Swift side
   registers, recording what it is sent instead of acting on it. */
const FAKE_IOS = ['<body>', '<body><script>window.__sent=[];window.webkit={messageHandlers:{embedded:{postMessage:m=>window.__sent.push(m)}}};</script>'];
const cleanUp = () => scratch.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });

/* One window for the whole run, navigated between pages. Destroying a window
   and opening another makes the next file: load fail outright under Electron
   here, which looks exactly like the bug being tested and is not one. */
let win;
const go = async (file, ms) => { await win.loadURL(pathToFileURL(file).href); await sleep(ms); };
const ev = js => win.webContents.executeJavaScript('(() => {' + js + '})()');

app.whenReady().then(async () => {
  win = new BrowserWindow({ show: false, width: 1100, height: 800, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false, session: session.fromPartition('r-' + Date.now()) } });

  console.log('--- a healthy app never shows the panel ---');
  await go(INDEX, 2500);
  const g1 = await ev(`return {booted: window.__embBooted===true,
    hidden: document.getElementById('recovery').hidden,
    errs: (window.__embErrors||[]).map(e=>e.kind+': '+e.msg)};`);
  ok('the app reports itself booted', g1.booted);
  ok('the panel stays hidden', g1.hidden === true);
  ok('and nothing errored on the way up', g1.errs.length === 0, g1.errs.join(' | '));

  /* The watchdog fires at 8s. A page that is merely slow must outlive it, so
     this waits past the deadline rather than trusting the flag. */
  console.log('--- and still does not after the watchdog deadline ---');
  await sleep(7000);
  const g2 = await ev(`return document.getElementById('recovery').hidden;`);
  ok('still hidden 9s in', g2 === true);

  console.log('--- a boot that throws shows it instead of a blank page ---');
  await go(variant('boot', [BREAK_BOOT]), 2500);
  const b1 = await ev(`const r=document.getElementById('recovery');
    return {shown: r.hidden===false,
            booted: window.__embBooted===true,
            what: document.getElementById('recWhat').textContent,
            buttons: [...r.querySelectorAll('button')].map(b=>b.textContent)};`);
  ok('the panel is shown', b1.shown, 'hidden=' + !b1.shown);
  ok('and the app does not claim to have booted', b1.booted === false);
  ok('it offers a retry, a backup, a copy and a report',
     ['Try again','Save a backup','Copy the details','Report a problem'].every(t => b1.buttons.includes(t)),
     b1.buttons.join(','));
  ok('the error itself is named', /notAFunction/.test(b1.what), b1.what.slice(0, 120));
  /* The page is a file: URL, so an unscrubbed stack names the whole path -
     which on a desktop contains the account name, in a report meant to be
     pasted into a public issue. */
  ok('but no file path reaches the report',
     !/file:|[A-Za-z]:[\/]|Users[\/]/.test(b1.what),
     (b1.what.match(/\S*(?:file:|Users)\S*/) || [''])[0]);
  ok('while the filename and line survive', /\.html:\d+/.test(b1.what),
     (b1.what.match(/\S*\.html\S*/) || ['none'])[0]);
  ok('so is the version', /^Embedded \S+ \(/.test(b1.what), b1.what.split('\n')[0]);

  /* The whole point of the backup button: the data is reachable from the panel
     without any of the app's own code having run. */
  const b2 = await ev(`const raw=localStorage.getItem('embedded.v1');
    return {stored: !!raw, counted: /data \\d+ board/.test(document.getElementById('recWhat').textContent)};`);
  ok('the stored data is still readable from the panel', b2.stored === true);
  ok('and the report says how much there is', b2.counted === true);

  /* On iOS a link cannot save a file; the only way out of a web view is the
     share sheet, through the shell. The bridge outlives the app's script, so
     the panel has to use it - otherwise the one button that matters most does
     nothing on the one platform under review. */
  console.log('--- on iOS, the dead app can still hand the data to the share sheet ---');
  await go(variant('ios-boot', [FAKE_IOS, BREAK_BOOT]), 2500);
  const i1 = await ev(`
    const stored=localStorage.getItem('embedded.v1');
    window.__sent.length=0;
    document.getElementById('recSave').click();
    document.getElementById('recCopy').click();
    const share=window.__sent.find(m=>m.cmd==='share'), copy=window.__sent.find(m=>m.cmd==='copy');
    return {shown: !document.getElementById('recovery').hidden,
            share: !!share, name: share&&share.name, whole: !!share && share.text===stored && stored.length>50,
            copy: !!copy && /^Embedded /.test(copy.text)};`);
  ok('the panel shows inside the shell too', i1.shown);
  ok('Save a backup goes to the share sheet', i1.share, 'no share message sent');
  ok('as a dated .json file', /^embedded-backup-\d{4}-\d\d-\d\d\.json$/.test(i1.name || ''), i1.name);
  ok('carrying the stored boards byte for byte', i1.whole);
  ok('Copy the details goes to the native clipboard', i1.copy);

  console.log('--- the app only names sync providers that work on the device ---');
  await go(variant('ios', [FAKE_IOS]), 2500);
  const n1 = await ev(`buildShareMenu(document.getElementById('shareMenu'));
    return {booted: window.__embBooted===true, note: document.querySelector('#shareMenu .note').textContent};`);
  ok('the app boots inside the stand-in shell', n1.booted);
  ok('on iOS the sync note points at iCloud Drive', /iCloud Drive/.test(n1.note), n1.note);
  ok('and does not offer OneDrive, which iOS cannot pick', !/OneDrive/.test(n1.note), n1.note);
  await go(INDEX, 2500);
  const n2 = await ev(`buildShareMenu(document.getElementById('shareMenu'));
    return document.querySelector('#shareMenu .note').textContent;`);
  ok('elsewhere it still does', /OneDrive/.test(n2), n2);

  console.log('--- the report carries no board content ---');
  await go(INDEX, 2500);
  const p1 = await ev(`
    const b=newBoard('Acme merger','free'); S.boards=[b]; S.current=b.id;
    const n=createNode({title:'SECRETTITLE'}); n.desc='SECRETNOTE'; n.tags=['SECRETTAG'];
    save(false,false); renderAll(); persistLocal();
    const d=window.__embDiagnostics();
    return {d, leaks:['SECRETTITLE','SECRETNOTE','SECRETTAG','Acme'].filter(w=>d.includes(w))};`);
  ok('no title, note, tag or board name reaches the report', p1.leaks.length === 0, p1.leaks.join(','));
  ok('but the counts do', /data 1 board\(s\), \d+ topic\(s\)/.test(p1.d), p1.d.split('\n').find(l => l.startsWith('data')));

  console.log('--- errors are kept, and outlive a reload ---');
  const p2 = await ev(`
    window.__embNote('test','A deliberate failure','tools/recovery-test.js');
    return JSON.parse(localStorage.getItem('embedded.errors')||'[]').length;`);
  ok('an error is written to storage', p2 >= 1, 'count=' + p2);
  await win.webContents.reload(); await sleep(2200);
  const p3 = await ev(`return window.__embDiagnostics();`);
  ok('and is still in the report after a reload', /A deliberate failure/.test(p3));
  ok('the reload itself was clean', /No errors recorded|A deliberate failure/.test(p3) && (await ev('return window.__embBooted===true')));

  console.log('--- support is reachable from the app ---');
  const m = await ev(`
    buildShareMenu(document.getElementById('shareMenu'));
    const labels=[...document.querySelectorAll('#shareMenu button')].map(b=>b.textContent);
    return labels;`);
  ok('the menu offers a privacy policy', m.some(l => /Privacy policy/.test(l)), m.join(' / '));
  ok('and a way to report a problem', m.some(l => /Report a problem/.test(l)));
  ok('and the guide', m.some(l => /How to use Embedded/.test(l)));

  const dlg = await ev(`
    reportProblem();
    const ov=[...document.querySelectorAll('.overlay')].pop();
    const txt=ov.textContent, diag=ov.querySelector('.diag').textContent;
    ov.remove();
    return {hasDiag: diag.startsWith('Embedded '),
            says: /no servers/i.test(txt),
            leaks:['SECRETTITLE','SECRETNOTE','Acme'].filter(w=>txt.includes(w))};`);
  ok('the report dialog shows exactly what will be sent', dlg.hasDiag);
  ok('and says the app sends nothing itself', dlg.says);
  ok('and leaks no board content either', dlg.leaks.length === 0, dlg.leaks.join(','));

  /* The privacy policy says the wipe erases the error notes too, and a wipe
     that left the pre-rename key behind would have load() read the old boards
     straight back in on the next start. */
  console.log('--- wiping the device wipes all of it ---');
  await ev(`
    localStorage.setItem('ideamap.v1', JSON.stringify({boards:[{id:'old',name:'GHOSTBOARD',nodes:[],edges:[]}]}));
    window.__embNote('test','left over','');
    wipe(); setTimeout(() => document.getElementById('askYes').click(), 150); return 1;`);
  await sleep(3200);
  const w1 = await ev(`return {errors: localStorage.getItem('embedded.errors'), legacy: localStorage.getItem('ideamap.v1'),
    ghost: S.boards.some(b => b.name === 'GHOSTBOARD'), booted: window.__embBooted === true,
    fresh: S.boards.length === 1 && S.boards[0].name === 'Welcome to Embedded'};`);
  ok('the error notes are gone', w1.errors === null, String(w1.errors).slice(0, 80));
  ok('so is the pre-rename store', w1.legacy === null);
  ok('and no old board comes back from it', w1.ghost === false);
  ok('the app restarts onto the welcome board', w1.booted && w1.fresh);

  cleanUp();
  console.log('');
  console.log(pass + ' passed, ' + fail + ' failed');
  app.exit(fail ? 1 : 0);
}).catch(e => { cleanUp(); console.error(e); app.exit(1); });

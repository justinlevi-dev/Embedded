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
function brokenCopy(find, replace, tag){
  const src = fs.readFileSync(INDEX, 'utf8');
  if (!src.includes(find)) throw new Error('anchor missing from index.html: ' + find);
  const out = path.join(path.dirname(INDEX), '.broken-' + tag + '.html');
  fs.writeFileSync(out, src.replace(find, replace), 'utf8');
  scratch.push(out);
  return out;
}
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
  await go(brokenCopy('load(); applyTheme();', 'load(); notAFunction(); applyTheme();', 'boot'), 2500);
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
  ok('so is the version', /^Embedded \S+ \(/.test(b1.what), b1.what.split('\n')[0]);

  /* The whole point of the backup button: the data is reachable from the panel
     without any of the app's own code having run. */
  const b2 = await ev(`const raw=localStorage.getItem('embedded.v1');
    return {stored: !!raw, counted: /data \\d+ board/.test(document.getElementById('recWhat').textContent)};`);
  ok('the stored data is still readable from the panel', b2.stored === true);
  ok('and the report says how much there is', b2.counted === true);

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

  cleanUp();
  console.log('');
  console.log(pass + ' passed, ' + fail + ' failed');
  app.exit(fail ? 1 : 0);
}).catch(e => { cleanUp(); console.error(e); app.exit(1); });

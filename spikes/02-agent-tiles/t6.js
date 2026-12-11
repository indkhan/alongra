// T6: three separate headless Chrome profiles at once (the real ADR 0026 shape), plain node.
// Measures launch time, RAM, CPU, screencast fps with all agents working, and a take-over of one
// profile while the other two keep going.  Run: node t6.js   (writes results/t6.json)
const os = require('os'), fs = require('fs'), path = require('path'), {execFileSync} = require('child_process');
const chromeLib = require('./chrome'), server = require('./server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = path.join(__dirname, 'results');
const PROF = path.join(__dirname, 'profile', 't6');

function procStats(dirs) { // sum working set (MB) and cpu seconds for every process whose command line holds a profile dir
  const ps = `$d=@(${dirs.map(d => `'${path.basename(d)}'`).join(',')}); Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | ForEach-Object { $c=$_.CommandLine; $i=-1; for($k=0;$k -lt $d.Count;$k++){ if($c -and $c.Contains($d[$k])){$i=$k} } ; if($i -ge 0){ "$i $($_.WorkingSetSize) $($_.UserModeTime+$_.KernelModeTime)" } }`;
  const out = execFileSync('powershell', ['-NoProfile', '-Command', ps], {encoding: 'utf8'}).trim().split(/\r?\n/).filter(Boolean);
  const per = dirs.map(() => ({mb: 0, n: 0}));
  for (const l of out) { const [i, ws] = l.split(' ').map(Number); per[i].mb += ws / 2 ** 20; per[i].n++; }
  return per;
}
// Child processes (renderer, gpu) don't carry --user-data-dir on some builds, so use the process tree via cdp too.
async function totalRam(chromes) {
  let mb = 0, n = 0, cpu = 0;
  for (const c of chromes) {
    const {processInfo} = await c.cdp.send('SystemInfo.getProcessInfo');
    cpu += processInfo.reduce((a, p) => a + p.cpuTime, 0); n += processInfo.length;
  }
  return {cpu, n};
}

(async () => {
  fs.rmSync(PROF, {recursive: true, force: true});
  const {server: srv, port} = await server.start();
  const R = {env: {cores: os.cpus().length, chrome: null}, launch: [], steps: []};
  const chromes = [], tabs = [];
  const dirs = [0, 1, 2].map(i => path.join(PROF, 'agent' + i));
  const base0 = process.memoryUsage().rss;
  for (let i = 0; i < 3; i++) {
    const t0 = Date.now();
    const c = await chromeLib.launch({userDataDir: dirs[i], urls: ['about:blank']});
    chromes.push(c);
    const {targetInfos} = await c.cdp.send('Target.getTargets');
    const page = targetInfos.find(t => t.type === 'page');
    const {sessionId} = await c.cdp.send('Target.attachToTarget', {targetId: page.targetId, flatten: true});
    await c.cdp.send('Page.enable', {}, sessionId);
    await c.cdp.send('Emulation.setDeviceMetricsOverride', {width: 1262, height: 704, deviceScaleFactor: 1, mobile: false}, sessionId);
    await c.cdp.send('Page.navigate', {url: `http://127.0.0.1:${port}/form`}, sessionId);
    await sleep(500);
    const tab = {i, c, sessionId, frames: 0, bytes: 0};
    c.cdp.on('Page.screencastFrame', async (p, sid) => { if (sid !== sessionId) return; tab.frames++; tab.bytes += p.data.length * 0.75; await c.cdp.send('Page.screencastFrameAck', {sessionId: p.sessionId}, sessionId).catch(() => {}); });
    tabs.push(tab);
    R.launch.push({profile: i, readyMs: c.readyMs, toFormMs: Date.now() - t0});
    R.env.chrome = R.env.chrome || (await c.cdp.send('Browser.getVersion')).product;
  }
  const ev = (t, expr) => t.c.cdp.send('Runtime.evaluate', {expression: expr, returnByValue: true}, t.sessionId).then(r => r.result.value);
  R.ramIdleMB = procStats(dirs).map(p => ({mb: Math.round(p.mb), procs: p.n}));
  // all three agents typing + scrolling, all three tiles casting at tile size
  for (const t of tabs) { await t.c.cdp.send('Page.startScreencast', {format: 'jpeg', quality: 70, maxWidth: 400, maxHeight: 224}, t.sessionId); await ev(t, `document.getElementById('ta').focus()`); }
  const typed = tabs.map(() => 0); let stop = false; const paused = tabs.map(() => false);
  const jobs = tabs.map(async t => { let n = 0; while (!stop) { if (!paused[t.i]) { await t.c.cdp.send('Input.insertText', {text: 'abcdefghij '[n++ % 11]}, t.sessionId); typed[t.i]++; } await sleep(80); } });
  const cpu0 = await totalRam(chromes), w0 = Date.now(), f0 = tabs.map(t => t.frames), b0 = tabs.map(t => t.bytes);
  await sleep(8000);
  const cpu1 = await totalRam(chromes), sec = (Date.now() - w0) / 1000;
  R.concurrent = {sec, chromeCorePct: +((cpu1.cpu - cpu0.cpu) / sec * 100).toFixed(1), fps: tabs.map((t, k) => +((t.frames - f0[k]) / sec).toFixed(1)), kBps: tabs.map((t, k) => Math.round((t.bytes - b0[k]) / sec / 1024)), typedPerSec: typed.map(n => +(n / sec).toFixed(1))};
  R.ramWorkingMB = procStats(dirs).map(p => ({mb: Math.round(p.mb), procs: p.n}));
  // take over profile 1: pause its agent, owner types a word, others must keep typing
  paused[1] = true; await sleep(200);
  const before = typed.slice(), len1 = await ev(tabs[1], `document.getElementById('ta').value.length`);
  await ev(tabs[1], `document.getElementById('ta').focus()`);
  for (const ch of 'OWNER') await tabs[1].c.cdp.send('Input.dispatchKeyEvent', {type: 'char', text: ch, key: ch}, tabs[1].sessionId);
  await sleep(2000);
  const after = typed.slice();
  const v1 = await ev(tabs[1], `document.getElementById('ta').value`), v0 = await ev(tabs[0], `document.getElementById('ta').value.length`), v2 = await ev(tabs[2], `document.getElementById('ta').value.length`);
  R.takeover = {pausedAgentTypedWhilePaused: after[1] - before[1], othersKeptTyping: [after[0] - before[0], after[2] - before[2]], ownerTextInPausedTab: v1.endsWith('OWNER'), len0: v0, len2: v2};
  paused[1] = false; await sleep(1000);
  R.takeover.resumedTyped = typed[1] - after[1];
  stop = true; await Promise.all(jobs);
  // what each profile keeps on its own: cookies are separate per profile (isolation check)
  await ev(tabs[0], `document.cookie='who=agent0; Max-Age=3600; Path=/'`);
  R.isolation = {agent0Cookie: await ev(tabs[0], 'document.cookie'), agent1Cookie: await ev(tabs[1], 'document.cookie'), agent2Cookie: await ev(tabs[2], 'document.cookie')};
  R.ramDelta = {ownerNodeRssMB: Math.round((process.memoryUsage().rss - base0) / 2 ** 20)};
  const stopT = Date.now(); for (const c of chromes) await chromeLib.close(c); R.closeAllMs = Date.now() - stopT;
  srv.close();
  fs.writeFileSync(path.join(OUT, 't6.json'), JSON.stringify(R, null, 2));
  console.log(JSON.stringify(R, null, 1)); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

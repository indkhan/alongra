// Electron main: runs a throwaway headless Chrome, shows its pages as live tiles,
// forwards owner input, pauses the agent on owner input. `--test` runs the spike tests.
const {app, BrowserWindow, ipcMain, clipboard, screen, nativeImage} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const chromeLib = require('./chrome');
const site = require('./server');
const tests = require('./tests');

const TEST = process.argv.includes('--test');
const PROFILE = path.join(__dirname, 'profile');           // throwaway profile, never the owner's
const QUALITY = Number(process.env.TILE_QUALITY || 70);

const S = {
  chrome: null, win: null, base: '', tiles: [], log: [],
  quality: QUALITY, fullRes: false,
};
const TILE_PAGES = [{path: '/form', title: 'Form · bank transfer'}, {path: '/scroll', title: 'Scroll · article'}, {path: '/text', title: 'Text · agent notes'}];

const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); S.log.push(s); console.log(s); };

// ---------- Chrome + tiles ----------
async function startChrome(headless = true, urls = ['about:blank']) {
  S.chrome = await chromeLib.launch({userDataDir: PROFILE, headless, urls, windowSize: headless ? '1280,800' : '900,600'});
  const cdp = S.chrome.cdp;
  cdp.on('Page.screencastFrame', (p, sid) => onFrame(p, sid));
  cdp.on('Page.frameNavigated', (p, sid) => { const t = S.tiles.find(x => x.session === sid); if (t && !p.frame.parentId) t.url = p.frame.url; });
  cdp.on('Target.detachedFromTarget', p => { const t = S.tiles.find(x => x.session === p.sessionId); if (t) { t.session = null; t.casting = false; } });
  return S.chrome;
}

async function attachTile(t, targetId) {
  const cdp = S.chrome.cdp;
  const {sessionId} = await cdp.send('Target.attachToTarget', {targetId, flatten: true});
  t.session = sessionId; t.targetId = targetId; t.casting = false;
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
}

async function openTile(i, url) {
  const t = S.tiles[i] || (S.tiles[i] = {i, frames: 0, bytes: 0, paused: false, waiters: [], frameWaiters: [], visible: false, w: 400, h: 250, lat: []});
  const {targetId} = await S.chrome.cdp.send('Target.createTarget', {url, newWindow: true});
  await attachTile(t, targetId);
  t.url = url;
  return t;
}

function onFrame(p, sid) {
  const t = S.tiles.find(x => x.session === sid); if (!t) return;
  const now = Date.now();
  // Chrome sends the next frame only after the ack, so delaying the ack caps the tile's fps.
  const ack = () => S.chrome.cdp.send('Page.screencastFrameAck', {sessionId: p.sessionId}, sid).catch(() => {});
  if (S.maxFps) { const wait = Math.max(0, (t.lastAckAt || 0) + 1000 / S.maxFps - now); setTimeout(() => { t.lastAckAt = Date.now(); ack(); }, wait); } else ack();
  t.frames++; t.bytes += p.data.length * 3 / 4; t.lastFrame = p; t.lastFrameAt = now;
  const ws = t.frameWaiters; t.frameWaiters = []; ws.forEach(f => f(now));
  if (S.win && !S.win.isDestroyed()) S.win.webContents.send('frame', {i: t.i, data: Buffer.from(p.data, 'base64'), meta: p.metadata});
}
const nextFrame = (t, timeout = 3000) => new Promise(r => { const to = setTimeout(() => r(null), timeout); t.frameWaiters.push(at => { clearTimeout(to); r(at); }); });

async function startCast(t) {
  if (!t.session) return;
  const w = S.fullRes ? 1280 : t.w, h = S.fullRes ? 800 : t.h;
  if (t.casting && t.castW === w && t.castH === h && t.castNth === (S.nth || 1)) return;
  if (t.casting) await S.chrome.cdp.send('Page.stopScreencast', {}, t.session).catch(() => {});
  await S.chrome.cdp.send('Page.startScreencast', {format: 'jpeg', quality: S.quality, maxWidth: w, maxHeight: h, everyNthFrame: S.nth || 1}, t.session);
  t.casting = true; t.castW = w; t.castH = h; t.castNth = S.nth || 1;
}
async function stopCast(t) {
  if (!t.casting || !t.session) { t.casting = false; return; }
  t.casting = false;
  await S.chrome.cdp.send('Page.stopScreencast', {}, t.session).catch(() => {});
}
// Serialized per tile so a quick hide/show can't leave a stale screencast running.
function syncCast(t) {
  t.castQ = (t.castQ || Promise.resolve()).then(() => (t.visible && !t.out && t.w > 0 && t.h > 0) ? startCast(t) : stopCast(t)).catch(e => log('cast error', e.message));
  return t.castQ;
}

// ---------- owner take-over ----------
function setPaused(t, paused) {
  if (t.paused === paused) return;
  t.paused = paused; t.pausedAt = paused ? Date.now() : null;
  S.win.webContents.send('paused', {i: t.i, paused});
  if (!paused) { const w = t.waiters; t.waiters = []; w.forEach(f => f()); }
}
const OWNER_KINDS = new Set(['key', 'char', 'insertText', 'copy']);

async function handleInput({i, kind, p, ts}) {
  const t = S.tiles[i]; if (!t || !t.session) return;
  const cdp = S.chrome.cdp, sid = t.session;
  const recv = Date.now();
  try {
    if (kind === 'mouse') {
      const q = {...p}; if (q.type !== 'mouseWheel') { delete q.deltaX; delete q.deltaY; }
      if (q.type === 'mouseWheel') { q.button = 'none'; }
      await cdp.send('Input.dispatchMouseEvent', q, sid);
    } else if (kind === 'key') {
      await cdp.send('Input.dispatchKeyEvent', p, sid);
    } else if (kind === 'char') {
      const {text, code, keyCode} = p;
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', text, unmodifiedText: text, key: text, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode}, sid);
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: text, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode}, sid);
    } else if (kind === 'insertText') {
      await cdp.send('Input.insertText', {text: p.text}, sid);
    } else if (kind === 'copy') {
      // headless Chrome has its own clipboard; mirror the page selection to the owner's clipboard
      const r = await cdp.send('Runtime.evaluate', {returnByValue: true, expression: `(() => { const a = document.activeElement; if (a && typeof a.selectionStart === 'number' && a.selectionEnd > a.selectionStart) return a.value.substring(a.selectionStart, a.selectionEnd); return String(getSelection()); })()`}, sid);
      if (r.result.value) await clipboard.writeText(r.result.value); // async in Electron 45
    }
  } catch (e) { log('input error', kind, e.message); }
  if (kind === 'char' || kind === 'key') {
    const done = Date.now();
    nextFrame(t, 1000).then(at => t.lat.push({ipc: recv - ts, cdp: done - recv, toFrame: at ? at - ts : null}));
  }
}

// ---------- the "agent" ----------
// A stand-in agent that types into the page through CDP. It checks the pause flag before each step.
async function agentType(t, {selector, text, delay = 40, onStep}) {
  const cdp = S.chrome.cdp;
  const focus = () => cdp.send('Runtime.evaluate', {expression: `document.querySelector(${JSON.stringify(selector)}).focus()`}, t.session);
  await focus();
  const stats = {pauses: 0, pausedMs: 0, typedWhilePaused: 0};
  for (const ch of text) {
    if (t.paused) {
      const at = Date.now(); stats.pauses++;
      stats.noticedAfterMs = at - t.ownerInputAt;
      await new Promise(r => t.waiters.push(r));
      stats.pausedMs += Date.now() - at;
      await focus(); // the owner may have moved focus: re-establish the agent's context before continuing
    }
    await cdp.send('Input.insertText', {text: ch}, t.session);
    if (t.paused) stats.typedWhilePaused++; // a step that was already in flight when the owner took over
    onStep && onStep();
    await sleep(delay);
  }
  return stats;
}

// ---------- open in window ----------
// Close the headless instance and reopen the same profile as a normal window, same URLs.
async function popOut() {
  const urls = S.tiles.map(t => t.url);
  for (const t of S.tiles) { t.out = true; await syncCast(t); S.win.webContents.send('out', {i: t.i, out: true}); }
  const t0 = Date.now();
  await chromeLib.close(S.chrome);
  const closedMs = Date.now() - t0;
  await startChrome(false, urls);
  const targets = await waitForPages(urls.length);
  // keep CDP sessions on the headed tabs (the tile could even keep mirroring them)
  const used = new Set();
  for (const t of S.tiles) {
    const ti = targets.find(x => x.url === t.url && !used.has(x.targetId));
    if (ti) { used.add(ti.targetId); await attachTile(t, ti.targetId); }
  }
  return {urls, closedMs, readyMs: Date.now() - t0, chromeReadyMs: S.chrome.readyMs};
}

// Back to headless. With carry=true, state that a relaunch loses is copied over by code:
// session cookies, sessionStorage, form field values and scroll position.
const SNAP = `(() => ({ss: Object.fromEntries(Object.keys(sessionStorage).map(k => [k, sessionStorage.getItem(k)])),
  fields: Array.from(document.querySelectorAll('input[id],textarea[id]')).filter(e => e.type !== 'password').map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value]),
  scroll: [scrollX, scrollY]}))()`;
async function popIn(urls, {carry = false} = {}) {
  const t0 = Date.now();
  let cookies = null; const snaps = [];
  if (carry) {
    cookies = (await S.chrome.cdp.send('Storage.getCookies')).cookies;
    for (const t of S.tiles) snaps.push(t.session ? (await S.chrome.cdp.send('Runtime.evaluate', {expression: SNAP, returnByValue: true}, t.session)).result.value : null);
    urls = S.tiles.map(t => t.url || urls[t.i]);
  }
  await chromeLib.close(S.chrome);
  await startChrome(true);
  if (cookies) await S.chrome.cdp.send('Storage.setCookies', {cookies});
  for (let k = 0; k < S.tiles.length; k++) await openTile(k, urls[k]);
  if (carry) {
    await sleep(300);
    for (const t of S.tiles) {
      const sn = snaps[t.i]; if (!sn) continue;
      await waitLoaded(t);
      await S.chrome.cdp.send('Runtime.evaluate', {expression: `((sn) => { for (const [k, v] of Object.entries(sn.ss)) sessionStorage.setItem(k, v);
        for (const [id, v] of sn.fields) { const e = document.getElementById(id); if (!e) continue; if (e.type === 'checkbox') e.checked = v; else e.value = v; }
        scrollTo(sn.scroll[0], sn.scroll[1]); })(${JSON.stringify(sn)})`}, t.session);
    }
  }
  for (const t of S.tiles) { t.out = false; S.win.webContents.send('out', {i: t.i, out: false}); await syncCast(t); }
  const {targetInfos} = await S.chrome.cdp.send('Target.getTargets');
  for (const ti of targetInfos) if (ti.type === 'page' && ti.url === 'about:blank') await S.chrome.cdp.send('Target.closeTarget', {targetId: ti.targetId}).catch(() => {});
  return {readyMs: Date.now() - t0, carriedCookies: cookies ? cookies.length : 0};
}
async function waitLoaded(t) {
  for (let k = 0; k < 100; k++) {
    try { const r = await S.chrome.cdp.send('Runtime.evaluate', {expression: 'document.readyState', returnByValue: true}, t.session); if (r.result.value === 'complete') return; } catch {}
    await sleep(50);
  }
}
async function waitForPages(n) {
  for (let k = 0; k < 100; k++) {
    const {targetInfos} = await S.chrome.cdp.send('Target.getTargets');
    const pages = targetInfos.filter(x => x.type === 'page' && x.url.startsWith(S.base));
    if (pages.length >= n) return pages;
    await sleep(100);
  }
  return [];
}

// ---------- metrics ----------
async function cpuSnapshot() {
  const {processInfo} = await S.chrome.cdp.send('SystemInfo.getProcessInfo');
  const chrome = processInfo.reduce((a, p) => a + p.cpuTime, 0);
  const em = app.getAppMetrics();
  const electron = em.reduce((a, m) => a + (m.cpu.cumulativeCPUUsage || 0), 0);
  return {chrome, electron, at: Date.now(), nChrome: processInfo.length, nElectron: em.length};
}

// ---------- IPC ----------
ipcMain.on('input', (_e, m) => {
  const t = S.tiles[m.i]; if (!t) return;
  // owner input pauses the agent at once (before the input is even forwarded)
  const owner = OWNER_KINDS.has(m.kind) || (m.kind === 'mouse' && (m.p.type === 'mousePressed' || m.p.type === 'mouseWheel'));
  if (owner && !t.paused) { t.ownerInputAt = Date.now(); setPaused(t, true); }
  t.q = (t.q || Promise.resolve()).then(() => handleInput(m)); }); // keep owner input in order per tile
ipcMain.on('visible', (_e, {i, visible, w, h}) => {
  const t = S.tiles[i]; if (!t) return;
  t.visible = visible; t.w = w; t.h = h;
  syncCast(t);
});
ipcMain.on('handback', (_e, {i}) => { const t = S.tiles[i]; if (t) setPaused(t, false); });
ipcMain.on('popout', async () => {
  if (TEST || S.popped) return;
  S.popped = true;
  const r = await popOut();
  // hand back when the owner closes the window
  S.chrome.proc.once('exit', async () => { await popIn(r.urls); S.popped = false; });
});

// ---------- app ----------
app.whenReady().then(async () => {
  const {server, port} = await site.start(0);
  S.server = server; S.base = `http://127.0.0.1:${port}`;
  await startChrome(true);
  for (let k = 0; k < TILE_PAGES.length; k++) await openTile(k, S.base + TILE_PAGES[k].path);
  // close the default blank tab
  const {targetInfos} = await S.chrome.cdp.send('Target.getTargets');
  for (const ti of targetInfos) if (ti.type === 'page' && ti.url === 'about:blank') await S.chrome.cdp.send('Target.closeTarget', {targetId: ti.targetId}).catch(() => {});

  const wa = screen.getPrimaryDisplay().workArea;
  const W = 1010, H = 280;
  S.win = new BrowserWindow({
    width: W, height: H, x: wa.x + wa.width - W - 10, y: wa.y + wa.height - H - 10, alwaysOnTop: TEST, skipTaskbar: TEST,
    title: 'Agent wall (spike)', backgroundColor: '#1d1f23', autoHideMenuBar: true,
    webPreferences: {preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true},
  });
  S.win.on('close', () => log('wall window close event (closed by user or OS)'));
  S.win.webContents.on('render-process-gone', (_e, d) => log('renderer gone', d));
  S.win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) log('renderer:', e.message); });
  await S.win.loadFile(path.join(__dirname, 'wall.html'));
  S.win.webContents.send('setup', {tiles: TILE_PAGES});

  if (TEST) {
    let code = 0;
    try { await tests.run({S, app, clipboard, screen, nativeImage, sleep, log, openTile, startCast, stopCast, syncCast, nextFrame, cpuSnapshot, agentType, popOut, popIn, setPaused, chromeLib, waitLoaded}); }
    catch (e) { log('TEST CRASH', e.stack); code = 1; }
    await chromeLib.close(S.chrome).catch(() => {});
    S.server.close();
    app.exit(code);
  }
});
app.on('window-all-closed', async () => { if (S.chrome) await chromeLib.close(S.chrome).catch(() => {}); app.quit(); });

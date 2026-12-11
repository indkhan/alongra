// Spike 2 tests. Run with `npm test`. Writes results/results.json and saved frames.
const fs = require('fs');
const path = require('path');
const os = require('os');
const jsQR = require('jsqr');

const OUT = path.join(__dirname, 'results');

async function run(c) {
  const {S, app, clipboard, screen, nativeImage, sleep, log, nextFrame, cpuSnapshot, agentType, popOut, popIn, setPaused, waitLoaded} = c;
  fs.mkdirSync(OUT, {recursive: true});
  const R = {env: {}, t1: {}, t2: {checks: []}, t3: {}, t4: [], t5: {}};
  const wc = S.win.webContents;
  const wv = expr => wc.executeJavaScript(expr);
  const ev = async (i, expr) => { const r = await S.chrome.cdp.send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true}, S.tiles[i].session); if (r.exceptionDetails) throw new Error(expr + ': ' + JSON.stringify(r.exceptionDetails.exception?.description)); return r.result.value; };
  const check = (sect, name, pass, got, want) => { sect.checks.push({name, pass: !!pass, got, want}); log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(got)); };
  const focusWin = () => { S.win.show(); S.win.focus(); wc.focus(); };
  const setContent = (w, h) => S.win.setContentSize(w, h);
  async function navigate(i, url) { await S.chrome.cdp.send('Page.navigate', {url}, S.tiles[i].session); await sleep(200); await waitLoaded(S.tiles[i]); S.tiles[i].url = url; }
  async function nudge(i) { await ev(i, `(() => { const c = document.getElementById('counter'); c.style.display = 'block'; c.textContent = Date.now(); })()`).catch(() => {}); }

  // ---- input helpers: real Electron input events into the wall window ----
  const send = e => wc.sendInputEvent(e);
  async function clickPage(i, px, py, opts = {}) {
    const r = await wv(`__tileRect(${i})`);
    const x = Math.round(r.x + px * r.w / r.dw), y = Math.round(r.y + py * r.h / r.dh);
    send({type: 'mouseMove', x, y});
    send({type: 'mouseDown', x, y, button: 'left', clickCount: 1});
    send({type: 'mouseUp', x, y, button: 'left', clickCount: 1});
    await sleep(opts.wait ?? 150);
    return {x, y, r};
  }
  async function clickWin(x, y) { x = Math.round(x); y = Math.round(y); send({type: 'mouseMove', x, y}); send({type: 'mouseDown', x, y, button: 'left', clickCount: 1}); send({type: 'mouseUp', x, y, button: 'left', clickCount: 1}); await sleep(150); }
  async function typeText(str, gap = 25) {
    for (const ch of str) {
      if (/[a-zA-Z0-9 ]/.test(ch)) {
        const kc = ch === ' ' ? 'Space' : ch;
        const m = /[A-Z]/.test(ch) ? ['shift'] : [];
        send({type: 'keyDown', keyCode: kc, modifiers: m});
        send({type: 'char', keyCode: ch, modifiers: m});
        send({type: 'keyUp', keyCode: kc, modifiers: m});
      } else {
        send({type: 'char', keyCode: ch});
      }
      await sleep(gap);
    }
    await sleep(300);
  }
  async function key(name, modifiers = [], n = 1) {
    for (let k = 0; k < n; k++) { send({type: 'keyDown', keyCode: name, modifiers}); send({type: 'keyUp', keyCode: name, modifiers}); await sleep(40); }
    await sleep(250);
  }

  // ---- environment ----
  const d = screen.getPrimaryDisplay();
  const ver = await S.chrome.cdp.send('Browser.getVersion');
  R.env = {chrome: ver.product, electron: process.versions.electron, cores: os.cpus().length, cpu: os.cpus()[0].model, scaleFactor: d.scaleFactor, display: `${d.size.width}x${d.size.height} DIP`, chromeReadyMs: S.chrome.readyMs, ram: Math.round(os.totalmem() / 2 ** 30) + ' GB'};
  log('env', R.env);
  focusWin();
  await sleep(1500);

  // ================= T1: three tiles, CPU, fps, stop when hidden =================
  if (!process.env.SKIP_T1) {
    const cores = R.env.cores;
    async function measure(label, ms = 10000) {
      await sleep(1500);
      const f0 = S.tiles.map(t => ({frames: t.frames, bytes: t.bytes}));
      const d0 = await wv('__drawn()');
      const a = await cpuSnapshot(); await sleep(ms); const b = await cpuSnapshot();
      const d1 = await wv('__drawn()');
      const sec = (b.at - a.at) / 1000;
      const chromePct = (b.chrome - a.chrome) / sec * 100, electronPct = (b.electron - a.electron) / sec * 100;
      const row = {label, sec: +sec.toFixed(1), chromeCorePct: +chromePct.toFixed(1), electronCorePct: +electronPct.toFixed(1),
        totalCorePct: +(chromePct + electronPct).toFixed(1), machinePct: +((chromePct + electronPct) / cores).toFixed(2),
        casting: S.tiles.map(t => t.casting),
        fps: S.tiles.map((t, k) => +((t.frames - f0[k].frames) / sec).toFixed(1)),
        drawnFps: d1.map((x, k) => +((x - d0[k]) / sec).toFixed(1)),
        kBps: S.tiles.map((t, k) => Math.round((t.bytes - f0[k].bytes) / sec / 1024)),
        frameSize: S.tiles.map(t => t.lastFrame ? `${t.lastFrame.metadata.deviceWidth}x${t.lastFrame.metadata.deviceHeight}@${t.castW}x${t.castH}` : null)};
      log('T1', row); R.t1.rows = R.t1.rows || []; R.t1.rows.push(row);
      return row;
    }
    const anim = async on => { for (let k = 0; k < 3; k++) await ev(k, `__anim(${on})`); };
    const hide = async list => { for (let k = 0; k < 3; k++) await wv(`__hideTile(${k}, ${list.includes(k)})`); };

    await anim(true);
    await hide([0, 1, 2]); await measure('busy pages, 0 tiles visible');
    await hide([]); await measure('busy pages, 3 tiles visible');
    await hide([1, 2]); await measure('busy pages, 1 tile visible');
    await hide([]);
    S.win.minimize(); await sleep(1500);
    R.t1.minimized = {visibility: await wv('__visibility()'), casting: S.tiles.map(t => t.casting)};
    await measure('busy pages, window minimized');
    S.win.restore(); focusWin(); await sleep(1500);
    R.t1.restored = {visibility: await wv('__visibility()'), casting: S.tiles.map(t => t.casting)};
    S.fullRes = true; for (const t of S.tiles) await c.startCast(t);
    await measure('busy pages, 3 visible, full-res frames (1280x800)');
    S.fullRes = false; for (const t of S.tiles) await c.startCast(t);
    S.maxFps = 10; await measure('busy pages, 3 visible, capped at 10 fps (delayed ack)'); S.maxFps = 0;
    S.nth = 6; for (const t of S.tiles) await c.startCast(t);
    await measure('busy pages, 3 visible, everyNthFrame 6');
    S.nth = 0; for (const t of S.tiles) await c.startCast(t);
    await anim(false);
    await measure('static pages, 3 tiles visible');

    // realistic: an agent typing ~12 chars/s in each tile
    let stop = false;
    const work = async (i, sel) => { await ev(i, `document.querySelector('${sel}') ? document.querySelector('${sel}').focus() : 0`); let n = 0; while (!stop) { await S.chrome.cdp.send('Input.insertText', {text: 'abcdefghij '[n++ % 11]}, S.tiles[i].session); await sleep(80); } };
    const scroller = async () => { let n = 0; while (!stop) { await S.chrome.cdp.send('Input.dispatchMouseEvent', {type: 'mouseWheel', x: 400, y: 400, deltaX: 0, deltaY: (n++ % 40) < 20 ? 60 : -60}, S.tiles[1].session); await sleep(80); } };
    const jobs = [work(0, '#ta'), scroller(), work(2, '#agentbox')];
    await measure('agent working (typing/scrolling), 3 visible');
    await hide([0, 1, 2]);
    await measure('agent working (typing/scrolling), 0 visible');
    await hide([]);
    stop = true; await Promise.all(jobs);
    await ev(0, `document.getElementById('ta').value = ''`); await ev(2, `document.getElementById('agentbox').value = ''`);
  }

  // ================= T2: typing and clicks =================
  {
    const T = R.t2;
    for (const k of [1, 2]) await wv(`__hideTile(${k}, true)`);
    focusWin();
    // click precision at two tile sizes
    T.clicks = [];
    for (const W of [320, 800]) {
      await wv(`__setTileWidth(0, ${W})`); setContent(W + 16, Math.round(W * 704 / 1262) + 46); await sleep(800);
      await nudge(0); await nextFrame(S.tiles[0], 1500);
      for (const id of ['t_tl', 't_tr', 't_bl', 't_br', 't_mid', 'agree', 'f2']) {
        const b = await ev(0, `(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height}; })()`);
        await clickPage(0, b.x, b.y);
        const last = await ev(0, `__clicks[__clicks.length - 1]`);
        const err = last ? Math.hypot(last.x - b.x, last.y - b.y) : null;
        T.clicks.push({tileW: W, id, size: `${b.w}x${b.h}`, hit: last && last.id === id, errPx: err == null ? null : +err.toFixed(1)});
      }
    }
    log('clicks', T.clicks);
    const agreeChecked = await ev(0, `document.getElementById('agree').checked`);
    for (const W of [320, 800]) {
      const rows = T.clicks.filter(x => x.tileW === W);
      check(T, `clicks land on target, tile ${W} CSS px wide (${(W / 1280).toFixed(2)}x, scale ${R.env.scaleFactor})`, rows.every(x => x.hit), {hits: rows.filter(x => x.hit).length + '/' + rows.length, maxErrPagePx: Math.max(...rows.map(x => x.errPx))}, 'all hit');
    }
    check(T, 'checkbox toggled by two tile clicks (both sizes) -> unchecked', agreeChecked === false, agreeChecked, false);

    // typing at the small tile size (the harder mapping case)
    await wv(`__setTileWidth(0, 480)`); setContent(496, 346); await sleep(800);
    const f1 = await ev(0, `(() => { const r = document.getElementById('f1').getBoundingClientRect(); return {x: r.left + 20, y: r.top + r.height / 2}; })()`);
    await clickPage(0, f1.x, f1.y);
    const LONG = 'Grüße aus Köln, Straße 12 – ÄÖÜ äöüß! @#€ {[]} 1234567890 The quick brown fox jumps over the lazy dog.';
    S.tiles[0].lat = [];
    const tType = Date.now();
    await typeText(LONG, 30);
    T.typeMs = Date.now() - tType;
    let v = await ev(0, `document.getElementById('f1').value`);
    check(T, `long string with umlauts typed (${[...LONG].length} chars)`, v === LONG, v, LONG);
    await key('Backspace', [], 4);
    v = await ev(0, `document.getElementById('f1').value`);
    check(T, 'Backspace x4', v === LONG.slice(0, -4), v.slice(-10), LONG.slice(0, -4).slice(-10));
    await key('Left', [], 5); await typeText('X');
    v = await ev(0, `document.getElementById('f1').value`);
    const want = LONG.slice(0, -9) + 'X' + LONG.slice(-9, -4);
    check(T, 'ArrowLeft x5 then type X', v === want, v.slice(-12), want.slice(-12));
    await key('End'); await key('Tab');
    const act = await ev(0, `document.activeElement.id`);
    check(T, 'Tab moves focus to next field', act === 'f2', act, 'f2');
    await typeText('zweites Feld');
    await key('a', ['control']); await typeText('ersetzt');
    v = await ev(0, `document.getElementById('f2').value`);
    check(T, 'Ctrl+A then typing replaces the field', v === 'ersetzt', v, 'ersetzt');

    // clipboard: save the owner's clipboard and restore it afterwards
    // Electron 45 clipboard API is only clear/has/readText/writeText/read/write: save and restore the text
    const saved = {text: (await clipboard.readText())};
    try {
      await clipboard.writeText('SENTINEL');
      await key('a', ['control']); await key('c', ['control']); await sleep(200);
      const cb = (await clipboard.readText());
      check(T, 'Ctrl+A, Ctrl+C in tile puts selection on the owner clipboard', cb === 'ersetzt', cb, 'ersetzt');
      await key('Tab');
      await key('v', ['control']); await sleep(200);
      v = await ev(0, `document.getElementById('f3').value`);
      check(T, 'Ctrl+V in tile pastes the owner clipboard', v === 'ersetzt', v, 'ersetzt');
      const ML = 'Zeile 1 äöüß\nZeile 2 ÄÖÜ €';
      await clipboard.writeText(ML);
      const ta = await ev(0, `(() => { const r = document.getElementById('ta').getBoundingClientRect(); return {x: r.left + 30, y: r.top + 20}; })()`);
      await clickPage(0, ta.x, ta.y);
      await key('v', ['control']); await sleep(200);
      v = await ev(0, `document.getElementById('ta').value`);
      check(T, 'multi-line paste with umlauts into textarea', v === ML, v, ML);
      await key('Enter'); await typeText('Zeile 3');
      v = await ev(0, `document.getElementById('ta').value`);
      check(T, 'Enter in textarea makes a new line', v === ML + '\nZeile 3', JSON.stringify(v.slice(-10)), JSON.stringify((ML + '\nZeile 3').slice(-10)));

      // probe: does headless Chrome's own Ctrl+C reach the system clipboard? (bypassing the tile bridge)
      await clipboard.writeText('SENTINEL');
      const sid = S.tiles[0].session;
      await ev(0, `document.getElementById('f2').focus(); document.getElementById('f2').select()`);
      await S.chrome.cdp.send('Input.dispatchKeyEvent', {type: 'rawKeyDown', key: 'c', code: 'KeyC', windowsVirtualKeyCode: 67, modifiers: 2}, sid);
      await S.chrome.cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'c', code: 'KeyC', windowsVirtualKeyCode: 67, modifiers: 2}, sid);
      await sleep(300);
      T.headlessCopyReachesSystemClipboard = (await clipboard.readText()) !== 'SENTINEL';
      await ev(0, `document.getElementById('f3').value = ''; document.getElementById('f3').focus()`);
      await S.chrome.cdp.send('Input.dispatchKeyEvent', {type: 'rawKeyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: 2}, sid);
      await S.chrome.cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: 2}, sid);
      await sleep(300);
      T.headlessOwnPasteGives = await ev(0, `document.getElementById('f3').value`);
      log('headless clipboard probe', T.headlessCopyReachesSystemClipboard, T.headlessOwnPasteGives);
    } finally {
      if (saved.text) await clipboard.writeText(saved.text); else await clipboard.clear();
    }

    // Enter submits the form from a text field
    await clickPage(0, f1.x, f1.y); await key('Enter');
    const sub = await ev(0, `window.__submitted || 0`);
    check(T, 'Enter in text field submits the form', sub >= 1, sub, '>=1');
    const keys = await ev(0, `__keys.filter(k => ['Backspace','Tab','Enter','ArrowLeft'].includes(k.key)).map(k => k.key + ':' + k.keyCode)`);
    T.pageSawKeys = [...new Set(keys)];
    check(T, 'page sees real keydown events with key codes (Backspace 8, Tab 9, Enter 13, ArrowLeft 37)', ['Backspace:8', 'Tab:9', 'Enter:13', 'ArrowLeft:37'].every(k => T.pageSawKeys.includes(k)), T.pageSawKeys, 'all four');

    // latency: key event in the wall -> next screencast frame of the tile
    const lat = S.tiles[0].lat.filter(x => x.toFrame != null).map(x => x.toFrame).sort((a, b) => a - b);
    const cdpL = S.tiles[0].lat.map(x => x.cdp).sort((a, b) => a - b);
    const q = (arr, p) => arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * p))] : null;
    T.latency = {n: lat.length, keyToFrameMedianMs: q(lat, 0.5), keyToFrameP95Ms: q(lat, 0.95), cdpMedianMs: q(cdpL, 0.5), cdpP95Ms: q(cdpL, 0.95)};
    log('latency', T.latency);

    // wheel scroll on tile 1
    await wv(`__hideTile(0, true)`); await wv(`__hideTile(1, false)`); await wv(`__setTileWidth(1, 480)`); await sleep(600);
    const r1 = await wv(`__tileRect(1)`);
    const y0 = await ev(1, 'scrollY');
    for (let k = 0; k < 3; k++) { send({type: 'mouseWheel', x: Math.round(r1.x + r1.w / 2), y: Math.round(r1.y + r1.h / 2), deltaX: 0, deltaY: -120, wheelTicksY: -1, canScroll: true}); await sleep(120); }
    await sleep(600);
    const y1 = await ev(1, 'scrollY');
    for (let k = 0; k < 3; k++) { send({type: 'mouseWheel', x: Math.round(r1.x + r1.w / 2), y: Math.round(r1.y + r1.h / 2), deltaX: 0, deltaY: 120, wheelTicksY: 1, canScroll: true}); await sleep(120); }
    await sleep(600);
    const y2 = await ev(1, 'scrollY');
    check(T, 'mouse wheel in tile scrolls the page down and back up', y1 > y0 && y2 < y1, {y0, y1, y2}, 'y1 > y0, y2 < y1');
    // hand back tiles the test took over
    for (const t of S.tiles) setPaused(t, false);
    await wv(`__setTileWidth(1, 320)`);
  }

  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(R, null, 2));
  // ================= T3: take over / hand back =================
  {
    const T = R.t3; T.checks = [];
    for (let k = 0; k < 3; k++) await wv(`__hideTile(${k}, ${k !== 2})`);
    await wv(`__setTileWidth(2, 480)`); setContent(496, 346); await sleep(800);
    focusWin();
    const t = S.tiles[2];
    const TEXT = 'Meeting notes 10 Dec: the agent writes a long paragraph here, one character at a time, so that the owner can interrupt it in the middle and hand it back later.';
    let typed = 0;
    const agent = agentType(t, {selector: '#agentbox', text: TEXT, delay: 40, onStep: () => typed++});
    await sleep(1500);
    const ob = await ev(2, `(() => { const r = document.getElementById('ownerbox').getBoundingClientRect(); return {x: r.left + 20, y: r.top + r.height / 2}; })()`);
    const atClick = typed;
    await clickPage(2, ob.x, ob.y, {wait: 50});
    await typeText('OWNER');
    const lenAfterOwner = (await ev(2, `document.getElementById('agentbox').value`)).length;
    await sleep(2000);
    const lenLater = (await ev(2, `document.getElementById('agentbox').value`)).length;
    const banner = await wv(`__bannerVisible(2)`);
    check(T, 'agent stops on owner click (no agent text during 2 s pause)', lenLater === lenAfterOwner && lenAfterOwner <= atClick + 1, {typedAtClick: atClick, lenAfterOwner, lenAfter2s: lenLater}, 'stable');
    check(T, '"Agent paused / Hand back" banner shown', banner, banner, true);
    const ownerVal = await ev(2, `document.getElementById('ownerbox').value`);
    check(T, 'owner text went to the owner field, not the agent field', ownerVal === 'OWNER', ownerVal, 'OWNER');
    const hb = await wv(`__handbackRect(2)`);
    const tHand = Date.now();
    await clickWin(hb.x, hb.y);
    const stats = await agent;
    T.agent = stats; T.resumeToFinishMs = Date.now() - tHand;
    const final = await ev(2, `document.getElementById('agentbox').value`);
    check(T, 'Hand back resumes the agent; it re-focuses its field and finishes the text intact', final === TEXT, final.length + '/' + TEXT.length, TEXT.length);
    check(T, 'banner gone after Hand back', !(await wv(`__bannerVisible(2)`)), null, false);
    check(T, 'agent noticed the pause within one step', stats.noticedAfterMs != null && stats.noticedAfterMs <= 100 && stats.typedWhilePaused <= 1, {noticedAfterMs: stats.noticedAfterMs, typedWhilePaused: stats.typedWhilePaused}, '<=100 ms, <=1 char');
    // mouse hover alone must not pause
    const r2 = await wv(`__tileRect(2)`);
    send({type: 'mouseMove', x: Math.round(r2.x + 50), y: Math.round(r2.y + 50)}); send({type: 'mouseMove', x: Math.round(r2.x + 80), y: Math.round(r2.y + 60)}); await sleep(300);
    check(T, 'hovering over a tile does not pause the agent', !t.paused, t.paused, false);
  }

  // ================= T4: QR sharpness =================
  {
    for (let k = 0; k < 3; k++) await wv(`__hideTile(${k}, ${k !== 0})`);
    const t = S.tiles[0];
    await navigate(0, S.base + '/qr');
    const qr = await ev(0, `({...window.__qr, rect: (r => ({x: r.left, y: r.top, w: r.width}))(document.getElementById('qr').getBoundingClientRect())})`);
    const decode = img => { const {width, height} = img.getSize(); const bgra = img.toBitmap(); const rgba = new Uint8ClampedArray(bgra.length); for (let p = 0; p < bgra.length; p += 4) { rgba[p] = bgra[p + 2]; rgba[p + 1] = bgra[p + 1]; rgba[p + 2] = bgra[p]; rgba[p + 3] = 255; } const res = jsQR(rgba, width, height); return {ok: !!res && res.data === qr.payload, width, height}; };
    const VW = t.lastFrame ? t.lastFrame.metadata.deviceWidth : 1280;
    const perModule = px => +(px / (qr.modules + 4)).toFixed(2);
    for (const W of [320, 480, 640, 800, 1000]) {
      await wv(`__setTileWidth(0, ${W})`); setContent(W + 16, Math.round(W * 704 / 1262) + 46); await sleep(900);
      await nudge(0); await nextFrame(t, 2000); await sleep(200);
      const raw = Buffer.from(t.lastFrame.data, 'base64');
      fs.writeFileSync(path.join(OUT, `qr-tile${W}-frame.jpg`), raw);
      const fr = decode(nativeImage.createFromBuffer(raw));
      const r = await wv(`__tileRect(0)`);
      const shot = await wc.capturePage({x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.w), height: Math.round(r.h)});
      fs.writeFileSync(path.join(OUT, `qr-tile${W}-screen.png`), shot.toPNG());
      const sc = decode(shot);
      const row = {tileCssW: W, frame: `${fr.width}x${fr.height}`, qrPxInFrame: Math.round(qr.rect.w * fr.width / VW), pxPerModuleFrame: perModule(qr.rect.w * fr.width / VW), frameDecodes: fr.ok,
        screen: `${sc.width}x${sc.height}`, pxPerModuleScreen: perModule(qr.rect.w * sc.width / VW), screenDecodes: sc.ok, jpegKB: Math.round(raw.length / 1024)};
      R.t4.push(row); log('T4', row);
    }
    // zoom: crisp PNG of just the QR region, scale 2
    const z = await S.chrome.cdp.send('Page.captureScreenshot', {format: 'png', clip: {x: qr.rect.x, y: qr.rect.y, width: qr.rect.w, height: qr.rect.w, scale: 2}}, t.session);
    const zb = Buffer.from(z.data, 'base64'); fs.writeFileSync(path.join(OUT, 'qr-zoom-png.png'), zb);
    const zd = decode(nativeImage.createFromBuffer(zb));
    R.t4zoom = {size: `${zd.width}x${zd.height}`, decodes: zd.ok, pxPerModule: perModule(zd.width)};
    R.qrInfo = {modules: qr.modules, payloadChars: qr.payload.length, cssPx: qr.css};
    log('T4 zoom', R.t4zoom, R.qrInfo);
  }

  // ================= T5: Open in window and back =================
  {
    const T = R.t5;
    await wv(`__setTileWidth(0, 320)`);
    for (let k = 0; k < 3; k++) await wv(`__hideTile(${k}, false)`);
    S.win.setContentSize(1010, 252);
    await navigate(0, S.base + '/persist?set=1');
    await navigate(0, S.base + '/persist');
    const setState = `(() => { localStorage.setItem('ls', 'yes'); sessionStorage.setItem('ss', 'yes'); document.cookie = 'jsSession=yes; path=/'; document.getElementById('draft').value = 'half typed'; scrollTo(0, 600); return true; })()`;
    await ev(0, setState);
    const read = `(() => ({cookie: document.cookie.split('; ').sort().join('; '), localStorage: localStorage.getItem('ls'), sessionStorage: sessionStorage.getItem('ss'), draft: document.getElementById('draft').value, scrollY: Math.round(scrollY), url: location.pathname}))()`;
    T.before = await ev(0, read);
    log('T5 before', T.before);
    const out = await popOut();
    T.popOut = {closeHeadlessMs: out.closedMs, toHeadedTabsMs: out.readyMs};
    await sleep(800); await waitLoaded(S.tiles[0]);
    T.headed = await ev(0, read);
    const headedUA = await ev(0, 'navigator.userAgent');
    T.headedUAHeadless = /Headless/.test(headedUA);
    // can the tile keep mirroring the headed window? (screencast on a headed tab)
    const t0 = S.tiles[0];
    await S.chrome.cdp.send('Page.startScreencast', {format: 'jpeg', quality: 70, maxWidth: 400, maxHeight: 250}, t0.session); t0.casting = true;
    await nudge(0);
    const gotFrame = await nextFrame(t0, 2000);
    T.headedScreencastWorks = !!gotFrame;
    T.headedFrame = t0.lastFrame ? `${t0.lastFrame.metadata.deviceWidth}x${t0.lastFrame.metadata.deviceHeight}` : null;
    await S.chrome.cdp.send('Page.stopScreencast', {}, t0.session).catch(() => {}); t0.casting = false;
    log('T5 headed', T.headed, 'screencast', T.headedScreencastWorks);
    // owner works in the window; it restores the lost session state, then hands back
    await ev(0, setState);
    await sleep(1500);
    const back = await popIn(out.urls, {carry: true});
    T.popIn = {toHeadlessTilesMs: back.readyMs, carriedCookies: back.carriedCookies};
    await sleep(500);
    T.backCarry = await ev(0, read);
    log('T5 back (carry)', T.backCarry);
    // and a plain relaunch without carry, to see what the profile alone keeps
    const back2 = await popIn(S.tiles.map(t => t.url), {carry: false});
    await sleep(500); await waitLoaded(S.tiles[0]);
    T.backPlain = await ev(0, read);
    T.popInPlainMs = back2.readyMs;
    log('T5 back (plain)', T.backPlain);
    await nudge(0);
    T.tileLiveAfter = !!(await nextFrame(S.tiles[0], 3000));
  }

  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(R, null, 2));
  fs.writeFileSync(path.join(OUT, 'log.txt'), S.log.join('\n'));
  log('DONE');
}

module.exports = {run};

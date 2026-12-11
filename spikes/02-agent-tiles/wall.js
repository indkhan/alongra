// Renderer: draws screencast frames into tiles and forwards the owner's input.
const wall = document.getElementById('wall');
const kb = document.getElementById('kb'); // hidden textarea: receives real text input (umlauts, dead keys, IME, paste)
const tiles = [];
let active = null;        // tile that has the keyboard
let pressed = null;       // tile where a mouse button went down
const forwardedDown = new Set();

const mods = e => (e.altKey && !e.getModifierState('AltGraph') ? 1 : 0) | (e.ctrlKey && !e.getModifierState('AltGraph') ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0);
const BUTTONS = ['left', 'middle', 'right'];

function send(t, kind, p) { api.send('input', {i: t.i, kind, p, ts: Date.now()}); }

function pagePoint(t, e) {
  const r = t.canvas.getBoundingClientRect();
  const m = t.meta || {deviceWidth: 1280, deviceHeight: 800};
  return {x: (e.clientX - r.left) * m.deviceWidth / r.width, y: (e.clientY - r.top) * m.deviceHeight / r.height};
}

function reportVisibility(t) {
  const visible = t.intersecting && !document.hidden && !t.out;
  const dpr = devicePixelRatio;
  const w = Math.round(t.canvas.clientWidth * dpr), h = Math.round(t.canvas.clientHeight * dpr);
  if (visible === t.visible && w === t.w && h === t.h) return;
  t.visible = visible; t.w = w; t.h = h;
  api.send('visible', {i: t.i, visible, w, h});
}

function fitCanvas(t) {
  const m = t.meta || {deviceWidth: 1280, deviceHeight: 800};
  t.canvas.style.height = (t.el.clientWidth * m.deviceHeight / m.deviceWidth) + 'px';
}

function makeTile(i, title) {
  const el = document.createElement('div');
  el.className = 'tile';
  // the paused banner replaces the header, so it never covers the page
  el.innerHTML = `<div class="head"><span class="title"></span><button class="pop" title="Open in window">Open in window ↗</button>
      <div class="banner"><span>Agent paused · you have the wheel</span><button class="handback">Hand back</button></div></div>
    <div class="screen"><canvas tabindex="-1"></canvas>
      <div class="popped">Open in its own window</div></div>`;
  wall.appendChild(el);
  const t = {i, el, canvas: el.querySelector('canvas'), drawn: 0, meta: null, visible: null, intersecting: false};
  t.ctx = t.canvas.getContext('2d');
  el.querySelector('.title').textContent = title;
  el.querySelector('.handback').onclick = () => api.send('handback', {i});
  el.querySelector('.pop').onclick = () => api.send('popout', {i});
  fitCanvas(t);

  const c = t.canvas;
  c.addEventListener('mousedown', e => {
    e.preventDefault();
    active = t; pressed = t; kb.focus();
    // keep the hidden textarea over the click spot so IME popups appear there
    kb.style.left = e.clientX + 'px'; kb.style.top = e.clientY + 'px';
    const p = pagePoint(t, e);
    send(t, 'mouse', {type: 'mousePressed', x: p.x, y: p.y, button: BUTTONS[e.button] || 'left', buttons: e.buttons, clickCount: e.detail || 1, modifiers: mods(e)});
  });
  c.addEventListener('mousemove', e => {
    if (t.moveQueued) { t.lastMove = e; return; }
    t.lastMove = e; t.moveQueued = true;
    requestAnimationFrame(() => {
      t.moveQueued = false; const ev = t.lastMove; const p = pagePoint(t, ev);
      send(t, 'mouse', {type: 'mouseMoved', x: p.x, y: p.y, button: ev.buttons & 1 ? 'left' : 'none', buttons: ev.buttons, modifiers: mods(ev)});
    });
  });
  c.addEventListener('wheel', e => {
    e.preventDefault();
    const p = pagePoint(t, e);
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1;
    send(t, 'mouse', {type: 'mouseWheel', x: p.x, y: p.y, deltaX: e.deltaX * k, deltaY: e.deltaY * k, modifiers: mods(e)});
  }, {passive: false});
  c.addEventListener('contextmenu', e => e.preventDefault());

  new IntersectionObserver(es => { for (const en of es) { t.intersecting = en.isIntersecting && en.intersectionRatio > 0; reportVisibility(t); } }, {threshold: [0, 0.01]}).observe(c);
  new ResizeObserver(() => { fitCanvas(t); reportVisibility(t); }).observe(el);
  tiles[i] = t;
  return t;
}

addEventListener('mouseup', e => {
  if (!pressed) return; const t = pressed; pressed = null;
  const p = pagePoint(t, e);
  send(t, 'mouse', {type: 'mouseReleased', x: p.x, y: p.y, button: BUTTONS[e.button] || 'left', buttons: e.buttons, clickCount: e.detail || 1, modifiers: mods(e)});
});

document.addEventListener('visibilitychange', () => tiles.forEach(reportVisibility));

// ---- keyboard ----
let lastDown = null;
kb.addEventListener('keydown', e => {
  if (!active) return;
  if (e.isComposing || e.key === 'Process' || e.key === 'Dead') return; // IME / dead key: wait for text
  const altGr = e.getModifierState('AltGraph');
  const ctrlish = (e.ctrlKey || e.metaKey || e.altKey) && !altGr;
  const printable = e.key.length === 1 && !ctrlish;
  if (printable) { lastDown = {code: e.code, keyCode: e.keyCode, at: performance.now()}; return; } // text comes via 'input'
  if (ctrlish && (e.key === 'v' || e.key === 'V') && !e.altKey) return;       // let the paste event read the owner's clipboard
  if (e.shiftKey && e.key === 'Insert') return;
  e.preventDefault();
  const p = {type: e.key === 'Enter' ? 'keyDown' : 'rawKeyDown', key: e.key, code: e.code, windowsVirtualKeyCode: e.keyCode, nativeVirtualKeyCode: e.keyCode, modifiers: mods(e), autoRepeat: e.repeat, location: e.location};
  if (e.key === 'Enter') { p.text = '\r'; p.unmodifiedText = '\r'; }
  forwardedDown.add(e.code);
  send(active, 'key', p);
  if (ctrlish && (e.key === 'c' || e.key === 'x' || e.key === 'C' || e.key === 'X')) send(active, 'copy', {});
});
kb.addEventListener('keyup', e => {
  if (!active || !forwardedDown.has(e.code)) return;
  forwardedDown.delete(e.code);
  e.preventDefault();
  send(active, 'key', {type: 'keyUp', key: e.key, code: e.code, windowsVirtualKeyCode: e.keyCode, nativeVirtualKeyCode: e.keyCode, modifiers: mods(e)});
});
kb.addEventListener('input', e => {
  if (!active || e.isComposing) return;
  const text = e.data ?? kb.value;
  kb.value = '';
  if (!text) return;
  const ld = lastDown && performance.now() - lastDown.at < 500 ? lastDown : null; lastDown = null;
  for (const ch of text) send(active, 'char', {text: ch, code: text.length === 1 && ld ? ld.code : '', keyCode: text.length === 1 && ld ? ld.keyCode : 0});
});
kb.addEventListener('compositionend', e => { if (active && e.data) send(active, 'insertText', {text: e.data}); kb.value = ''; });
kb.addEventListener('paste', e => {
  e.preventDefault();
  const text = e.clipboardData.getData('text/plain');
  if (active && text) send(active, 'insertText', {text, paste: true});
});

// ---- frames from main ----
api.on('frame', async ({i, data, meta}) => {
  const t = tiles[i]; if (!t) return;
  const changed = !t.meta || t.meta.deviceWidth !== meta.deviceWidth || t.meta.deviceHeight !== meta.deviceHeight;
  t.meta = meta;
  if (changed) fitCanvas(t);
  const bmp = await createImageBitmap(new Blob([data], {type: 'image/jpeg'}));
  if (t.canvas.width !== bmp.width || t.canvas.height !== bmp.height) { t.canvas.width = bmp.width; t.canvas.height = bmp.height; }
  t.ctx.drawImage(bmp, 0, 0); bmp.close();
  t.drawn++;
});
api.on('setup', ({tiles: list}) => list.forEach((x, i) => makeTile(i, x.title)));
api.on('title', ({i, title}) => { if (tiles[i]) tiles[i].el.querySelector('.title').textContent = title; });
api.on('paused', ({i, paused}) => { tiles[i].el.classList.toggle('owner', paused); if (!paused && active === tiles[i]) { active = null; kb.blur(); } });
api.on('out', ({i, out}) => { const t = tiles[i]; t.out = out; t.el.classList.toggle('out', out); reportVisibility(t); });

// ---- hooks for the automated test ----
window.__tileRect = i => { const r = tiles[i].canvas.getBoundingClientRect(); const m = tiles[i].meta || {deviceWidth: 1280, deviceHeight: 800}; return {x: r.left, y: r.top, w: r.width, h: r.height, dw: m.deviceWidth, dh: m.deviceHeight, dpr: devicePixelRatio}; };
window.__handbackRect = i => { const r = tiles[i].el.querySelector('.handback').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, visible: r.width > 0}; };
window.__bannerVisible = i => getComputedStyle(tiles[i].el.querySelector('.banner')).display !== 'none';
window.__drawn = () => tiles.map(t => t.drawn);
window.__hideTile = (i, hide) => { tiles[i].el.style.display = hide ? 'none' : ''; };
window.__setTileWidth = (i, w) => { tiles[i].el.style.width = w + 'px'; };
window.__visibility = () => ({hidden: document.hidden, state: document.visibilityState});

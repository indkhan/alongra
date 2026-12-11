// Tiny local test site for the spike. Serves the pages the tiles show.
const http = require('http');
const QRCode = require('qrcode');

// Shared helper on every page: an optional animation (worst case for the screencast)
// and a click log so tests can check where clicks landed.
const COMMON = `
<style>
  body{font:16px system-ui,sans-serif;margin:24px;color:#222;background:#fff}
  #anim{position:fixed;right:16px;bottom:16px;width:60px;height:60px;background:#3a7;border-radius:8px;display:none}
  #counter{position:fixed;right:90px;bottom:30px;font:14px monospace;display:none}
  input,textarea{font:16px system-ui;padding:4px}
</style>
<div id="anim"></div><div id="counter">0</div>
<script>
  window.__clicks = [];
  addEventListener('mousedown', e => window.__clicks.push({id: e.target.id || e.target.tagName, x: e.clientX, y: e.clientY, button: e.button, detail: e.detail}), true);
  let on = false, n = 0;
  function tick(t){ if(!on) return; n++; const a = document.getElementById('anim');
    a.style.transform = 'translateX(' + (-200 + 200*Math.sin(t/400)) + 'px) rotate(' + (t/10 % 360) + 'deg)';
    document.getElementById('counter').textContent = n; requestAnimationFrame(tick); }
  window.__anim = v => { on = v; for (const id of ['anim','counter']) document.getElementById(id).style.display = v ? 'block' : 'none'; if (v) requestAnimationFrame(tick); };
  window.__keys = [];
  addEventListener('keydown', e => window.__keys.push({t:'down', key:e.key, code:e.code, keyCode:e.keyCode}), true);
</script>`;

const pages = {
  '/form': () => `<!doctype html><title>Form</title>${COMMON}
<h2>Bank transfer (test form)</h2>
<form id="form1" onsubmit="event.preventDefault(); window.__submitted = (window.__submitted||0)+1; document.getElementById('status').textContent='submitted ' + window.__submitted;">
  <p><label>Name <input id="f1" size="60" autocomplete="off"></label></p>
  <p><label>Second <input id="f2" size="30" autocomplete="off"></label></p>
  <p><label>Paste here <input id="f3" size="30" autocomplete="off"></label></p>
  <p><label>TAN <input id="tan" size="8" inputmode="numeric" autocomplete="off"></label>
     <label><input type="checkbox" id="agree"> agree</label></p>
  <p><textarea id="ta" rows="3" cols="50"></textarea></p>
  <button id="send">Send</button> <span id="status"></span>
</form>
<div id="t_tl" style="position:absolute;left:4px;top:4px;width:12px;height:12px;background:#c33"></div>
<div id="t_tr" style="position:absolute;right:4px;top:4px;width:12px;height:12px;background:#c33"></div>
<div id="t_bl" style="position:fixed;left:4px;bottom:4px;width:12px;height:12px;background:#c33"></div>
<div id="t_br" style="position:fixed;right:4px;bottom:4px;width:12px;height:12px;background:#c33"></div>
<div id="t_mid" style="position:absolute;left:700px;top:420px;width:10px;height:10px;background:#c33"></div>`,

  '/scroll': () => `<!doctype html><title>Scroll</title>${COMMON}
<h2>Long article</h2>
${Array.from({length: 120}, (_, i) => `<p id="p${i}">Paragraph ${i}. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p>`).join('\n')}`,

  '/text': () => `<!doctype html><title>Agent text</title>${COMMON}
<h2>Notes (agent writes here)</h2>
<p><textarea id="agentbox" rows="6" cols="80"></textarea></p>
<p>Owner field: <input id="ownerbox" size="40" autocomplete="off"></p>`,

  '/persist': () => `<!doctype html><title>Persist</title>${COMMON}
<h2>State check</h2>
<p><input id="draft" size="40" autocomplete="off"></p>
${Array.from({length: 60}, (_, i) => `<p>Filler ${i}</p>`).join('')}`,
};

async function qrPage(q) {
  // WhatsApp-Web-like payload: "2@" + long ref + keys, ~240 chars -> a dense QR (version 10+).
  const payload = q.get('payload') || ('2@' + 'Ab3dEf9hIjKlMn0pQrStUvWxYz'.repeat(6) + ',' + 'q7Rk2Lm9Xw'.repeat(6) + '=,' + 'Zx8Cv7Bn6M'.repeat(4) + '=');
  const qr = QRCode.create(payload, {errorCorrectionLevel: 'L'});
  const size = qr.modules.size;
  const css = Number(q.get('css') || 264); // WhatsApp Web shows its QR at 264 CSS px
  return `<!doctype html><title>QR</title>${COMMON}
<h2>Link a device</h2>
<canvas id="qr" width="${css}" height="${css}" style="width:${css}px;height:${css}px;image-rendering:pixelated"></canvas>
<script>(() => {
  const m = ${JSON.stringify(Array.from(qr.modules.data))}, n = ${size}, css = ${css};
  const c = document.getElementById('qr'), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0,0,css,css);
  const quiet = 2, cell = css / (n + 2*quiet);
  g.fillStyle = '#000';
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) if (m[y*n+x]) g.fillRect(Math.floor((x+quiet)*cell), Math.floor((y+quiet)*cell), Math.ceil(cell), Math.ceil(cell));
  window.__qr = {payload: ${JSON.stringify(payload)}, modules: n, css};
})();</script>`;
}

function start(port = 0) {
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    let html;
    if (u.pathname === '/qr') html = await qrPage(u.searchParams);
    else if (pages[u.pathname]) html = pages[u.pathname]();
    if (!html) { res.writeHead(404); return res.end('not found'); }
    const headers = {'content-type': 'text/html; charset=utf-8'};
    if (u.pathname === '/persist' && u.searchParams.get('set') === '1') {
      headers['set-cookie'] = ['persistent=yes; Max-Age=86400; Path=/', 'session=yes; Path=/'];
    }
    res.writeHead(200, headers);
    res.end(html);
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r({server, port: server.address().port})));
}

module.exports = {start};

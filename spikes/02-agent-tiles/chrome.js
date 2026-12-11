// Launch a throwaway Chrome profile (headless or headed) and talk CDP to it.
const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = new Map();
    ws.on('message', raw => {
      const msg = JSON.parse(raw);
      if (msg.id) {
        const p = this.pending.get(msg.id); if (!p) return; this.pending.delete(msg.id);
        msg.error ? p.reject(new Error(`${p.method}: ${msg.error.message}`)) : p.resolve(msg.result);
      } else {
        for (const h of this.handlers.get(msg.method) || []) h(msg.params, msg.sessionId);
      }
    });
    ws.on('close', () => { for (const p of this.pending.values()) p.reject(new Error('CDP closed')); this.pending.clear(); this.closed = true; });
  }
  static connect(url) {
    return new Promise((res, rej) => { const ws = new WebSocket(url, {perMessageDeflate: false, maxPayload: 256 * 1024 * 1024}); ws.once('open', () => res(new CDP(ws))); ws.once('error', rej); });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, {resolve, reject, method});
      this.ws.send(JSON.stringify(sessionId ? {id, method, params, sessionId} : {id, method, params}));
    });
  }
  on(method, h) { if (!this.handlers.has(method)) this.handlers.set(method, []); this.handlers.get(method).push(h); }
  close() { try { this.ws.close(); } catch {} }
}

async function launch({userDataDir, headless = true, urls = ['about:blank'], windowSize = '1280,800', windowPos = '40,40'}) {
  fs.mkdirSync(userDataDir, {recursive: true});
  const portFile = path.join(userDataDir, 'DevToolsActivePort');
  fs.rmSync(portFile, {force: true});
  const args = [
    '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-features=Translate,OptimizationHints',
    '--disable-background-networking', '--password-store=basic',
    `--window-size=${windowSize}`,
    ...(headless ? ['--headless'] : [`--window-position=${windowPos}`]),
    ...urls,
  ];
  const t0 = Date.now();
  const proc = spawn(CHROME, args, {stdio: 'ignore', detached: false});
  let port, wsPath;
  for (let i = 0; i < 300; i++) {
    try { [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n'); if (port && wsPath) break; } catch {}
    await new Promise(r => setTimeout(r, 25));
  }
  if (!port) throw new Error('Chrome did not start');
  const cdp = await CDP.connect(`ws://127.0.0.1:${port}${wsPath}`);
  return {proc, cdp, port: Number(port), readyMs: Date.now() - t0};
}

// Graceful close so the profile is flushed (cookies, localStorage).
async function close(chrome) {
  const exited = new Promise(r => { if (chrome.proc.exitCode !== null) r(); else chrome.proc.once('exit', r); });
  try { await chrome.cdp.send('Browser.close'); } catch {}
  await Promise.race([exited, new Promise(r => setTimeout(r, 8000))]);
  if (chrome.proc.exitCode === null) chrome.proc.kill();
  chrome.cdp.close();
}

module.exports = {CDP, launch, close};

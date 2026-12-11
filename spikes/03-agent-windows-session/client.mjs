// Host-side client for the in-session helper (one JSON request/response per line over loopback).
import net from 'node:net';
import { writeFileSync } from 'node:fs';

export async function connect(port, token) {
  const sock = net.createConnection({ host: '127.0.0.1', port });
  sock.setNoDelay(true);
  await new Promise((res, rej) => { sock.once('connect', res); sock.once('error', rej); });
  let buf = '';
  const waiters = [];
  sock.on('data', (d) => {
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); waiters.shift()?.(JSON.parse(line)); }
  });
  sock.write(token + '\n');
  const req = (q) => new Promise((res) => { waiters.push(res); sock.write(JSON.stringify(q) + '\n'); });
  return { req, close: () => sock.end() };
}

// Connect with retries while the helper starts up.
export async function waitFor(port, token, ms = 20000) {
  const t = Date.now();
  for (;;) {
    try { const c = await connect(port, token); const p = await c.req({ op: 'ping' }); if (p.pong) return c; }
    catch { /* not up yet */ }
    if (Date.now() - t > ms) throw new Error('helper did not come up');
    await new Promise((r) => setTimeout(r, 200));
  }
}

export function saveShot(r, path) { if (r.b64) writeFileSync(path, Buffer.from(r.b64, 'base64')); return path; }

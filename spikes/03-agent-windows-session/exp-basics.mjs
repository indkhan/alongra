// Experiment: helper up, Notepad, screenshot loop rate, input round-trip latency, UIA depth.
// Usage: node exp-basics.mjs <helper.exe> <outDir>
import { up, down } from './session.mjs';
import { saveShot } from './client.mjs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const [helperExe, out] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = await up({ helperExe, port: 47101 });
const { c } = s;
try {
  console.log('up', s.user, s.times, await c.req({ op: 'ping' }));
  const np = await c.req({ op: 'launch', exe: 'C:\\Windows\\System32\\notepad.exe' });
  await sleep(1200);
  const wins = (await c.req({ op: 'windows' })).windows;
  console.log('windows', wins.map((w) => `${w.proc} "${w.title}" ${w.class} ${w.rect}`));
  const w = wins.find((x) => x.proc === 'notepad');
  await c.req({ op: 'focus', hwnd: w.hwnd });
  await c.req({ op: 'text', s: 'hello from the agent session\n' });
  await sleep(300);
  saveShot(await c.req({ op: 'shot', fmt: 'png' }), join(out, 'notepad-screen.png'));

  // Screenshot loop rate (full screen, returned over loopback as base64).
  for (const [fmt, q] of [['jpg', 60], ['jpg', 80], ['png', 0]]) {
    const N = 40; const t = performance.now(); let bytes = 0, grab = 0, enc = 0;
    for (let i = 0; i < N; i++) { const r = await c.req({ op: 'shot', fmt, q }); bytes += r.bytes; grab += r.grabMs; enc += r.encMs; }
    const ms = performance.now() - t;
    console.log(`loop ${fmt}${q || ''}: ${(N * 1000 / ms).toFixed(1)} fps, ${(ms / N).toFixed(1)} ms/frame (grab ${(grab / N).toFixed(1)}, encode ${(enc / N).toFixed(1)}), ${Math.round(bytes / N / 1024)} KB/frame`);
  }

  // Input round trip: send one key, poll screenshots until the pixels change.
  const hash = (r) => createHash('sha1').update(r.b64).digest('hex');
  const lat = [];
  for (let i = 0; i < 15; i++) {
    const before = hash(await c.req({ op: 'shot', hwnd: w.hwnd, fmt: 'png' }));
    const t = performance.now();
    await c.req({ op: 'text', s: 'x' });
    const tSent = performance.now() - t;
    let after; do { after = hash(await c.req({ op: 'shot', hwnd: w.hwnd, fmt: 'png' })); } while (after === before && performance.now() - t < 2000);
    lat.push([tSent, performance.now() - t]);
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  console.log(`input: send ack median ${med(lat.map((x) => x[0])).toFixed(1)} ms; key -> visible change median ${med(lat.map((x) => x[1])).toFixed(1)} ms, max ${Math.max(...lat.map((x) => x[1])).toFixed(1)} ms`);
  const pingT = []; for (let i = 0; i < 50; i++) { const t = performance.now(); await c.req({ op: 'ping' }); pingT.push(performance.now() - t); }
  console.log(`ping rtt median ${med(pingT).toFixed(2)} ms`);

  // Click: open the Format menu by clicking it, screenshot.
  const r = w.rect;
  await c.req({ op: 'click', x: r[0] + 60, y: r[1] + 40 });
  await sleep(300);
  saveShot(await c.req({ op: 'shot', fmt: 'png' }), join(out, 'notepad-click.png'));
  await c.req({ op: 'keys', k: 'esc' });

  // UIA from inside the session.
  for (const view of ['control', 'raw']) {
    const u = await c.req({ op: 'uia', hwnd: w.hwnd, depth: 10, max: 300, view });
    console.log(`uia notepad ${view}: ${u.count} nodes, depth ${u.maxDepth}`, JSON.stringify(u.types), JSON.stringify(u.patterns));
    console.log(u.tree.slice(0, 25).join('\n'));
  }
  console.log('procs', JSON.stringify((await c.req({ op: 'procs' })).procs));
} finally {
  console.log('down', await down(s));
}

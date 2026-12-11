// Experiment: what covers the agent screen, and can Chromium be seen and driven with the right flags?
// Usage: node exp-screen.mjs <helper.exe> <outDir> <variant>
//   variant: hidecmd | hidecmd-res | keepcmd
import { up, down } from './session.mjs';
import { saveShot } from './client.mjs';
import { createHash } from 'node:crypto';
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';

const [helperExe, out, variant = 'hidecmd', flags = '--use-angle=swiftshader', exeName = 'chrome'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = await up({ helperExe, port: 47103 });
const { c, shared } = s;
const hash = (r) => createHash('sha1').update(r.b64 ?? '').digest('hex');
const tag = `${variant}-${exeName}-${flags.replace(/[^a-z]+/gi, '-')}`;
try {
  const all = (await c.req({ op: 'windows', all: true })).windows;
  console.log('visible windows (z-order, top first):');
  for (const w of all.filter((w) => w.visible)) console.log(' ', w.proc, JSON.stringify(w.title), w.class, w.rect.join(','));
  // The exec host (cmd.exe console that wxc-exec starts) is a visible black window. Hide it.
  if (variant.startsWith('hidecmd')) for (const w of all.filter((w) => w.class === 'ConsoleWindowClass')) await c.req({ op: 'show', hwnd: w.hwnd, cmd: 0 });
  // Stretch the console over the whole screen and push it to the back (screen capture only sees inside it).
  if (variant.startsWith('fullcmd')) for (const w of all.filter((w) => w.class === 'ConsoleWindowClass')) console.log('place', JSON.stringify(await c.req({ op: 'place', hwnd: w.hwnd, bottom: true })));
  if (variant.endsWith('-res')) console.log('res 1280x800 ->', JSON.stringify(await c.req({ op: 'res', w: 1280, h: 800 })));

  copyFileSync(join(import.meta.dirname, 'fixtures', 'test.html'), join(shared, 'test.html'));
  const page = 'file:///' + join(shared, 'test.html').replaceAll('\\', '/');
  const exe = exeName === 'edge' ? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  await c.req({ op: 'launch', exe, args: `--no-first-run --no-default-browser-check ${flags} --start-maximized --force-renderer-accessibility --user-data-dir="${shared}\\cr" "${page}"` });
  await sleep(5000);
  const ws = (await c.req({ op: 'windows' })).windows;
  const cw = ws.find((w) => w.class === 'Chrome_WidgetWin_1' && w.rect[2] > 500);
  await c.req({ op: 'focus', hwnd: cw.hwnd });
  await sleep(500);
  let sh = await c.req({ op: 'shot', fmt: 'png' });
  saveShot(sh, join(out, `screen-${tag}-1.png`));
  console.log('colors after launch', sh.colors);
  await c.req({ op: 'text', s: 'typed by agent' });
  await sleep(600);
  sh = await c.req({ op: 'shot', fmt: 'png' });
  saveShot(sh, join(out, `screen-${tag}-2.png`));
  const before = hash(sh);
  await c.req({ op: 'keys', k: 'tab' }); await c.req({ op: 'keys', k: 'space' }); // focus the button and press it
  await sleep(600);
  sh = await c.req({ op: 'shot', fmt: 'png' });
  saveShot(sh, join(out, `screen-${tag}-3.png`));
  console.log('changed after button press:', hash(sh) !== before, 'colors', sh.colors);
  const u = await c.req({ op: 'uia', hwnd: cw.hwnd, depth: 30, max: 400 });
  console.log(`uia: ${u.count} nodes depth ${u.maxDepth}; page input: ${u.tree.filter((l) => /type here|Click me/.test(l)).map((l) => l.trim()).join(' | ')}`);
  const N = 30; const t = performance.now();
  for (let i = 0; i < N; i++) await c.req({ op: 'shot', fmt: 'jpg', q: 70 });
  console.log(`loop with browser: ${(N * 1000 / (performance.now() - t)).toFixed(1)} fps`);
} finally {
  console.log('down', await down(s));
}

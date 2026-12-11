// Experiment: launch real desktop apps inside one agent session; does each draw, can it be driven?
// Usage: node exp-apps.mjs <helper.exe> <outDir> <set> [filter]
//   set = apps | flags   (flags = Chromium/Electron GPU flag variants)
import { up, down } from './session.mjs';
import { saveShot } from './client.mjs';
import { createHash } from 'node:crypto';
import { copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [helperExe, out, set = 'apps', filter] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const L = 'C:\\Users\\mgsuk\\AppData\\Local';
const PF = 'C:\\Program Files', PF86 = 'C:\\Program Files (x86)';
const CHROME = `${PF}\\Google\\Chrome\\Application\\chrome.exe`;
const EDGE = `${PF86}\\Microsoft\\Edge\\Application\\msedge.exe`;
// Per-user installs in the owner's profile are not readable by the agent account; a copy in a
// world-readable folder is (see RESULTS.md). APPS points at that copy.
const APPS = process.env.APPS ?? 'C:\\Users\\Public\\alongra-spike3-apps';
const A = (rel) => `${APPS}\\${rel}`;
const CODE_OWNER = `${L}\\Programs\\Microsoft VS Code\\Code.exe`;
const CODE = A('vscode\\Code.exe');
const NOTION = `${L}\\Programs\\Notion\\Notion.exe`;

const s = await up({ helperExe, port: 47102 });
const { c, shared } = s;
copyFileSync(join(import.meta.dirname, 'fixtures', 'test.html'), join(shared, 'test.html'));
copyFileSync(join(import.meta.dirname, 'fixtures', 'test.pdf'), join(shared, 'test.pdf'));
const page = 'file:///' + join(shared, 'test.html').replaceAll('\\', '/');
const pdf = join(shared, 'test.pdf');
const br = '--no-first-run --no-default-browser-check --force-renderer-accessibility';

let apps;
if (set === 'apps') apps = [
  { name: 'Notepad (classic)', exe: 'C:\\Windows\\System32\\notepad.exe', proc: 'notepad', drive: [['text', 'typed by agent']] },
  { name: 'VS Code', exe: CODE_OWNER, args: '--disable-workspace-trust --skip-welcome --new-window', proc: 'Code', drive: [['keys', 'ctrl+shift+p']] },
  { name: 'VS Code --disable-gpu', exe: CODE_OWNER, args: '--disable-gpu --new-window', proc: 'Code', drive: [['keys', 'ctrl+shift+p']] },
  { name: 'Notion', exe: NOTION, proc: 'Notion', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'Notion --disable-gpu', exe: NOTION, args: '--disable-gpu', proc: 'Notion', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'T3 Code', exe: `${L}\\Programs\\t3code\\T3 Code (Nightly).exe`, proc: 'T3 Code (Nightly)', drive: [['keys', 'tab'], ['text', 'hi']] },
  { name: 'T3 Code --disable-gpu', exe: `${L}\\Programs\\t3code\\T3 Code (Nightly).exe`, args: '--disable-gpu', proc: 'T3 Code (Nightly)', drive: [['keys', 'tab'], ['text', 'hi']] },
  { name: 'Wispr Flow', exe: `${L}\\WisprFlow\\app-1.6.1772\\Wispr Flow.exe`, proc: 'Wispr Flow', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'Wispr Flow --disable-gpu', exe: `${L}\\WisprFlow\\app-1.6.1772\\Wispr Flow.exe`, args: '--disable-gpu', proc: 'Wispr Flow', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'Edge (PDF)', exe: EDGE, args: `${br} "${pdf}"`, proc: 'msedge', drive: [['keys', 'ctrl+f'], ['text', 'probe']] },
  { name: 'Edge (PDF) --disable-gpu', exe: EDGE, args: `${br} --disable-gpu "${pdf}"`, proc: 'msedge', drive: [['keys', 'ctrl+f'], ['text', 'probe']] },
  { name: 'Paint (Store exe direct)', exe: 'C:\\Program Files\\WindowsApps\\Microsoft.Paint_11.2609.441.0_x64__8wekyb3d8bbwe\\PaintApp\\mspaint.exe', proc: 'mspaint', drive: [['keys', 'ctrl+n']] },
  { name: 'KeePass (WinForms)', exe: `${PF}\\KeePass Password Safe 2\\KeePass.exe`, proc: 'KeePass', drive: [['keys', 'alt'], ['keys', 'down']] },
  { name: 'Anki (Qt)', exe: `${L}\\Programs\\Anki\\Anki.exe`, proc: 'anki', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'Zed (DirectX)', exe: `${L}\\Programs\\Zed\\Zed.exe`, proc: 'Zed', drive: [['keys', 'ctrl+n'], ['text', 'hi']] },
  { name: 'Explorer', exe: 'C:\\Windows\\explorer.exe', args: shared, proc: 'explorer', drive: [['keys', 'ctrl+l'], ['text', 'C:\\Windows\n']] },
];
else if (set === 'copied') apps = [
  { name: 'VS Code (copy)', exe: CODE, args: '--new-window', proc: 'Code', drive: [['keys', 'ctrl+shift+p']] },
  { name: 'Notion (copy)', exe: A('notion\\Notion.exe'), proc: 'Notion', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'Notion (copy) --disable-gpu', exe: A('notion\\Notion.exe'), args: '--disable-gpu', proc: 'Notion', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'T3 Code (copy)', exe: A('t3code\\T3 Code (Nightly).exe'), proc: 'T3 Code (Nightly)', drive: [['keys', 'tab'], ['text', 'hi']] },
  { name: 'T3 Code (copy) --disable-gpu', exe: A('t3code\\T3 Code (Nightly).exe'), args: '--disable-gpu', proc: 'T3 Code (Nightly)', drive: [['keys', 'tab'], ['text', 'hi']] },
  { name: 'Wispr Flow (copy)', exe: A('wispr\\Wispr Flow.exe'), proc: 'Wispr Flow', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'Anki (copy, Qt)', exe: A('anki\\Anki.exe'), proc: 'anki', drive: [['keys', 'tab'], ['keys', 'tab']] },
  { name: 'Anki (copy, Qt) software GL', exe: A('anki\\Anki.exe'), env: { QT_OPENGL: 'software' }, proc: 'anki', drive: [['keys', 'tab'], ['keys', 'tab']] },
];
else apps = [
  ...['', '--disable-gpu', '--use-angle=swiftshader', '--disable-direct-composition', '--in-process-gpu', '--disable-gpu-compositing',
    '--disable-gpu --disable-gpu-compositing --disable-direct-composition', '--use-angle=swiftshader --in-process-gpu --disable-direct-composition']
    .flatMap((f) => [
      { name: `Chrome ${f || '(no flag)'}`, exe: CHROME, args: `${br} ${f} --user-data-dir="${shared}\\cr" "${page}"`, proc: 'chrome', drive: [['text', 'abc']] },
      { name: `Edge ${f || '(no flag)'}`, exe: EDGE, args: `${br} ${f} --user-data-dir="${shared}\\ed" "${page}"`, proc: 'msedge', drive: [['text', 'abc']] },
      { name: `VS Code ${f || '(no flag)'}`, exe: CODE, args: `${f} --new-window --user-data-dir="${shared}\\vc"`, proc: 'Code', drive: [['keys', 'ctrl+shift+p']] },
    ]),
];
if (filter) apps = apps.filter((a) => a.name.toLowerCase().includes(filter.toLowerCase()));

const hash = (r) => createHash('sha1').update(r.b64 ?? '').digest('hex');
const slug = (n) => n.replace(/[^a-z0-9]+/gi, '-').replace(/-+$/, '').toLowerCase();
const results = [];
async function killAll(proc) {
  const ps = (await c.req({ op: 'procs' })).procs.filter((p) => p.name.toLowerCase() === proc.toLowerCase());
  for (const p of ps) await c.req({ op: 'kill', pid: p.pid });
  await sleep(800);
}
for (const a of apps) {
  const r = { app: a.name };
  try {
    const before = new Set((await c.req({ op: 'windows' })).windows.map((w) => w.hwnd));
    const t = performance.now();
    const l = await c.req({ op: 'launch', exe: a.exe, args: a.args ?? '', env: a.env });
    if (l.error) { r.launch = 'error: ' + l.error; results.push(r); console.log(JSON.stringify(r)); continue; }
    let w;
    while (performance.now() - t < 25000) {
      const ws = (await c.req({ op: 'windows' })).windows.filter((x) => !before.has(x.hwnd) && x.proc.toLowerCase() === a.proc.toLowerCase());
      w = ws.sort((x, y) => y.rect[2] * y.rect[3] - x.rect[2] * x.rect[3])[0];
      if (w) break;
      await sleep(150);
    }
    if (!w) {
      const alive = (await c.req({ op: 'procs' })).procs.filter((p) => p.name.toLowerCase() === a.proc.toLowerCase());
      r.launch = alive.length ? `running (${alive.length} procs) but no window` : 'exited, no window';
      results.push(r); console.log(JSON.stringify(r)); await killAll(a.proc); continue;
    }
    r.launch = 'yes'; r.windowMs = Math.round(performance.now() - t); r.title = w.title; r.class = w.class; r.rect = w.rect;
    await sleep(6000); // let it paint
    await c.req({ op: 'focus', hwnd: w.hwnd });
    await sleep(500);
    const scr = await c.req({ op: 'shot', fmt: 'png' });
    saveShot(scr, join(out, `${set}-${slug(a.name)}-1.png`));
    const ws = await c.req({ op: 'shot', hwnd: w.hwnd, fmt: 'png' });
    const wp = await c.req({ op: 'shot', hwnd: w.hwnd, fmt: 'png', mode: 'print', pwflags: 2 });
    saveShot(wp, join(out, `${set}-${slug(a.name)}-print.png`));
    r.colorsScreen = ws.colors; r.colorsPrint = wp.colors;
    const h0 = hash(await c.req({ op: 'shot', hwnd: w.hwnd, fmt: 'png' }));
    for (const [op, v] of a.drive) { await c.req(op === 'text' ? { op, s: v } : { op, k: v }); await sleep(400); }
    await sleep(1200);
    const after = await c.req({ op: 'shot', fmt: 'png' });
    saveShot(after, join(out, `${set}-${slug(a.name)}-2.png`));
    r.changedAfterInput = hash(await c.req({ op: 'shot', hwnd: w.hwnd, fmt: 'png' })) !== h0;
    const u = await c.req({ op: 'uia', hwnd: w.hwnd, depth: 25, max: 800 });
    r.uiaNodes = u.count; r.uiaDepth = u.maxDepth; r.uiaPatterns = Object.keys(u.patterns ?? {}).join(',');
    const mem = (await c.req({ op: 'procs' })).procs.filter((p) => p.name.toLowerCase() === a.proc.toLowerCase());
    r.procs = mem.length; r.privMB = mem.reduce((x, p) => x + p.privMB, 0);
  } catch (e) { r.error = String(e); }
  results.push(r); console.log(JSON.stringify(r));
  await killAll(a.proc);
}
writeFileSync(join(out, `${set}-results.json`), JSON.stringify(results, null, 2));
console.log('down', await down(s));

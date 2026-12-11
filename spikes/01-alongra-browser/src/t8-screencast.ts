// 8. Page.startScreencast from headless: frames/s, frame size, CPU, for the tile (spike 2).
import { execFileSync } from "node:child_process";
import { launch, connect, quit, applyUA, profilePids, sleep } from "./chrome.ts";
import { save } from "./out.ts";

const ANIM = "data:text/html," + encodeURIComponent(`<body style="margin:0"><canvas id=c width=1366 height=768></canvas><script>
const c=document.getElementById('c').getContext('2d');let t=0;(function f(){t++;c.fillStyle='hsl('+(t%360)+',70%,50%)';c.fillRect(0,0,1366,768);
c.fillStyle='#fff';c.font='80px sans-serif';c.fillText('frame '+t,100,300);requestAnimationFrame(f)})()</script>`);

function cpuSeconds(): number {
  const pids = profilePids();
  return Number(execFileSync("powershell", ["-NoProfile", "-Command",
    `((Get-Process -Id ${pids.join(",")} -ErrorAction SilentlyContinue) | Measure-Object CPU -Sum).Sum`]).toString().trim());
}

const r = await launch(); const b = await connect(r);
const results = [];
async function measure(name: string, url: string, params: Record<string, unknown>, secs = 5, background = false) {
  const page = await b.contexts()[0].newPage(); await applyUA(page);
  await page.goto(url);
  if (background) { const other = await b.contexts()[0].newPage(); await other.goto("https://example.com/"); await other.bringToFront(); }
  const s = await page.context().newCDPSession(page);
  let frames = 0, bytes = 0, first = 0, w = 0, h = 0;
  s.on("Page.screencastFrame", async (f: any) => {
    frames++; bytes += f.data.length * 0.75; if (!first) first = performance.now();
    w = f.metadata.deviceWidth; h = f.metadata.deviceHeight;
    await s.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  const cpu0 = cpuSeconds(); const t0 = performance.now();
  if (params.off) await sleep(secs * 1000);
  else { await s.send("Page.startScreencast", params as any); await sleep(secs * 1000); await s.send("Page.stopScreencast"); }
  const dt = (performance.now() - t0) / 1000; const cpu = cpuSeconds() - cpu0;
  results.push({ name, fps: +(frames / dt).toFixed(1), firstFrameMs: first ? Math.round(first - t0) : null,
    avgKB: frames ? Math.round(bytes / frames / 1024) : 0, cssSize: `${w}x${h}`, chromeCpuPctOfOneCore: Math.round((cpu / dt) * 100) });
  await page.close();
}
await measure("animated page, jpeg q60, every frame", ANIM, { format: "jpeg", quality: 60, everyNthFrame: 1 });
await measure("animated page, jpeg q60, max 960 wide", ANIM, { format: "jpeg", quality: 60, maxWidth: 960, maxHeight: 540, everyNthFrame: 1 });
await measure("animated page, everyNthFrame 2", ANIM, { format: "jpeg", quality: 60, everyNthFrame: 2 });
await measure("animated page, NO screencast (baseline)", ANIM, { off: true });
await measure("static page (plain text, nothing moves)", "data:text/html,<h1>Hello</h1><p>static</p>", { format: "jpeg", quality: 60 });
await measure("static page, NO screencast (baseline)", "data:text/html,<h1>Hello</h1><p>static</p>", { off: true });
await measure("real page (wikipedia)", "https://en.wikipedia.org/wiki/Screencast", { format: "jpeg", quality: 60 });
await measure("animated page in a background tab", ANIM, { format: "jpeg", quality: 60 }, 5, true);
const idleCpu0 = cpuSeconds(); await sleep(5000);
const idle = { chromeCpuPctOfOneCore_noScreencast: Math.round(((cpuSeconds() - idleCpu0) / 5) * 100) };
await quit(r, b);
save("t8-screencast", { results, idle });

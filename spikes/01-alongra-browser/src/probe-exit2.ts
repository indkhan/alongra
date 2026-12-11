import { readFileSync } from "node:fs";
import { join } from "node:path";
import { launch, connect, quit, applyUA, sleep, PROFILE, profilePids } from "./chrome.ts";
import type { Browser } from "playwright-core";
const exitType = () => JSON.parse(readFileSync(join(PROFILE, "Default", "Preferences"), "utf8")).profile?.exit_type;
async function login(b: Browser) { const p = await b.contexts()[0].newPage(); await applyUA(p); await p.goto("https://the-internet.herokuapp.com/login");
  await p.fill("#username", "tomsmith"); await p.fill("#password", "SuperSecretPassword!"); await p.click("button[type=submit]"); await p.waitForURL(/secure/); await p.close(); }
async function inn(b: Browser) { const p = await b.contexts()[0].newPage(); await p.goto("https://the-internet.herokuapp.com/secure"); const ok = p.url().endsWith("/secure"); await p.close(); return ok; }
for (let i = 0; i < 2; i++) {
  let r = await launch(); let b = await connect(r); await login(b); await quit(r, b);
  const et = exitType(); r = await launch(); b = await connect(r);
  console.log("Browser.close run", i, "exit_type", et, "session cookie kept:", await inn(b)); await quit(r, b);
}
// Clean exit: close every page target so the browser shuts itself down.
let r = await launch(); let b = await connect(r); await login(b);
const s = await b.newBrowserCDPSession();
const { targetInfos } = await s.send("Target.getTargets") as any;
for (const t of targetInfos.filter((t: any) => t.type === "page")) await s.send("Target.closeTarget", { targetId: t.targetId }).catch(() => {});
for (let i = 0; i < 100 && profilePids().length; i++) await sleep(100);
console.log("close-all-tabs: processes left", profilePids().length, "exit_type", exitType());
if (profilePids().length) await quit(r, b);
r = await launch(); b = await connect(r);
console.log("after close-all-tabs, session cookie kept:", await inn(b)); await quit(r, b);

// 6. Headless -> headed -> headless on the same profile.
// The owner opens the alongra browser as a normal window, logs in by hand (simulated here), and hands it back.
import { spawn } from "node:child_process";
import type { Browser } from "playwright-core";
import { launch, connect, quit, applyUA, profilePids, sleep, CHROME, PROFILE } from "./chrome.ts";
import { save } from "./out.ts";

async function tab(b: Browser, url: string) { const p = await b.contexts()[0].newPage(); await applyUA(p); await p.goto(url); return p; }
async function sauceIn(b: Browser) { const p = await tab(b, "https://www.saucedemo.com/inventory.html"); await sleep(500); const ok = (await p.locator(".inventory_list").count()) > 0; await p.close(); return ok; }
async function herokuIn(b: Browser) { const p = await tab(b, "https://the-internet.herokuapp.com/secure"); const ok = p.url().endsWith("/secure"); await p.close(); return ok; }
async function expandIn(b: Browser) { const p = await tab(b, "https://practice.expandtesting.com/secure"); await sleep(500); const ok = p.url().endsWith("/secure"); await p.close(); return ok; }
async function sessionSnap(b: Browser) { const s = await b.newBrowserCDPSession(); return ((await s.send("Storage.getCookies")) as any).cookies.filter((c: any) => c.session); }
async function restore(b: Browser, snap: any[]) { const s = await b.newBrowserCDPSession(); await s.send("Storage.setCookies", { cookies: snap.map(({ size, session, ...c }) => c) } as any); }

const res: Record<string, unknown> = {};

// Step 1: headless, the agent logs in to saucedemo (persistent cookie) and the-internet (session cookie).
let r = await launch(); let b = await connect(r);
let p = await tab(b, "https://www.saucedemo.com/");
await p.fill("#user-name", "standard_user"); await p.fill("#password", "secret_sauce"); await p.click("#login-button"); await p.waitForURL(/inventory/); await p.close();
p = await tab(b, "https://the-internet.herokuapp.com/login");
await p.fill("#username", "tomsmith"); await p.fill("#password", "SuperSecretPassword!"); await p.click("button[type=submit]"); await p.waitForURL(/secure/); await p.close();

// What happens if the owner clicks "Open in window" while headless still runs? (second chrome.exe on the same profile)
const t = performance.now();
const second = spawn(CHROME, [`--user-data-dir=${PROFILE}`, "https://example.com/"], { stdio: "ignore" });
const secondExit = await new Promise<number | null>((res) => { second.once("exit", (c) => res(c)); setTimeout(() => res(null), 5000); });
await sleep(1000);
res.openWhileHeadlessRuns = {
  secondProcessExitedAfterMs: secondExit === null ? "still running" : Math.round(performance.now() - t),
  tabsInHeadlessNow: b.contexts()[0].pages().map((x) => x.url()),
  note: "Chrome's process singleton hands the URL to the running headless browser; no window appears",
};
for (const x of b.contexts()[0].pages()) if (x.url().includes("example.com")) await x.close();

let snap = await sessionSnap(b);
const tq = performance.now(); await quit(r, b); const quitMs = Math.round(performance.now() - tq);

// Step 2: headed (owner's window). Still logged in?
r = await launch({ headless: false }); b = await connect(r);
await restore(b, snap);
res.headed = { switchMs: quitMs + r.launchMs, sauce: await sauceIn(b), heroku: await herokuIn(b) };
// Owner logs in by hand to another site in the window (simulated with the demo account).
p = await tab(b, "https://practice.expandtesting.com/login");
await p.fill("#username", "practice"); await p.fill("#password", "SuperSecretPassword!"); await p.click("button[type=submit]"); await p.waitForURL(/secure/); await p.close();
snap = await sessionSnap(b);
await quit(r, b); // owner closes the window = hand back

// Step 3: headless again.
r = await launch(); b = await connect(r);
const raw = { sauce: await sauceIn(b), heroku: await herokuIn(b), expand: await expandIn(b) };
await restore(b, snap);
res.headlessAgain = { switchMs: r.launchMs, withoutSessionRestore: raw, withSessionRestore: { sauce: await sauceIn(b), heroku: await herokuIn(b), expand: await expandIn(b) } };
await quit(r, b);
res.processesLeft = profilePids().length;
save("t6-headed", res);

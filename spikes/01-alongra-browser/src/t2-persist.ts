// 2. Persistence across quit + relaunch on the same profile.
// saucedemo: persistent cookie (10 min). the-internet: session cookie (rack.session).
import { rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import type { Browser } from "playwright-core";
import { launch, connect, quit, applyUA, PROFILE, sleep, profilePids, type Running } from "./chrome.ts";
import { save } from "./out.ts";

async function tab(b: Browser) { const p = await b.contexts()[0].newPage(); await applyUA(p); return p; }

async function sauceLogin(b: Browser) {
  const p = await tab(b);
  await p.goto("https://www.saucedemo.com/");
  await p.fill("#user-name", "standard_user"); await p.fill("#password", "secret_sauce");
  await p.click("#login-button"); await p.waitForURL(/inventory/);
  await p.close();
}
async function sauceLoggedIn(b: Browser) {
  const p = await tab(b);
  await p.goto("https://www.saucedemo.com/inventory.html"); await sleep(800);
  const ok = (await p.locator(".inventory_list").count()) > 0;
  await p.close(); return ok;
}
async function herokuLogin(b: Browser) {
  const p = await tab(b);
  await p.goto("https://the-internet.herokuapp.com/login");
  await p.fill("#username", "tomsmith"); await p.fill("#password", "SuperSecretPassword!");
  await p.click("button[type=submit]"); await p.waitForURL(/secure/);
  await p.close();
}
async function herokuLoggedIn(b: Browser) {
  const p = await tab(b);
  await p.goto("https://the-internet.herokuapp.com/secure");
  const ok = /\/secure$/.test(p.url()) && (await p.locator("a[href='/logout']").count()) > 0;
  await p.close(); return ok;
}
async function allCookies(b: Browser) {
  const s = await b.newBrowserCDPSession();
  const { cookies } = await s.send("Storage.getCookies") as any;
  return cookies as any[];
}
async function relaunch(r: Running, b: Browser, extraArgs: string[] = []) {
  await quit(r, b); const r2 = await launch({ extraArgs }); return { r: r2, b: await connect(r2) };
}
async function kill(r: Running) {
  execFileSync("taskkill", ["/F", "/T", "/PID", String(r.pid)]);
  for (let i = 0; i < 50 && profilePids().length; i++) await sleep(100);
}

const res: Record<string, unknown> = {};
rmSync(PROFILE, { recursive: true, force: true }); // fresh profile: no state from earlier runs

// A: normal quit / relaunch.
let r = await launch(); let b = await connect(r);
await sauceLogin(b); await herokuLogin(b);
const before = await allCookies(b);
({ r, b } = await relaunch(r, b));
const after = await allCookies(b);
res.normalQuit = {
  cookiesBefore: before.length, cookiesAfter: after.length,
  sessionCookiesBefore: before.filter((c) => c.session).length,
  sessionCookiesAfter: after.filter((c) => c.session).length,
  sauceStillLoggedIn_persistentCookie: await sauceLoggedIn(b),
  herokuStillLoggedIn_sessionCookie: await herokuLoggedIn(b),
};

// B: --restore-last-session (same as "Continue where you left off") keeps session cookies?
await herokuLogin(b);
({ r, b } = await relaunch(r, b, ["--restore-last-session"]));
res.restoreLastSessionFlag = { tabsRestored: b.contexts()[0].pages().length, herokuStillLoggedIn: await herokuLoggedIn(b) };
for (const p of b.contexts()[0].pages().slice(1)) await p.close();

// C: alongra keeps session cookies itself: snapshot before quit, put back after launch.
await herokuLogin(b);
const snap = (await allCookies(b)).filter((c) => c.session);
({ r, b } = await relaunch(r, b));
const plain = await herokuLoggedIn(b);
const s = await b.newBrowserCDPSession();
await s.send("Storage.setCookies", { cookies: snap.map(({ size, session, ...c }) => c) } as any);
res.sessionSnapshotRestore = { sessionCookiesSaved: snap.length, loggedInBeforeRestore: plain, loggedInAfterRestore: await herokuLoggedIn(b) };

// D: hard kill (crash, power loss) 3 s after login.
await b.contexts()[0].clearCookies(); await sleep(31000); // let the clear reach disk
await sauceLogin(b); await herokuLogin(b);
await sleep(3000); await kill(r);
r = await launch(); b = await connect(r);
const k3 = { sauce: await sauceLoggedIn(b), heroku: await herokuLoggedIn(b) };
// E: hard kill 35 s after login (Chrome flushes the cookie store about every 30 s).
await b.contexts()[0].clearCookies(); await sleep(31000);
await sauceLogin(b); await herokuLogin(b);
await sleep(35000); await kill(r);
r = await launch(); b = await connect(r);
res.hardKill = { after3s: k3, after35s: { sauce: await sauceLoggedIn(b), heroku: await herokuLoggedIn(b) } };
await quit(r, b);

save("t2-persist", res);

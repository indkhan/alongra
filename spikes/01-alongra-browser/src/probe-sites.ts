import { launch, connect, quit, applyUA } from "./chrome.ts";
const r = await launch(); const b = await connect(r); const ctx = b.contexts()[0];
async function tryit(name: string, url: string, user: string, pass: string, u: string, p: string, submit: string) {
  const page = await ctx.newPage(); await applyUA(page);
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.fill(u, user); await page.fill(p, pass); await page.click(submit);
    await page.waitForLoadState("load"); await page.waitForTimeout(1500);
    const cookies = (await ctx.cookies(page.url())).map(c => `${c.name} exp=${c.expires === -1 ? "session" : new Date(c.expires*1000).toISOString()}`);
    console.log(name, page.url(), cookies);
  } catch (e) { console.log(name, "ERR", String(e).slice(0, 200)); }
}
await tryit("the-internet", "https://the-internet.herokuapp.com/login", "tomsmith", "SuperSecretPassword!", "#username", "#password", "button[type=submit]");
await tryit("expandtesting", "https://practice.expandtesting.com/login", "practice", "SuperSecretPassword!", "#username", "#password", "button[type=submit]");
await tryit("saucedemo", "https://www.saucedemo.com/", "standard_user", "secret_sauce", "#user-name", "#password", "#login-button");
await tryit("practicetest", "https://practicetestautomation.com/practice-test-login/", "student", "Password123", "#username", "#password", "#submit");
await quit(r, b);

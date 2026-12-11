// 5. Several agents at once: independent CDP clients, each in its own tab, same profile.
import { chromium, type Page } from "playwright-core";
import { launch, quit, applyUA, ramMB } from "./chrome.ts";
import { save } from "./out.ts";

const r = await launch();
// Three separate CDP connections = three agents (separate websockets, separate Playwright instances).
const [a1, a2, a3] = await Promise.all([1, 2, 3].map(() => chromium.connectOverCDP(r.cdpHttp)));
const tab = async (b: typeof a1) => { const p = await b.contexts()[0].newPage(); await applyUA(p); return p; };

const log: string[] = [];
const t0 = performance.now();
const ts = () => Math.round(performance.now() - t0);

async function agent1(p: Page) {
  log.push(`${ts()} a1 start`);
  await p.goto("https://www.saucedemo.com/");
  await p.fill("#user-name", "standard_user"); await p.fill("#password", "secret_sauce");
  await p.click("#login-button"); await p.waitForURL(/inventory/);
  for (const id of ["sauce-labs-backpack", "sauce-labs-bike-light", "sauce-labs-onesie"]) await p.click(`#add-to-cart-${id}`);
  const n = await p.locator(".shopping_cart_badge").innerText();
  log.push(`${ts()} a1 done`); return { cart: n };
}
async function agent2(p: Page) {
  log.push(`${ts()} a2 start`);
  const titles = [];
  for (const u of ["https://en.wikipedia.org/wiki/Headless_browser", "https://the-internet.herokuapp.com/tables", "https://example.com/"]) {
    await p.goto(u); titles.push(await p.title());
  }
  const rows = await p.goto("https://the-internet.herokuapp.com/tables").then(() => p.locator("#table1 tbody tr").count());
  log.push(`${ts()} a2 done`); return { titles, rows };
}
// Timer test: is a tab that isn't "in front" throttled in headless? (both run at once)
async function timerRate(p: Page) {
  await p.goto("about:blank");
  return p.evaluate(() => new Promise<{ ticks: number; vis: string }>((res) => {
    let n = 0; const id = setInterval(() => n++, 10);
    setTimeout(() => { clearInterval(id); res({ ticks: n, vis: document.visibilityState }); }, 2000);
  }));
}

const [p1, p2, p3] = await Promise.all([tab(a1), tab(a2), tab(a3)]);
const [r1, r2, r3] = await Promise.all([agent1(p1), agent2(p2), timerRate(p3)]);
const ram = ramMB();
const timer2 = await Promise.all([timerRate(p1), timerRate(p2)]);

// Shared logins: agent 2 opens saucedemo's inner page; it is signed in because agent 1 logged in.
await p2.goto("https://www.saucedemo.com/inventory.html");
const sharedLogin = (await p2.locator(".inventory_list").count()) > 0;
// Agents can see each other's tabs at the CDP level (per-tab lock must be in code).
const a2SeesTabs = a2.contexts()[0].pages().length;
// Agent 1 disconnects (crash or done): do other agents and their tabs keep working?
await a1.close(); // disconnect only for connectOverCDP
await p2.goto("https://example.com/");
const a2AfterA1Gone = await p2.title();
const a3Pages = a3.contexts()[0].pages().length;

save("t5-agents", { r1, r2, timerTicksIn2s_whileOthersBusy: r3, timerTicksIn2s_twoTabsAtOnce: timer2, ram,
  sharedLogin, a2SeesTabs, a2AfterA1Gone, a3PagesAfterA1Gone: a3Pages, log });
await a2.close();
await quit(r, a3);

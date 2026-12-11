// 1. Launch real Chrome headless on its own profile; cold start, RAM, UA + client hints.
import { createServer } from "node:http";
import { rmSync } from "node:fs";
import { launch, connect, quit, ramMB, applyUA, chromeVersion, PROFILE, sleep } from "./chrome.ts";
import { save } from "./out.ts";

// Local echo server: shows the headers a site would see.
const srv = createServer((req, res) => {
  res.setHeader("Accept-CH", "Sec-CH-UA-Full-Version-List, Sec-CH-UA-Platform-Version");
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(req.headers));
});
await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
const echo = `http://127.0.0.1:${(srv.address() as any).port}/`;

type Mode = "plain" | "flag" | "cdp" | "flag+cdp";
async function probe(mode: Mode) {
  const r = await launch({ uaFlag: mode === "flag" || mode === "flag+cdp", hideWebdriver: mode !== "plain" });
  const b = await connect(r);
  const ctx = b.contexts()[0];
  const page = await ctx.newPage();
  if (mode.includes("cdp")) await applyUA(page);
  await page.goto(echo); await page.reload(); // second load carries Accept-CH hints
  const headers = JSON.parse(await page.locator("body").innerText());
  const js = await page.evaluate(async () => ({
    ua: navigator.userAgent,
    brands: (navigator as any).userAgentData?.brands?.map((x: any) => x.brand).join(", "),
    full: (await (navigator as any).userAgentData?.getHighEntropyValues(["fullVersionList"]))?.fullVersionList?.map((x: any) => x.brand + " " + x.version).join(", "),
    webdriver: navigator.webdriver,
  }));
  await quit(r, b);
  return {
    mode,
    uaHeaderHasHeadless: /Headless/i.test(headers["user-agent"]),
    secChUaHasHeadless: /Headless/i.test(headers["sec-ch-ua"] ?? ""),
    secChUa: headers["sec-ch-ua"],
    secChUaFull: headers["sec-ch-ua-full-version-list"],
    jsUaHasHeadless: /Headless/i.test(js.ua),
    jsBrands: js.brands,
    jsFull: js.full,
    webdriver: js.webdriver,
  };
}

// Cold start: fresh profile, then 3 warm starts on the same profile.
rmSync(PROFILE, { recursive: true, force: true });
const starts: { kind: string; ms: number }[] = [];
let r = await launch();
starts.push({ kind: "first ever (new profile)", ms: r.launchMs });
await sleep(1500);
const ramEmpty = ramMB();
let b = await connect(r);
const page = await b.contexts()[0].newPage();
await page.goto("https://en.wikipedia.org/wiki/Chrome", { waitUntil: "load" });
await sleep(1500);
const ramPage = ramMB();
const page2 = await b.contexts()[0].newPage();
await page2.goto("https://github.com/microsoft/playwright", { waitUntil: "load" });
await sleep(1500);
const ramTwoPages = ramMB();
await quit(r, b);
for (let i = 0; i < 3; i++) {
  r = await launch();
  starts.push({ kind: `relaunch ${i + 1}`, ms: r.launchMs });
  b = await connect(r);
  await quit(r, b);
}

const ua = [];
for (const m of ["plain", "flag", "cdp", "flag+cdp"] as const) ua.push(await probe(m));
srv.close();

save("t1-launch", { chrome: chromeVersion(), starts, ramEmpty, ramPage, ramTwoPages, ua });

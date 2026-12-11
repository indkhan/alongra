import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { launch, connect, quit, sleep, CHROME, PROFILE } from "./chrome.ts";
const exitType = () => { const j = JSON.parse(readFileSync(join(PROFILE, "Default", "Preferences"), "utf8")); return { exit_type: j.profile?.exit_type, exited_cleanly: j.profile?.exited_cleanly }; };
for (const headless of [true, false]) {
  const r = await launch({ headless }); const b = await connect(r); await quit(r, b);
  console.log(headless ? "headless" : "headed", "after Browser.close:", exitType());
}
// second chrome.exe while headless runs
const r = await launch(); const b = await connect(r);
const before = await (await fetch(r.cdpHttp + "/json/list")).json();
const second = spawn(CHROME, [`--user-data-dir=${PROFILE}`, "https://example.com/"], { stdio: "ignore" });
const code = await new Promise((res) => { second.once("exit", (c) => res(c)); setTimeout(() => res("running"), 5000); });
await sleep(1500);
const after = await (await fetch(r.cdpHttp + "/json/list")).json();
console.log("second exit code", code, "targets before", before.map((t: any) => t.type + " " + t.url), "after", after.map((t: any) => t.type + " " + t.url));
await quit(r, b);

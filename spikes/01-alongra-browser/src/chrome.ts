// Launch the real installed Chrome on a spike-only profile and expose CDP.
// One process per profile; agents connect to it over CDP (Playwright connectOverCDP).
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

export const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
export const PROFILE = resolve(import.meta.dirname, "..", "profile");

export function chromeVersion(): string {
  // chrome.exe --version prints nothing on Windows; read the version folder instead.
  const dir = "C:/Program Files/Google/Chrome/Application";
  const v = execFileSync("powershell", ["-NoProfile", "-Command",
    `(Get-Item '${CHROME}').VersionInfo.ProductVersion`]).toString().trim();
  return v || dir;
}

const major = () => chromeVersion().split(".")[0];
export const UA = () =>
  `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major()}.0.0.0 Safari/537.36`;

export function uaMetadata() {
  const full = chromeVersion();
  const m = full.split(".")[0];
  return {
    brands: [
      { brand: "Google Chrome", version: m },
      { brand: "Chromium", version: m },
      { brand: "Not_A Brand", version: "24" },
    ],
    fullVersionList: [
      { brand: "Google Chrome", version: full },
      { brand: "Chromium", version: full },
      { brand: "Not_A Brand", version: "24.0.0.0" },
    ],
    fullVersion: full,
    platform: "Windows",
    platformVersion: "19.0.0",
    architecture: "x86",
    model: "",
    mobile: false,
    bitness: "64",
    wow64: false,
  };
}

export interface Running {
  proc: ChildProcess;
  pid: number;
  cdpHttp: string; // http://127.0.0.1:port
  launchMs: number; // spawn -> /json/version answers
  headless: boolean;
}

export interface LaunchOpts {
  headless?: boolean;
  profile?: string;
  uaFlag?: boolean; // pass --user-agent
  hideWebdriver?: boolean;
  extraArgs?: string[];
}

export async function launch(opts: LaunchOpts = {}): Promise<Running> {
  const headless = opts.headless ?? true;
  const profile = opts.profile ?? PROFILE;
  mkdirSync(profile, { recursive: true });
  const portFile = join(profile, "DevToolsActivePort");
  if (existsSync(portFile)) rmSync(portFile);
  const args = [
    `--user-data-dir=${profile}`,
    "--remote-debugging-port=0",
    "--remote-debugging-address=127.0.0.1",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-features=ChromeWhatsNewUI",
    "--window-size=1366,768",
    // headless sets navigator.webdriver = true; this turns it off
    ...((opts.hideWebdriver ?? true) ? ["--disable-blink-features=AutomationControlled"] : []),
    ...(headless ? ["--headless"] : []),
    ...((opts.uaFlag ?? true) ? [`--user-agent=${UA()}`] : []),
    ...(opts.extraArgs ?? []),
    "about:blank",
  ];
  const t0 = performance.now();
  const proc = spawn(CHROME, args, { stdio: "ignore", detached: false });
  // Chrome writes the chosen port into DevToolsActivePort.
  let port = 0;
  while (performance.now() - t0 < 20000) {
    if (existsSync(portFile)) {
      // Chrome may still hold the file open (EBUSY on Windows); retry.
      let txt = "";
      try { txt = readFileSync(portFile, "utf8").split("\n")[0].trim(); } catch {}
      if (txt) { port = Number(txt); break; }
    }
    await new Promise((r) => setTimeout(r, 20));
  }
  if (!port) throw new Error("Chrome did not open a CDP port");
  const cdpHttp = `http://127.0.0.1:${port}`;
  while (performance.now() - t0 < 20000) {
    try { const r = await fetch(`${cdpHttp}/json/version`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 20));
  }
  return { proc, pid: proc.pid!, cdpHttp, launchMs: Math.round(performance.now() - t0), headless };
}

export async function connect(r: Running): Promise<Browser> {
  return chromium.connectOverCDP(r.cdpHttp);
}

/** Graceful quit through CDP so Chrome flushes cookies to disk. */
export async function quit(r: Running, browser?: Browser): Promise<void> {
  const b = browser ?? (await connect(r));
  const s = await b.newBrowserCDPSession();
  const exited = new Promise<void>((res) => r.proc.once("exit", () => res()));
  await s.send("Browser.close").catch(() => {});
  await Promise.race([exited, new Promise((res) => setTimeout(res, 10000))]);
  // wait until no chrome process with this profile remains
  for (let i = 0; i < 100 && profilePids(PROFILE).length; i++) await new Promise((r) => setTimeout(r, 100));
}

/** Chrome processes whose command line names this profile folder. */
export function profilePids(profile = PROFILE): number[] {
  const esc = profile.replace(/'/g, "''");
  const out = execFileSync("powershell", ["-NoProfile", "-Command",
    `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${esc}*' } | ForEach-Object { $_.ProcessId }`]).toString();
  return out.split(/\s+/).filter(Boolean).map(Number);
}

/** RAM of all processes of this profile: private bytes and working set, in MB. */
export function ramMB(profile = PROFILE): { procs: number; privateMB: number; workingSetMB: number } {
  const pids = profilePids(profile);
  if (!pids.length) return { procs: 0, privateMB: 0, workingSetMB: 0 };
  const out = execFileSync("powershell", ["-NoProfile", "-Command",
    `$p = Get-Process -Id ${pids.join(",")} -ErrorAction SilentlyContinue; ` +
    `"{0} {1} {2}" -f $p.Count, (($p | Measure-Object PrivateMemorySize64 -Sum).Sum), (($p | Measure-Object WorkingSet64 -Sum).Sum)`]).toString().trim();
  const [n, priv, ws] = out.split(" ").map(Number);
  return { procs: n, privateMB: Math.round(priv / 1048576), workingSetMB: Math.round(ws / 1048576) };
}

/** Apply UA + client hints override to one tab (needed per tab; the flag only fixes the UA string). */
export async function applyUA(page: Page): Promise<void> {
  const s = await page.context().newCDPSession(page);
  await s.send("Emulation.setUserAgentOverride", {
    userAgent: UA(), acceptLanguage: "en-US,en", platform: "Win32",
    userAgentMetadata: uaMetadata(),
  } as any);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

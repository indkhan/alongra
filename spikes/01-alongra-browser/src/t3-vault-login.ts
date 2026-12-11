// 3 + 4. Vault in Windows Credential Manager, login(site) by CDP bound to origin, TOTP 2FA.
import { createServer, type Server } from "node:http";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { launch, connect, quit, applyUA } from "./chrome.ts";
import * as vault from "./vault.ts";
import { login, LoginRefused } from "./login.ts";
import { totp, hotp } from "./totp.ts";
import { save } from "./out.ts";

// Capture everything we print so we can prove no secret reached the log.
const printed: string[] = [];
const ow = process.stdout.write.bind(process.stdout);
(process.stdout as any).write = (c: any, ...a: any[]) => { printed.push(String(c)); return ow(c, ...a); };
const ew = process.stderr.write.bind(process.stderr);
(process.stderr as any).write = (c: any, ...a: any[]) => { printed.push(String(c)); return ew(c, ...a); };

const res: Record<string, unknown> = {};

// --- TOTP: RFC 6238 appendix B vectors (SHA1, 8 digits, seed "12345678901234567890") ---
const rfcKey = Buffer.from("12345678901234567890");
const vectors: [number, string][] = [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"]];
res.totpRfcVectors = vectors.map(([t, want]) => ({ t, ok: hotp(rfcKey, BigInt(Math.floor(t / 30)), 8) === want }));

// --- Local test site: password form, then a TOTP form. Two ports = two origins. ---
const SEED = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"; // test seed, not a real account
const PW = "pw-" + randomBytes(9).toString("base64url");
function site(): Server {
  return createServer((req, res) => {
    const u = new URL(req.url!, "http://x");
    const html = (b: string) => { res.setHeader("Content-Type", "text/html"); res.end(`<!doctype html><body>${b}</body>`); };
    if (u.pathname === "/login") return html(`<form method=post action=/pw><input name=username autocomplete=username><input type=password name=password><button>Go</button></form>`);
    if (u.pathname === "/framed") return html(`<h1>Framed</h1><iframe src="${u.searchParams.get("src")}" width=600 height=200></iframe>`);
    let body = ""; req.on("data", (d) => (body += d)); req.on("end", () => {
      const f = new URLSearchParams(body);
      if (u.pathname === "/pw") {
        if (f.get("username") === "alice" && f.get("password") === PW) return html(`<form method=post action=/otp><label>Code <input name=otp autocomplete=one-time-code inputmode=numeric></label><button>Verify</button></form>`);
        return html(`<p id=r>bad password</p>`);
      }
      if (u.pathname === "/otp") {
        const now = Date.now();
        const ok = [-30000, 0, 30000].some((d) => totp(SEED, now + d) === f.get("otp"));
        return html(`<p id=r>${ok ? "2FA OK" : "2FA FAILED"}</p>`);
      }
      html("404");
    });
  });
}
const A = site(), B = site();
await new Promise<void>((r) => A.listen(0, "127.0.0.1", () => r()));
await new Promise<void>((r) => B.listen(0, "localhost", () => r()));
const oA = `http://127.0.0.1:${(A.address() as any).port}`;
const oB = `http://localhost:${(B.address() as any).port}`;

// --- Vault round trip ---
const SAUCE = "https://www.saucedemo.com", HEROKU = "https://the-internet.herokuapp.com";
vault.put({ origin: oA, username: "alice", password: PW, totp: SEED, note: "spike test" });
vault.put({ origin: SAUCE, username: "standard_user", password: "secret_sauce" });
vault.put({ origin: HEROKU, username: "tomsmith", password: "SuperSecretPassword!" });
const back = vault.get(oA)!;
const cmdkey = execFileSync("cmdkey", ["/list:alongra:site:*"]).toString();
res.vault = {
  roundTripPassword: back.password.reveal() === PW,
  roundTripTotp: back.totp?.reveal() === SEED,
  username: back.username,
  printedAs: `${back.password}`, jsonAs: JSON.stringify(back),
  listed: vault.list().map((e) => e.origin),
  cmdkeySeesTargets: (cmdkey.match(/alongra:site:/g) ?? []).length,
};

// --- Browser tests ---
const r = await launch(); const b = await connect(r); const ctx = b.contexts()[0];
async function tab(url: string) { const p = await ctx.newPage(); await applyUA(p); await p.goto(url); return p; }
async function tryLogin(name: string, url: string, saved: string) {
  const p = await tab(url);
  try { const out = await login(p, saved); return { name, result: "typed", ...out, page: p }; }
  catch (e) { return { name, result: e instanceof LoginRefused ? "refused" : "error", reason: String((e as Error).message), page: p }; }
}
const cases = [];
// Allowed: local site with password + TOTP.
let t = await tryLogin("local site, right origin, with 2FA", `${oA}/login`, oA);
cases.push({ ...t, page: undefined, pageSays: await t.page.locator("#r").innerText().catch(() => "?") });
// Allowed: two real public test sites.
t = await tryLogin("saucedemo, right origin", SAUCE, SAUCE);
cases.push({ ...t, page: undefined, landedOn: t.page.url() });
t = await tryLogin("the-internet, right origin", `${HEROKU}/login`, HEROKU);
cases.push({ ...t, page: undefined, landedOn: t.page.url() });
// Refused: saved for saucedemo, page is the-internet.
t = await tryLogin("saucedemo login asked on the-internet page", `${HEROKU}/login`, SAUCE);
cases.push({ ...t, page: undefined, fieldStillEmpty: (await t.page.locator("#password").inputValue()) === "" });
// Refused: saved for A, page on B (same form, other origin).
t = await tryLogin("A's login asked on B's page", `${oB}/login`, oA);
cases.push({ ...t, page: undefined });
// Refused: page on A, but the only password field is in an iframe from B.
t = await tryLogin("A's page with B's form in an iframe", `${oA}/framed?src=${encodeURIComponent(oB + "/login")}`, oA);
const frameEmpty = await t.page.frames()[1]?.locator("input[type=password]").inputValue().catch(() => "?");
cases.push({ ...t, page: undefined, iframeFieldStillEmpty: frameEmpty === "" });
// Refused: no saved login.
t = await tryLogin("site with nothing saved", "https://example.com/", "https://example.com");
cases.push({ ...t, page: undefined });
res.login = cases;
await quit(r, b);
A.close(); B.close();

// TOTP code shown for the record (a test seed, so it is fine to print).
res.totpExample = { seed: "test seed JBSWY3DP…", codeNow: totp(SEED) };

// Leak check: no secret ever printed.
save("t3-vault-login", res);
const all = printed.join("");
const leaked = [PW, "secret_sauce", "SuperSecretPassword!", SEED].filter((s) => all.includes(s));
// (secret_sauce / SuperSecretPassword! are public demo values; they would only show if we printed them.)

// Clean up test credentials.
for (const o of [oA, SAUCE, HEROKU]) vault.remove(o);
const left = vault.list().length;
save("t3-cleanup", { leakedSecretsInLog: leaked.length, alongraCredsLeft: left });

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { Browser } from "./browser.js";
import { settings } from "./privacy.js";
import { get, put, remove } from "./vault.js";
const root = mkdtempSync(join(tmpdir(), "alongra-browser-"));
const browser = new Browser(root, settings.parse({}));
const origin = "https://" + randomUUID() + ".invalid",
  target = origin + "/";
const signal = AbortSignal.timeout(60000);
try {
  const page = await browser.page("a");
  await page.route(target, (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<title>Fixture</title><p>Available</p><input type=email><input type=password><button onclick="this.textContent='Complete'">Continue</button>`,
    }),
  );
  const run = (kind: "login" | "click" | "site", value = "", check = "") =>
    browser.run("a", { kind, target, value, check }, signal);
  assert.ok((await run("site", "", "Available")).verified);
  put({ origin, username: "fixture", password: "synthetic-only" });
  await assert.rejects(
    browser.run("a", { kind: "login", target: "https://other.invalid", value: "", check: "" }, signal),
  );
  assert.equal(await page.locator("input[type=password]").inputValue(), "");
  assert.ok((await run("login")).verified);
  assert.equal(await page.locator("input[type=password]").inputValue(), "synthetic-only");
  assert.ok((await browser.frame("a"))!.length > 100);
  assert.ok((await run("click", "Continue", "Complete")).verified);
  await assert.rejects(run("click", "Continue", "Complete"));
  console.log("Verified Chrome, live frame, origin checks, synthetic login, exact click and postcondition");
} finally {
  remove(origin);
  assert.equal(get(origin), null);
  await browser.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}

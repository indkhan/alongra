import { chromium, type Page, type BrowserContext } from "playwright-core";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { get } from "./vault.js";
import { totp, secondsLeft } from "./totp.js";
import { blocked, localOnly, type Policy } from "./privacy.js";
import type { Step, Proof } from "./jobs.js";
export function webURL(raw: string) {
  const u = new URL(raw);
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    !(u.protocol === "https:" || (u.protocol === "http:" && ["127.0.0.1", "localhost"].includes(u.hostname)))
  )
    throw Error("Use an HTTPS address without embedded credentials or query parameters");
  return u;
}
async function login(page: Page, origin: string) {
  if (new URL(page.url()).origin !== origin) throw Error("Origin mismatch");
  const entry = get(origin);
  if (!entry || entry.origin !== origin) throw Error("No saved login");
  const fill = async (selector: string, value: string) => {
    const locator = page.locator(selector).filter({ visible: true });
    await locator.evaluate(
      (el, { origin, value }) => {
        if (
          window !== window.top ||
          location.origin !== origin ||
          !(el instanceof HTMLInputElement) ||
          !el.isConnected ||
          el.disabled ||
          el.readOnly ||
          (el.form && new URL(el.form.action).origin !== origin)
        )
          throw Error("Login target changed");
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        if (!el.isConnected || el.value !== value) throw Error("Field did not retain the login");
      },
      { origin, value },
      { timeout: 4000 },
    );
  };
  await fill('input[autocomplete="username"],input[type=email],input[name=username]', entry.username);
  await fill("input[type=password]", entry.password.reveal());
  if (entry.totp && (await page.locator("input[autocomplete=one-time-code]").count())) {
    if (secondsLeft() < 5) await delay(secondsLeft() * 1000 + 100);
    await fill("input[autocomplete=one-time-code]", totp(entry.totp.reveal()));
  }
}
export type Input =
  | { type: "click"; x: number; y: number }
  | { type: "key" | "text"; value: string }
  | { type: "wheel"; delta: number };
export class Browser {
  private context?: Promise<BrowserContext>;
  private pages = new Map<string, Page>();
  private idle?: NodeJS.Timeout;
  constructor(
    private root: string,
    private policy: Policy,
  ) {}
  async page(id: string) {
    clearTimeout(this.idle);
    const old = this.pages.get(id);
    if (old && !old.isClosed()) return old;
    const promise = (this.context ??= chromium
      .launchPersistentContext(join(this.root, "browser"), {
        channel: "chrome",
        headless: true,
        viewport: { width: 1080, height: 720 },
        acceptDownloads: false,
        serviceWorkers: "block",
      })
      .catch((e) => {
        this.context = undefined;
        throw e;
      }));
    const ctx = await promise;
    const p = await ctx.newPage();
    this.pages.set(id, p);
    p.setDefaultTimeout(6000);
    p.on("popup", (popup) => void popup.close().catch(() => {}));
    await p.route("**/*", (route) => {
      const req = route.request(),
        url = req.url();
      if (
        req.isNavigationRequest() &&
        (!/^https?:/.test(url) || blocked({ app: "Chrome", url, title: "" }, this.policy))
      )
        return route.abort();
      return route.continue();
    });
    return p;
  }
  async run(id: string, s: Step, signal: AbortSignal): Promise<Proof> {
    const url = webURL(s.target);
    if (blocked({ app: "Chrome", url: url.href, title: "" }, this.policy)) throw Error("Excluded site");
    const p = await this.page(id);
    signal.throwIfAborted();
    if (s.kind === "site") {
      const response = await p.goto(url.href, { waitUntil: "domcontentloaded", timeout: 25000 });
      if (!response?.ok() || new URL(p.url()).origin !== url.origin) throw Error("Check destination");
    } else {
      if (p.url() !== url.href) throw Error("Page changed");
      if (s.kind === "login") {
        await login(p, url.origin);
        return {
          evidence: "Filled the sign-in form on " + url.origin + ". Submission is separate.",
          verified: true,
        };
      }
      if (s.kind === "fill") {
        const [label, ...rest] = s.value.split("\n");
        const input = p.getByLabel(label!, { exact: true });
        if ((await input.getAttribute("type")) === "password") throw Error("Use login");
        await input.fill(rest.join("\n"));
        return {
          evidence: "Checked field " + label,
          verified: (await input.inputValue()) === rest.join("\n"),
        };
      }
      if (s.kind !== "click" || !s.check) throw Error("Click needs a result to check");
      const target = p.getByText(s.value, { exact: true });
      if ((await target.count()) !== 1 || p.url() !== url.href) throw Error("Ambiguous target");
      if (await p.getByText(s.check, { exact: false }).first().isVisible()) throw Error("Already visible");
      signal.throwIfAborted();
      await target.click();
    }
    if (s.check) await p.getByText(s.check, { exact: false }).first().waitFor({ state: "visible" });
    const title = await p.title();
    if (
      new URL(p.url()).origin !== url.origin ||
      blocked({ app: "Chrome", url: p.url(), title }, this.policy)
    )
      throw Error("Destination changed");
    const snapshot = await p.locator("body").ariaSnapshot();
    return {
      verified: !!snapshot,
      localOnly:
        localOnly({ app: "Chrome", url: p.url(), title }, this.policy) ||
        localOnly({ app: "Chrome", url: url.href, title }, this.policy),
      evidence:
        title +
        "\n" +
        (s.check ? "Found " + s.check + "\n" : "") +
        snapshot.replace(/textbox[^\n]*/gi, "textbox").slice(0, 3200),
    };
  }
  async frame(id: string) {
    return this.pages.get(id)?.screenshot({ type: "jpeg", quality: 65, timeout: 2000 });
  }
  async input(id: string, input: Input) {
    const p = this.pages.get(id);
    if (!p) throw Error("No live tab");
    if (input.type === "click") await p.mouse.click(input.x * 1080, input.y * 720);
    else if (input.type === "wheel") await p.mouse.wheel(0, input.delta);
    else if (input.type === "key") await p.keyboard.press(input.value);
    else await p.keyboard.insertText(input.value);
  }
  async release(id: string) {
    const p = this.pages.get(id);
    this.pages.delete(id);
    await p?.close().catch(() => {});
    if (!this.pages.size) {
      clearTimeout(this.idle);
      this.idle = setTimeout(() => void this.close(), 60000);
      this.idle.unref();
    }
  }
  async close() {
    clearTimeout(this.idle);
    const ctx = this.context;
    this.context = undefined;
    this.pages.clear();
    await (await ctx)?.close();
  }
}

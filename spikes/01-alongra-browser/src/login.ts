// login(page, site): types the saved username + password (and a TOTP code) by code, through CDP,
// only into a frame whose origin equals the saved origin. Models never see the values.
import type { Page, Frame, Locator } from "playwright-core";
import * as vault from "./vault.ts";
import { totp, secondsLeft } from "./totp.ts";

export class LoginRefused extends Error {}

const USER_SEL = [
  "input[autocomplete~=username]", "input[type=email]",
  "input[name*=user i]", "input[id*=user i]", "input[name*=login i]", "input[name*=email i]",
].join(",");
const PASS_SEL = "input[type=password]";
const OTP_SEL = [
  "input[autocomplete=one-time-code]", "input[name*=otp i]", "input[id*=otp i]",
  "input[name*=totp i]", "input[name*=code i]", "input[id*=code i]", "input[name*=token i]",
].join(",");

const originOfFrame = (f: Frame) => { try { return new URL(f.url()).origin; } catch { return "null"; } };

/** Frames on the saved origin that contain a visible field matching sel. */
async function findField(page: Page, origin: string, sel: string): Promise<{ frame: Frame; loc: Locator } | null> {
  for (const frame of page.frames()) {
    if (originOfFrame(frame) !== origin) continue;
    const loc = frame.locator(sel).filter({ visible: true }).first();
    if (await loc.count()) return { frame, loc };
  }
  return null;
}

/** Type text into the focused element with CDP Input.insertText, after checking origin and focus again. */
async function typeInto(page: Page, frame: Frame, loc: Locator, origin: string, text: string) {
  await loc.click(); await loc.fill(""); // focus + clear (no secret involved)
  if (originOfFrame(frame) !== origin || new URL(page.url()).origin !== origin)
    throw new LoginRefused("origin changed before typing");
  const focused = await loc.evaluate((el) => el === document.activeElement);
  if (!focused) throw new LoginRefused("field lost focus before typing");
  const s = await page.context().newCDPSession(page);
  try { await s.send("Input.insertText", { text }); } finally { await s.detach(); }
}

export interface LoginResult { origin: string; typedUser: boolean; typedPassword: boolean; typedTotp: boolean }

export async function login(page: Page, site: string, opts: { submit?: boolean; waitForOtpMs?: number } = {}): Promise<LoginResult> {
  const entry = vault.get(site);
  if (!entry) throw new LoginRefused(`no saved login for ${vault.originOf(site)}`);
  const pageOrigin = new URL(page.url()).origin;
  if (pageOrigin !== entry.origin) throw new LoginRefused(`page is on ${pageOrigin}, saved login is for ${entry.origin}`);

  const pass = await findField(page, entry.origin, PASS_SEL);
  if (!pass) throw new LoginRefused(`no password field in a frame on ${entry.origin}`);
  const user = await findField(page, entry.origin, USER_SEL);
  const res: LoginResult = { origin: entry.origin, typedUser: false, typedPassword: false, typedTotp: false };
  if (user) { await typeInto(page, user.frame, user.loc, entry.origin, entry.username); res.typedUser = true; }
  await typeInto(page, pass.frame, pass.loc, entry.origin, entry.password.reveal()); res.typedPassword = true;
  if (opts.submit ?? true) await pass.loc.press("Enter");

  if (entry.totp) {
    // Wait for a 2FA field on the same origin.
    const deadline = Date.now() + (opts.waitForOtpMs ?? 8000);
    let otp = null;
    while (Date.now() < deadline && !(otp = await findField(page, entry.origin, OTP_SEL)))
      await page.waitForTimeout(250);
    if (otp) {
      if (secondsLeft() < 5) await page.waitForTimeout(secondsLeft() * 1000 + 200);
      await typeInto(page, otp.frame, otp.loc, entry.origin, totp(entry.totp.reveal())); res.typedTotp = true;
      if (opts.submit ?? true) await otp.loc.press("Enter");
    }
  }
  await page.waitForLoadState("load").catch(() => {});
  return res;
}

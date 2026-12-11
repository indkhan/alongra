# 0030 — alongra's own browser and a Passwords page

- Status: Accepted
- Date: 2026-12-10
- Amends: [0026](0026-agent-computers-and-grants.md), ANSWERS D1 (site checks)

## Context
Many of the owner's things have no API or MCP: the uni portal and webmail, the course CMS, booking sites. The owner doesn't want to log alongra in each time. They want it to work the way Dots and Muse have their own browser: it is always signed in, and it is used whenever a question touches those sites, while the owner keeps using their own browser normally.

## Decision
- **One persistent "alongra browser":** a headless Chrome profile owned by the orchestrator. It is always available and stays signed in to the owner's sites.
  - Every agent with a `browser` grant can use it in its own tabs (lock per tab), so logins are shared, not repeated per task.
  - Separate profiles are still made when a task or Crew member needs other logins or a clean slate.
  - The owner can watch it as a tile and open it as a normal window at any time (for example to log in once by hand).
- **Passwords page in Settings** (Accounts › Passwords), like Chrome's password manager: site, username, password, and an optional TOTP seed for 2FA.
  - Ways in: type it on the page, say it ("my uni password is …"), or import Chrome's password export once.
  - Stored in Windows Credential Manager, never in the record, the notebook or a model call. Said passwords are redacted from the turn before storage.
  - `login(site)` types them by code, only on that site's origin. With a TOTP seed, 2FA is automatic. pushTAN and SMS use "hand me the wheel".
- **Use:** when a request or a watch touches a site the alongra browser knows ("what's new on Moodle?", "check my uni mail"), the orchestrator uses it directly, logging in again by code when a session has expired.
- **Persistence (spike 1):** quit gracefully; alongra snapshots session cookies on quit and re-injects them on start. Chrome flushes cookies on a ~30 s timer, so a crash or power loss within ~30 s of a login can lose it; re-login by code covers that, and alongra flushes the session store at least every 30 s while a login is fresh.
- **Fingerprint:** plain headless says `HeadlessChrome` and `webdriver=true`. Required recipe: `--user-agent=<real UA>`, `--disable-blink-features=AutomationControlled`, and a per-tab CDP `Emulation.setUserAgentOverride` with userAgentMetadata.
- **Headed take-over is a restart,** not a second window (Chrome hands the URL to the running headless instance): save tabs and session cookies, quit, relaunch headed on the same profile (~1.2 s out, ~0.5 s back). Agents pause and reconnect. Tile take-over (ADR 0026) stays the default.
- **Vault rules:** exact origin match (scheme, host, port), top frame only, no fill in a cross-origin iframe; several usernames per origin need a chooser; the imported CSV is deleted after import. Chrome 127+ app-bound encryption means the manual CSV export is the only import route.
- **Budget:** about 350 MB base plus about 180 MB per open page. Screencast only while a tile is visible (JPEG q60, width capped at 960, `everyNthFrame` for unfocused tiles).
- **No persistent Windows session.** Agent Windows sessions stay on demand (under 1 s), because logins live in the browser.

## Consequences
- Any agent with a browser grant can reach every account in the alongra browser. The owner accepts this (open by default, single user). Outward actions still go through the gate.
- Spike 1 done (2026-12-11): persistence across quit and kill, login by code, TOTP, shared tabs, take-over and CSV import all pass. Not yet tested: real OS sleep/resume and reboot, and sites with bot defenses (Cloudflare, Google).

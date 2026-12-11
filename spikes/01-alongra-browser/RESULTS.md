# Spike 1 results: alongra browser + passwords

Date 2026-12-11. Windows 11, Chrome 158.0.8127.108, Node + playwright-core over CDP (`--remote-debugging-port=0`, bound to 127.0.0.1), koffi for Credential Manager. Test targets only: local test servers (vault/2FA/iframe tests) and the public demo sites saucedemo.com and the-internet.herokuapp.com. No real account was used and no real Chrome profile was touched (profile is `./profile`, git-ignored). Raw numbers: `out/*.json`. Scripts: `src/t*.ts`.

## Verdict

| # | Test | Result |
|---|------|--------|
| 1 | Persistent headless Chrome over CDP, start time, RAM, UA | PASS (with a UA fix) |
| 2 | Always signed in across quit, restart, hard kill | PASS with 2 caveats (session cookies, 30 s flush) |
| 3 | Vault: Credential Manager, `login(site)` by code on saved origin only | PASS |
| 4 | TOTP (RFC 6238) auto 2FA | PASS |
| 5 | Agents in own tabs, shared logins | PASS |
| 6 | Headed take-over and back | PASS with a caveat (needs a restart, ~1.2 s) |
| 7 | Chrome password CSV import | PASS |
| 8 | Screencast to a tile | PASS (CPU cost noted) |
| - | Survives real OS sleep/resume | NOT TESTED (cannot be done unattended); see open items |

## Numbers

- Launch (headless, CDP ready): 295 ms first ever, 260-279 ms on relaunch.
- RAM (all Chrome processes of the profile): empty 11 procs, 346 MB private / 637 MB working set; one page 513 / 932 MB; two pages 699 / 1184 MB. About +170-190 MB private per page.
- Idle CPU: 3% of one core.
- Screencast (JPEG q60): animated page 96 fps, 15 KB/frame, 207% of a core; capped at 960 px wide: 99 fps, 9 KB, 123%; every 2nd frame 42 fps; static Wikipedia page 50 fps, 120 KB/frame, 246%; page in a background tab still streams (101 fps). First frame 20-120 ms.
- Headed switch: headless to headed 1.19 s; back to headless 0.46 s.

## 1. Launch and fingerprint

Plain `--headless` leaks: UA says `HeadlessChrome`, `navigator.webdriver` is true. Fix that works: `--user-agent=<real UA>` plus `--disable-blink-features=AutomationControlled` plus per-tab CDP `Emulation.setUserAgentOverride` with userAgentMetadata. The flag alone fixes the UA string but leaves client-hint full version empty (`Sec-CH-UA-Full-Version`, `navigator.userAgentData` full version), which is a tell. The CDP override must be applied per tab (helper `applyUA` in `src/chrome.ts`). Flag + CDP gives a UA, Sec-CH-UA and JS brands identical to headed Chrome.

## 2. Persistence

- Normal quit + relaunch: persistent cookies survive (saucedemo stays logged in). Session cookies are dropped (the-internet's `rack.session`): 6 cookies before, 5 after.
- `--restore-last-session` restores tabs and the session cookie. A second approach also works: snapshot session cookies ourselves on quit and re-inject on start (`sessionSnapshotRestore`: logged out, then logged in after restore). The snapshot is the safer default because it does not depend on tab restore.
- Hard kill (taskkill /F /T): state written to disk about 30 s earlier survives; killed 3 s after login, both logins were LOST; at 35 s both survived. Chrome flushes the cookie store on a roughly 30 s timer.

Surprise: so "always signed in" is only true if we quit gracefully or wait out the flush. Crash/power loss in the first ~30 s after a login loses it.

## 3-4. Vault, login by code, TOTP

- Passwords live in Windows Credential Manager (`alongra:<origin>` targets via koffi CredWrite/CredRead; `cmdkey /list` shows 4 target names, no secrets). Round trip of password and TOTP seed OK. The `Secret` wrapper prints and JSON-serializes as `[secret]`; log grep after all tests found 0 leaked secrets; test credentials were removed afterwards (0 left).
- `login(site)` typed on: local site with 2FA ("2FA OK"), saucedemo (landed on inventory), the-internet (landed on /secure).
- Refused (field stays empty) in all of: saved login for site A asked on a site B page; `localhost` vs saved `127.0.0.1` (exact origin incl. host and port is required); an A page that embeds B's login form in an iframe (only top-frame fields on the saved origin are filled); no saved login at all.
- TOTP: all 6 RFC 6238 SHA-1 vectors pass; code is generated at use time from the seed, wait-for-next-window logic included.

## 5. Agents in own tabs

Two agents drive separate tabs at once in one browser (own `newPage`), both see the shared login (`sharedLogin: true`), a second agent sees all 4 pages, and the browser and its pages survive when agent 1 disconnects. Timers in two simultaneously busy tabs ran at full rate (200 ticks in 2 s, visibility "visible"), so no background-tab throttling when each tab is its own page and emulated visible. 15 procs / 542 MB private with the test load.

## 6. Headed take-over

Opening a second `chrome.exe` on the same profile while headless runs does NOT show a window: the process singleton hands the URL to the headless instance and the new process exits (1.1 s). So take-over needs: save tabs and session cookies, quit headless, relaunch headed on the same profile, reopen. Result: both logins preserved, expandable page state preserved, 1.2 s out and 0.46 s back; no processes left behind. Agent CDP connections drop during the switch and must reconnect (orchestrator should pause the agent anyway).

## 7. Chrome CSV import

6-row export: 3 imported, 1 non-web row (android://) skipped, 1 bad URL reported, 1 origin with two usernames kept as two entries. Quoted/escaped passwords with commas and quotes round trip. Note column kept. The CSV file is deleted after import (verified gone). Chrome 127+ encrypts stored passwords with app-bound encryption, so reading Chrome's own profile is not an option; the manual CSV export is the only route, as the ADR says.

## What to change in ADR 0030 and spec §9

1. ADR 0030: add "Gracefully quit; snapshot session cookies and re-inject on start; flush session store at least every 30 s while a login is fresh", and say that a crash within ~30 s of login can lose it, so re-login by code covers it.
2. ADR 0030 / spec §9 "headed take-over": state it is a restart of the browser (about 1.2 s), not opening a second window; agents pause and reconnect. Alternative if that is too jarring: show the tile with screencast + input forwarding (CDP Input.dispatch*) instead of a real window, keeping headless always.
3. Spec §9 says "a headless Chrome profile per agent or task"; ADR 0030 says one shared persistent profile. Make §9 say shared by default (tab per agent), separate profile only for a clean slate.
4. Spec §9: add the UA recipe (flag + per-tab CDP override + AutomationControlled off) as required, else `HeadlessChrome` and `webdriver=true` get sites to block.
5. Vault: specify exact-origin match (scheme+host+port), top frame only, no cross-origin iframe fill; multiple usernames per origin need a chooser. Import should delete the CSV.
6. Screencast: only run while a tile is visible (120-250% CPU of a core while streaming vs 3% idle); cap width (960) and use JPEG q60; use `everyNthFrame` for non-focused tiles.
7. Budget: plan about 350 MB base plus about 180 MB per open page.

## Open items

- Real sleep/resume and Windows reboot were not exercised (the cookie behavior implies the same as quit/kill, but verify once manually).
- No real 2FA site, pushTAN or SMS flows (by design: "hand me the wheel").
- Sites with bot defenses (Cloudflare, Google) were not tried: no real logins allowed here.

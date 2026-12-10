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
- **No persistent Windows session.** Agent Windows sessions stay on demand (under 1 s), because logins live in the browser.

## Consequences
- Any agent with a browser grant can reach every account in the alongra browser. The owner accepts this (open by default, single user). Outward actions still go through the gate.
- Spike 1 covers it: persistence across restart and sleep, re-login by code, and the import of Chrome's password export.

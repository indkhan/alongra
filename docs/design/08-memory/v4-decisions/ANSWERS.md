# §8 v4 decisions: the owner's answers (one by one)

The final plan is written only after all decisions are answered.

## Corrections to v4 (the owner had already decided these; ux.md §10)
- **No monthly spend cap.** Spend is shown on the Models page. (v4's D13 cap is dropped.)
- **Quiet follows Windows** (Do not disturb, fullscreen, calls). **No fixed hours by default.** A "quiet hours" setting exists but is empty; the owner can add hours.
- **Screen text is kept 14 days** (v4 said 90 by mistake).

## Decision 1 · Sources (2026-12-07)
**Answer:** for anything without a simple connection, alongra **opens the site itself** in its own browser and reads it. This covers university mail and the course CMS, the bank, portals and DB. No special connector per university or bank. The owner can say "check my uni mail every second day" or "check my CMS", and it becomes a standing check. With a saved password it logs in on its own, not only when a session already exists.

**What follows:**
- **Two ways in:**
  - Connectors stay where a clean API already exists (Gmail, Calendar, Notion, WhatsApp Web, Google Contacts).
  - Everything else is a **site check** in the agent's own Chrome profile (`box-browser`, ADR 0010/0021).
- **What a site check stores:** code captures what the page shows (URL, time, text, screenshot, hash) as evidence. Guarantee 2 holds: the model navigates, but the capture is made by code.
- **Cost:** a check compares the new capture with the last one in code, and the model runs only when something changed.
- **Credentials:** stored in Windows Credential Manager and typed into the login form by code. The model calls `login(site)` and never sees the password, so a page can't trick it into leaking one. This changes ux §5 ("credentials never pass through alongra") because the owner chose it.
- **2FA:**
  - TOTP codes can be generated if the owner gives the seed.
  - pushTAN or SMS uses "hand me the wheel" (ux §5).
- **Bank (old D5): settled by this.** alongra opens online banking when asked or on a schedule. No FinTS, PSD2 or CSV needed. A CSV drop stays as an optional extra.
- **Screen "Never watch: banks" is unchanged.** That rule is about watching the owner's own screen. alongra's browser visiting the bank on instruction is separate.
- **DB status and arXiv** are ordinary site checks.

## Decision 2 · While the laptop sleeps (2026-12-07)
**Answer:** assume the laptop is on 24/7. **No outpost box, VPS or phone host is built.**
- alongra starts at login (ADR 0009).
- After a sleep or a shutdown, it catches up when the laptop opens, urgent things first. Checks whose time passed run then.
- Owners who want it always on can run it on their own Mac mini or VPS. That isn't a product feature.
- v4 build step 2 ("always-on host + ntfy") is dropped.

## Dropped question
- **Bachelor's vs master's** doesn't affect the design. It was only a fact in the Mistral example, and alongra learns it from the owner's data like any other claim.

## Decision 3 · Reaching the owner away from the laptop, and location (2026-12-07)
**Answer:** for now, everything shows **on the laptop only**. No phone channel and no location in this version.
- **Later:** a Telegram bot for the emergency lane, two-way ([issue #7](https://github.com/indkhan/alongra/issues/7)). Location inference goes with it.
- The emergency lane still exists. For now it means "show at once on the laptop, even when Windows quiet is on".

## Decision 4 · Knowing what's open (2026-12-07)
**Answer:** **read the screen only.** There is **no browser extension, now or later.** It must work the same in any browser and whether apps are desktop or web, because it sees the whole screen.
- An Opus deep dive on the best way to read the screen is running; it may also run read-only experiments on this machine. Results: `experiments/screen/REPORT.md`.
- ADR 0008 stays "no extension". The extension is removed from the plan for good.

## Decision 5 · What counts as "the source" (2026-12-07)
**Answer: B.** The source is the item itself, plus places strongly tied to the loop:
- its thread;
- its calendar event;
- the project page that names it;
- the 1:1 chat with the person it's waiting on;
- the portal or booking page of that deadline or trip.

Never a bare inbox, a big group chat or just opening an app. Tied places need more confidence than the exact item. ADR 0018's "comes back once" counts across all of a loop's places together.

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

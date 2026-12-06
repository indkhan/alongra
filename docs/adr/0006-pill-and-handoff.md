# 0006 — The pill; handoff is a verb

- Status: Accepted
- Date: 2026-12-06

## Context
Considered: auto-dismissing corner toasts (become noise, countdown is distracting), an ambient screen-edge strip, a separate command bar. Wanted: one place to look, never in the way.

## Decision
- A small, quiet **pill** at the screen edge is the single surface:
  - **Proactive:** shows at most one relevant offer/result; no sound, no countdown. Pending items show as a counter.
  - **Command bar:** the hotkey expands the pill into an input with my current context attached as removable chips.
- **Handoff is a verb:** hotkey over an email, tab, file, chat or selection → the source is pinned and **one concrete outcome is proposed**. Enter hands it off; typing is optional. Cards keep links to both the source and the result.
- Toasts are used only for completions of work I handed off, and commit requests.
- Responses: Do it · Edit · Later, when I'm back here · Never for this. Ignoring = unknown (not a "no").

## Consequences
- Needs a capable always-on-top overlay window that never steals focus unless summoned.
- Detailed look and interaction live in the UX doc.

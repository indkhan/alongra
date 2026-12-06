# Continue here

Last session: 2026-12-06. Branch `main`, everything pushed.

## Where we are

We are designing the UX one section at a time:
1. A canvas of 4–5 options plus a recommendation.
2. You pick.
3. The decision goes into [ux.md](ux.md), with an ADR when the architecture changes.

| # | Section | Status |
|---|---|---|
| 1 | Pill & handoff | Decided |
| 2 | Task board & live work | Decided |
| 3 | Answers | Decided (D + E) |
| 4 | Approvals & receipts | Decided (D + E) |
| 5 | Asks & problems | Decided (D + E) |
| 6 | Proactive moments | Decided (B + confident taps, [ADR 0018](adr/0018-offer-timing-coworker.md)) |
| 7 | Agents & Crew | Decided: C + simple chat + creation in the board ([ADR 0019](adr/0019-crew-model.md), ux.md §7) |
| 8 | Memory | Not started |
| 9 | Search & history | Not started |
| 10 | Settings & privacy | Not started |
| 11 | Onboarding | Not started |
| 12 | Voice | Not started |

## Next up

1. Optional: add a Crew scene to the walkthrough ([design/walkthrough](design/walkthrough/project/)). It would show the Ride Finder chat from its face in the pill, and creating a Crew member in the board with rehearsal.
2. **§8 Memory:**
   - talk architecture first ([ADR 0013](adr/0013-memory.md); Crew memory vs job facts vs "about me" from ADR 0019);
   - look at the market and open source;
   - ask Sol for an independent plan;
   - then the design canvas.

## Other pointers

- Walkthrough of sections 1–6: https://claude.ai/artifact/N1rQoc6tVrGLf62WCeRS4v
- Future enhancements live in GitHub issues, e.g. [#1 Watch me do it once](https://github.com/indkhan/alongra/issues/1).
- Taste: no side panels, chat panels, modals, separate inboxes, overlays on other apps, or toasts. Everything grows from the pill, with real results and quiet by default.

## To resume, say

> Continue alongra planning from docs/NEXT.md.

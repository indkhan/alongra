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
| 7 | Agents & Crew | **Architecture decided ([ADR 0019](adr/0019-crew-model.md)); design pick open** |
| 8 | Memory | Not started |
| 9 | Search & history | Not started |
| 10 | Settings & privacy | Not started |
| 11 | Onboarding | Not started |
| 12 | Voice | Not started |

## Open decision: §7 design

Canvas: https://claude.ai/artifact/QQ2uRctGa8UHGgNpM41Cic. Source: [design/07-crew/project/](design/07-crew/project/).

The options:
- **A** Roster + chat per bot (market: Grok Bot)
- **B** Card with rules (market: Dots, Spark)
- **C** Faces in the pill
- **D** The work is the conversation (clickable rehearsal)
- **E** The office on desktop 2

**Recommended: C + D.**
- **C, reaching Crew:** faces in the pill on hover. A filled ring brings updates; a hollow ring is quiet.
- **D, each Crew page:** the page is its live result. You talk by writing on the work, and lessons are scoped on the spot. Rehearsal is a replay of your real week.
- **From E:** keep its live screen as the hover peek on the agent wall.

## After the §7 pick

1. Record the decision in ux.md §7 and commit.
2. Optionally extend the walkthrough ([design/walkthrough](design/walkthrough/project/)) with a Crew scene.
3. Start §8 Memory: talk architecture first, then the design canvas (same flow as §7).

## Other pointers

- Walkthrough of sections 1–6: https://claude.ai/artifact/N1rQoc6tVrGLf62WCeRS4v
- Future enhancements live in GitHub issues, e.g. [#1 Watch me do it once](https://github.com/indkhan/alongra/issues/1).
- Taste: no side panels, chat panels, modals, separate inboxes, overlays on other apps, or toasts. Everything grows from the pill, with real results and quiet by default.

## To resume, say

> Continue alongra planning from docs/NEXT.md. For §7 I pick: …

# 0025 — Screen to offer: Quick reads every screen segment

- Status: Accepted
- Date: 2026-12-10
- Amends: [0008](0008-sensing.md), [0018](0018-offer-timing-coworker.md), [0020](0020-brains-and-routing.md), [0024](0024-ai-call-categories.md); changes ux §10 "Screen to cloud"
- Details: [screen-to-offer.md](../design/12-v1-gaps/screen-to-offer.md) · decisions: [DECISIONS.md](../design/12-v1-gaps/DECISIONS.md)

## Context
ADR 0018 says *when* an offer is shown, and the [screen report](../design/08-memory/experiments/screen/REPORT.md) says *how* the screen is read. Nothing said how screen activity becomes an offer. ADR 0020/0024 kept screen moments "code-first", and ux §10 said "nothing streams; images only on hotkey or task".

No shipped product runs a model over the screen all day to make offers. Google Magic Cue is the closest, and is mostly judged unhelpful. What kills these features is annoyance, not cost. The owner decided that AI cost is not a constraint, and that seeing more is fine as long as alongra doesn't offer more.

## Decision
- **The Quick model reads the text of every screen segment.** A segment is a settled view of one object: one window, one item, after the sensor settles. There is no video stream.
- **Screenshots may go to cloud models** when a window has little text (canvas, images, video, remote desktop), or when a run needs to see it.
- **Two lanes:**
  - **At the source (code, under 100 ms):** when the owner opens an item alongra already prepared for (a draft, a loop answer), code shows it through ADR 0018. No model call is needed.
  - **Every segment (Quick):** Quick gets the window text (or a screenshot), the Now card, the open-loop index and that kind's recent outcomes. It answers: is there help here, what kind, small or big, and how sure?
    - Small: the work is done quietly (draft-by-cost, ADR 0003).
    - Big: a concrete question.
    - Unclear: escalate to Deep.
- **Kinds of help in v1:**
  1. drafts at the source;
  2. pages tied to an open loop;
  3. stuck on the same error;
  4. deadlines seen on pages (quiet capture into fixed points);
  5. **"I saw you were about to do this, so I did it":** alongra does it in its own environment and shows the result when the owner gets there, or "already done". Outward effects wait at the gate.
- **Code signals are hints for Quick, not gates:** a repeated error line, a new date near deadline words, a loop's `could_appear_in` page that changed, a procedure's `when` tags.
- **Now card:** code builds it on every settle (focus, identity with sure/likely/unsure, links to offers, loops, people and procedures, and signals). Quick adds `doing` when it reads the segment.
- **Learning "not annoying"** (makes ADR 0018 measurable):
  - `offer_kind` rows: mode `tap_ok | source_only | silent | off`, decayed accept/reject/ignore counts, owner rule.
  - `offer_event` rows: one per shown offer and its outcome.
  - Score = `(acc + 1) / (acc + rej + ¼·ign + 2)`.
  - At the source: show if the score is ≥ 0.2.
  - A tap elsewhere needs `tap_ok`, a score ≥ 0.75 over at least 4 outcomes, sure identity, and Quick "sure".
  - Two ignores in a row make that kind source-only. "Did it myself" counts as a timing signal, not a rejection.
  - The thresholds are a "how bold" setting. Quick sees each kind's last 5 outcomes.
- **Rollout:** each new kind of screen-started offer runs a shadow week (logged, not shown) before it goes live, and starts source-only until it earns taps.
- **Never** during calls, presenting, fullscreen or Windows quiet, and never on Never-watch or Don't-send apps. Only a "sure" identity may name an item.

## Consequences
- ux §10's "Screen to cloud" becomes: screen text goes to Quick per segment, and screenshots go up when they help. Don't send still works per app.
- Spec §5.3 and §6 are rewritten. Spec §6.3's "ignored: no penalty" is replaced.
- Screen metadata (app, title, URL) is kept like History. Screen text is kept 14 days.
- Every Quick call is in a trace with "Sent to cloud". A replay bench on the owner's real 14 days measures precision, misses and time-to-offer.
- Anticipation can guess wrong. A wrong guess costs compute, never the owner's attention or an outward effect.

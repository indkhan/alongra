# 0018 — Offer timing: at the source, plus confident taps

- Status: Accepted (amended by [0025](0025-screen-to-offer.md))
- Date: 2026-12-06
- Supersedes: the "I handed it off → as soon as it's done" row of [0007](0007-return-to-source-delivery.md)

## Context
alongra should feel like a co-worker sitting next to me: it suggests "I can do this for you" on its own, works quietly, and shows me the result when I turn back to it. Interrupting for every idea would turn the pill into another inbox; never interrupting would make it passive. Options compared in docs/ux.md §6; a second opinion (GPT-6.2 Sol) argued for few interruptions and a hard limit on reminders.

## Decision
| Situation | What alongra does |
|---|---|
| I'm looking at the source (opened the chat / email / event) | Offer right away, whenever it has a useful one (low bar) |
| I'm elsewhere, doing something unrelated | Tap me only when it is **sure I'd do this** (confidence, not importance). Otherwise wait for the source |
| I'm in a call, presenting, or fullscreen | Never tap; hold until I'm out |
| It's working | Silent — at most a running dot on the pill |
| It's done (handed off or its own initiative) | Result waits: shown when I click the pill, open the result, or return to the source. No "done" pop-up |
| I ignored an offer | It comes back **once**, next time I'm at the source; then it retires. Dismiss ends it; doing it myself or the moment passing also retires it |

- Offers lead with what's ready (draft-by-cost, [0003](0003-draft-by-cost.md)), one line from the pill, ~12 s visible, paused on hover, never steals keyboard focus. Sending still goes through the gate ([0004](0004-commit-gate.md)).
- "Sure" is learned per kind of offer from my reactions (accept → bolder; ignored twice → source-only) and can be set by telling it ("always tell me right away about X", "never interrupt me for Y"), stored with the agent's trust ([0005](0005-trust-per-agent.md)).
- No missed-offers list, no ribbon, no catch-up deck.

## Consequences
- The attention pipeline keeps a per-kind confidence score and an interruption threshold, updated from accept / ignore / dismiss.
- Every offer carries `source_ref`, `reminders_left` (1) and an expiry.
- The sensor layer must detect calls, presenting and fullscreen to suppress taps.

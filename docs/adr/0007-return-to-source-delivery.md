# 0007 — Return-to-source delivery

- Status: Accepted — the "I handed it off" row is superseded by [0018](0018-offer-timing-coworker.md)
- Date: 2026-12-06

## Context
Results from work alongra did on its own are most useful when I'm thinking about that thing again — not whenever they happen to be ready.

## Decision
| Situation | When it shows |
|---|---|
| I handed it off | As soon as it's done |
| alongra's initiative, tied to a source (email, chat, doc, page) | When I **return to that source** |
| Time-sensitive (meeting soon, deadline today) | At my next pause (task boundary); never mid-flow, in calls, or fullscreen |
| Anything else waiting on me | Counter on the pill |

Returning to the exact source is a strong signal; a bare app switch is a weak one. Timing preferences are learned from my responses.

## Consequences
- Every task/offer must carry a resolvable `source_ref` (email thread id, chat, URL, file path).
- The sensor layer must recognise "I'm looking at source X" (window title / URL / UIA text matching).

# 0024 — AI calls by category; the Quick model reads every incoming item

- Status: Accepted (amended by [0025](0025-screen-to-offer.md), [0028](0028-meetings.md))
- Date: 2026-12-10
- Amends: [0020](0020-brains-and-routing.md)

## Context
ADR 0020 made the watcher deterministic first, with a cheap model only for ambiguous moments. Memory ([0023](0023-memory-record-notebook-loops.md)) needs every email, message and Notion change looked at by an AI, because code filters silently drop the surprising items. Examples are a recording sent by a different person, or a job buried in a newsletter. The owner gets few emails, and a Quick-class model costs cents a day. The owner also wants to choose the model for each kind of call, and doesn't want any hard-coded in the plan.

## Decision
- **Every AI call belongs to a category.** The owner sets the model for each one on the Models page:
  - **Quick:** triage, active recall, the check in `ask`, and screen moments code can't decide. Default: Haiku 5.5.
  - **Orchestrator:** talking with the owner. Default: Opus 5.5.
  - **Deep:** consider, heartbeat follow-ups, dream and procedure learning. Default: Opus 5.5.
  - **Implementers:** the existing pool.
  - **Search:** embeddings and reranker.
  - **Listening:** transcription.
  - Crew overrides stay.
- **The Quick model reads every email, message and Notion change.** Notion changes are read after a page has stopped changing for about 2 minutes, and only the diff is sent. A weekly Deep run re-checks a sample of the items Quick passed over.
- **Screen moments stay code-first,** as in ADR 0020.
- **Background categories use API keys, never a subscription harness** (unchanged from 0020).

## Consequences
- The Models group in Settings gains Quick, Deep, Search and Listening next to Orchestrator, Implementers and Crew overrides.
- Every trace and receipt names its category and model, so the owner can compare and switch.
- Cost is shown, not capped (owner decision). The estimate is roughly $1.5–3 a day with Opus 5.5 as Deep.

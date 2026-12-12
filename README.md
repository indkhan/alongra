# alongra
Intelligence alongside you.

An always-on AI layer on my laptop. It sees what I'm doing, knows me, offers to take work off my hands, does it, and hands back the finished result. No opening a chat, no re-explaining context.

> **The goal is not a better chatbot. It is to make the chatbot unnecessary.**
> An AI coworker I never have to brief.

## Principles
- **Context before prompts** — it already knows what I'm doing and who I am.
- **One orchestrator, one voice** — no chat list; it runs every other agent.
- **Breathing room** — code gives the AI capabilities, not scripts. The ceiling is the model.
- **Handoff is a verb** — the thing I'm looking at is the assignment.
- **Never in my way** — agents work in their own environments.
- **Integrate, don't rebuild** — coding goes to T3 Code / Claude Code / Codex.
- **Local execution, cloud models** — no cloud compute bill.

## Docs
- [Product memo](docs/product-memo.md) — start here for the experience we're building toward
- [Spec](docs/spec.md) — how it works, components, interfaces, build plan
- [Decisions (ADRs)](docs/adr/README.md) — why it's built this way
- [UX](docs/ux.md) — how it looks and feels (in progress)

## Status
The [v1 review](docs/v1-review.md) is incorporated into the design through [ADR 0031](docs/adr/0031-handoffs-and-memory.md). The integrated app remains to be built. The setup wizard and Brief Bar are approved.

**M1 is underway.** The [worker](worker/record.ts) accepts synthetic focus and handoff events, keeps a searchable SQLite history and returns the source captured at handoff. Live sensing and the desktop UI are still pending. Follow the [build plan](docs/spec.md#18-build-plan) and [memory plan](docs/design/08-memory/memory-v1-draft.md).

## Run the worker demo

Use Node.js 22.18+ with SQLite FTS5 and npm. Run `npm ci`, then `npm test` and `npm run demo`. The demo uses an in-memory database and [synthetic events](worker/fixtures/focus.jsonl). It does not read the desktop or contact a model. The initial exclusion and redaction rules have only been tested on fixtures.

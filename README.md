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
- [Spec](docs/spec.md) — how it works, components, interfaces, build plan
- [Decisions (ADRs)](docs/adr/README.md) — why it's built this way
- [UX](docs/ux.md) — how it looks and feels (in progress)

## Status
Design phase. The [setup wizard](docs/ux.md#11-onboarding) and the [Brief Bar](docs/ux.md#1-pill--handoff) are approved.

1. Build the whole application ([spec §18](docs/spec.md#18-build-plan)). Memory is built inside it, following the [build draft](docs/design/08-memory/memory-v1-draft.md) (ADR [0023](docs/adr/0023-memory-record-notebook-loops.md), [0024](docs/adr/0024-ai-call-categories.md)). Its four steps are an order for testing, not a separate project.

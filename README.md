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
Design phase. The [setup wizard](docs/ux.md#11-onboarding) is approved.

1. Finish the [Brief Bar](docs/ux.md#1-pill--handoff). Start with the [Option E mockup](docs/design/01-pill-handoff/project/Neon.dc.html) and settle how the handoff bar fits with the [Alt+Space box](docs/ux.md#9-search--history).
2. Return to [Memory](docs/ux.md#8-memory) and make the 11 open picks in the [decision brief](docs/design/08-memory/memory-decisions.html#decisions).

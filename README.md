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
Design phase, complete for v1. The [setup wizard](docs/ux.md#11-onboarding) and the [Brief Bar](docs/ux.md#1-pill--handoff) are approved. On 2026-12-10, a full review found the last unplanned parts. Each got research and an owner decision ([v1 gaps](docs/design/12-v1-gaps/DECISIONS.md)):
- the screen → offer engine ([ADR 0025](docs/adr/0025-screen-to-offer.md));
- the agents' computers and grants ([0026](docs/adr/0026-agent-computers-and-grants.md));
- WhatsApp via wacli ([0027](docs/adr/0027-whatsapp-wacli-read-only.md));
- meetings ([0028](docs/adr/0028-meetings.md));
- any MCP plus GitHub ([0029](docs/adr/0029-any-mcp-and-github.md)).

**Next:** build the whole application in one plan ([spec §18](docs/spec.md#18-build-plan)): six short spikes, then M1–M6, with memory's four steps ([build draft](docs/design/08-memory/memory-v1-draft.md), ADR [0023](docs/adr/0023-memory-record-notebook-loops.md), [0024](docs/adr/0024-ai-call-categories.md)) built inside them.

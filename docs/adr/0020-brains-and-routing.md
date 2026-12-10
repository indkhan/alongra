# 0020 — Brains, routing and a mostly deterministic watcher

- Status: Accepted (amends 0012; amended by [0024](0024-ai-call-categories.md), [0025](0025-screen-to-offer.md), [0028](0028-meetings.md))
- Date: 2026-12-06

## Context
alongra is a personal app. You download it and use it yourself, and nobody else logs in through it. Many people already pay for a subscription (Claude, ChatGPT, Google AI). The always-on watcher would burn through those limits if a model ran it.

## Decision
- **Ways to connect a brain:**
  - **Subscriptions:** for each provider, alongra uses **the best official way for our use case**, under your own login.
    - An SDK, app-server or agent protocol made for embedding comes before a coding CLI. A CLI harness is used only when it is the only option.
    - We don't copy what coding tools do. For example, T3 Code drives Claude Code because it is a coding tool.
    - Checked on 2026-12-07:
      - **Claude plan → Claude Agent SDK.** It has in-process custom tools over MCP, hooks (where the gate plugs in), sessions you can resume or fork, and subagents. That gives more control than running `claude -p`.
      - **ChatGPT plan → `codex app-server`.** It has streamed events, history and approval round-trips, and Sign in with ChatGPT is supported for local apps. The TypeScript Codex SDK wraps `codex exec` and never sees approval events, so it doesn't fit.
      - **Google AI plan → the official `agy` binary** in headless/agent mode. The Antigravity SDK needs a Gemini API key, so for a subscription the binary is the only official route. Every ACP wrapper is third-party. Google's terms were updated on 1 Dec 2026 to allow harnesses that call agy unmodified.
      - **Gemini API key →** the Antigravity SDK or the Gemini API directly.
    - Re-check these when providers ship something better.
  - **APIs:** OpenRouter, provider keys (Anthropic, OpenAI, Gemini), and OpenCode as a harness on API keys.
  - alongra never extracts or reuses login tokens outside the official route.
- **Roles:**
  - **Orchestrator:** one strong model that you choose.
  - **Implementers:** a pool of models you allow. For each task, the orchestrator judges how hard it is and picks a model from the pool. Small tasks go to cheap models.
  - **Crew:** each Crew member can have its own model set in its definition. If it has none, the orchestrator picks from the pool.
  - **Watcher:** deterministic first. A model runs only when the rules can't decide.
- **The watcher is as deterministic and low-AI as possible:**
  - Rules, UI Automation events, segment diffs, connector events, known patterns (an email reply from a known contact, a new WhatsApp media message, a calendar clash) and keyword or entity matches decide most moments.
  - A cheap API model is called only for an ambiguous segment that could hold an opportunity, never on a timer.
  - It never runs on a subscription harness, so it doesn't use up your plan's limits.
- **Transcription goes to a cloud model.** There is no local whisper (ADR 0019: no local models).

## Consequences
- The settings page gets a Models group: orchestrator, implementer pool, watcher, and per-Crew overrides.
- Every receipt says which model did the work.
- Provider terms can change. Each harness adapter is isolated, so one route can be dropped without touching the others.

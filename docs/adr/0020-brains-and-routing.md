# 0020 — Brains, routing and a mostly deterministic watcher

- Status: Accepted (amends 0012)
- Date: 2026-12-06

## Context
alongra is a personal app. You download it and use it yourself, and nobody else logs in through it. Many people already pay for a subscription (Claude, ChatGPT, Google AI). The always-on watcher would burn through those limits if a model ran it.

## Decision
- **Ways to connect a brain:**
  - **Subscription harnesses:** alongra runs each provider's official, unmodified binary under your own login, the same way T3 Code does.
    - Claude Code (`claude` CLI / Agent SDK).
    - Codex (`codex app-server` with Sign in with ChatGPT).
    - Antigravity (the official `agy` binary; Google's terms were updated on 1 Dec 2026 to allow harnesses that call agy unmodified).
  - **APIs:** OpenRouter, provider keys (Anthropic, OpenAI, Gemini), and OpenCode as a harness on API keys.
  - alongra never extracts or reuses login tokens itself.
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

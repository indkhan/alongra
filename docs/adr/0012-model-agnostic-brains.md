# 0012 — Provider-agnostic models

- Status: Accepted (amended by 0020)
- Date: 2026-12-06

## Decision
- **API brains**: Anthropic, OpenAI, Gemini, OpenRouter, local — behind one adapter. Used by the orchestrator, agents and the cheap Now-card model.
- **Session brains**: Claude Code, Codex, Gemini CLI, Antigravity, T3 Code — driven headless as external agents, reusing existing subscriptions.
- A **role → model** routing table I can edit (orchestrator, now-card, agent default, per-agent override).
- Local transcription (whisper.cpp) where it's free and good enough.

## Consequences
- No lock-in; best model per role can change any time.
- Check each provider's terms for automated use of subscription CLIs.

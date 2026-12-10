# 0013 — Memory

- Status: Superseded by [0023](0023-memory-record-notebook-loops.md) (2026-12-10)
- Date: 2026-12-06

## Context
Memory alone is lossy (summaries drop exact links, numbers, approved wording); logs alone are unreadable.

## Decision
- **Self-model** — markdown files I can read and edit: me, people, projects, preferences, never-rules. Facts carry their source; my corrections update the fact.
- **Logs + timeline** — SQLite with full-text search and embeddings. Raw sensor events expire; work logs are kept.
- **Distillation** — when a task finishes, decisions, learned preferences and facts are written into the self-model.
- "Memory for knowing, logs for evidence."
- No memory framework (Mem0/Zep/Letta) in v1.

## Consequences
- Memory is inspectable and fixable by hand.
- Retrieval quality is tuned against real use before adopting heavier tooling.

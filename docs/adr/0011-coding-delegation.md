# 0011 — Coding is delegated

- Status: Accepted
- Date: 2026-12-06

## Context
I already use T3 Code (plus Claude Code / Codex). Rebuilding a coding agent is waste. alongra is mostly for non-coding work.

## Decision
- Coding work is handed to **T3 Code** (default), or Claude Code / Codex headless, as **external agents**.
- alongra prepares the handoff: gathers inputs (e.g. fetches a WhatsApp audio into the repo), picks the repo, writes a full-context prompt, starts the thread.
- The coding session does the codebase work; alongra watches it and reports only the outcome (what was done, where things are, link to the thread).
- `git push` is a commit (0004): the coding session reports first, I approve, then it pushes — unless trust for that agent says otherwise.
- T3 Code is used **only** as the coding executor; alongra does not depend on T3's webhooks, scheduling or other features. Threads it starts show up in T3 Code as normal.

## Consequences
- Needs an adapter per tool (T3 CLI; `claude -p` stream-json; `codex exec`).
- Repo ↔ T3 project mapping must be maintained.

# 0009 — Stack

- Status: Accepted
- Date: 2026-12-06

## Context
Wanted Rust for speed, but LLM calls take seconds, so runtime speed barely matters for agent logic; the LLM/MCP ecosystem is strongest in TypeScript. Splitting logic across Rust and TS adds IPC hops and duplicated schemas for a solo developer.

## Decision
- **alongra-worker** — TypeScript (Node), durable background process: orchestrator, agents, memory, gates, connectors, MCP. Starts at login.
- **alongra-ui** — Electron: pill, command bar, task board, live views. Restartable without losing work.
- **alongra-sensor** — small Rust binary: Win32 hooks, UI Automation, idle, global hotkey, screenshots, OCR. Streams JSONL; no business logic.
- **SQLite** for all state. Markdown files for memory and agent definitions.

## Consequences
- All domain logic in one language.
- Worker ↔ UI over local IPC (WebSocket on localhost); worker ↔ sensor over stdio.

# 0002 — Breathing room

- Status: Accepted
- Date: 2026-12-06

## Context
Agent products often cap what the model can do with hard-coded workflows, step limits and budgets. Models keep improving; code-imposed ceilings age badly.

## Decision
The code provides **capabilities, not scripts**:
- No fixed workflows, step limits, token or money budgets.
- Agents choose their own plan, environment, tools and sub-agents; they can write their own scripts and skills, edit memory, and propose or create agents.
- The only hard stops are the **Commit gate** (0004), as configured by **per-agent trust** (0005), and my **never-rules**.
- A watchdog restarts *hung processes* — crash recovery, not a limit on reasoning.

## Consequences
- Quality depends on the model; weak models will flail rather than be railroaded.
- Tool surface must be general (shell, browser, files, MCP) rather than task-specific.
- Observability matters: every agent action is logged so I can see what it did.

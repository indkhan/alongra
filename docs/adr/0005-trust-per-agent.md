# 0005 — Trust lives in each agent's definition

- Status: Accepted
- Date: 2026-12-06

## Context
I want some agents to act freely ("the outreach agent can send emails on its own") while others always ask. A global settings page doesn't express that.

## Decision
- Trust is part of the **agent definition**, next to what the agent does and which tools it has (see spec: agent definition).
- Per action, one of: `ask` (needs approval) · `do-and-tell` (act, then report) · `do-silently` (act, receipt only).
- Changed by:
  - editing the agent's definition, or
  - telling the orchestrator ("don't ask me for this next time") — it updates the agent's definition itself and confirms in one line.
- The orchestrator decides the trust of agents it creates, starting conservative, and tells me.
- It may **propose** raising trust after repeated unchanged approvals ("approved 5× unchanged — stop asking?").

## Consequences
- No central trust settings page; trust is visible where the agent is defined.
- Every trust change is logged with who changed it and why.

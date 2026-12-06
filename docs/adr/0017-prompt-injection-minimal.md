# 0017 — Prompt injection: minimal mitigation

- Status: Accepted
- Date: 2026-12-06

## Context
An agent with private data, untrusted content (emails, web, messages) and the ability to send things out is exposed to prompt injection. For a single user, this is a lower priority than capability.

## Decision
v1 mitigations only:
- Content from outside is tagged **untrusted** in agent context.
- Untrusted-derived actions can't skip the Commit gate silently: the approval shows exactly what goes out.
- Secrets (passwords, tokens) are redacted before storage or model calls.

## Consequences
- Agents with lifted trust (0005) accept the residual risk for their actions.
- Revisit if alongra is ever used by others or gets broader autonomy.

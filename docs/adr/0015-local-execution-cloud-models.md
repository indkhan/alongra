# 0015 — Local execution, cloud models

- Status: Accepted
- Date: 2026-12-06

## Decision
- All execution (agents, browser, terminal, storage) runs on the laptop. No paid cloud compute or sandboxes in v1.
- Model calls go to cloud providers. By default **all** data may be sent to cloud models.
- Per-app / per-URL exclusions (from capture or from cloud) exist as settings, off by default except obvious secrets (passwords, tokens) which are always redacted.

## Consequences
- Zero infra cost beyond model usage.
- Agents stop when the laptop sleeps; tasks resume on wake.

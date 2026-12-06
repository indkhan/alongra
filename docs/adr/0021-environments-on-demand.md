# 0021 — Environments on demand, with full laptop access

- Status: Accepted (amends 0010)
- Date: 2026-12-06

## Decision
- **Agents may use the laptop's own terminal** (PowerShell) and do anything you could do. Trust and the gate decide what needs your OK:
  - Read-only commands run freely.
  - Changes follow the agent's trust (ask / do-and-tell / do-silently).
  - Deleting, installing, changing system settings and pushing always go through the gate unless you have trusted that agent for that kind of action.
- **Agent workspaces are made on demand, not during setup.** A virtual desktop, a separate Chrome profile or a WSL distro is a tool the agent creates when a task needs it. Desktop 2 is no longer a fixed setup step.
- **WSL (`alongra-box`) is optional.** It is installed the first time a task needs Linux.
- New env kind: `host-terminal`. The existing kinds stay: `box-terminal` (WSL), `box-browser` (its own Chrome, on a virtual desktop it creates), and `host-app` (borrows your screen with a lock).

## Consequences
- Setup gets much shorter: no WSL install and no desktop setup at first run.
- More power means more depends on trust and the gate. Every host command is in the job's steps, and changes get receipts.

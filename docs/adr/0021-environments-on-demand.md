# 0021 — Environments on demand, with full laptop access

- Status: Accepted (amended by [0026](0026-agent-computers-and-grants.md))
- Date: 2026-12-06

## Decision
- **Agents may use the laptop's own terminal** (PowerShell) and do anything you could do. Trust and the gate decide what needs your OK:
  - Read-only commands run freely.
  - Changes follow the agent's trust (ask / do-and-tell / do-silently).
  - Deleting, installing, changing system settings and pushing go through the gate when an agent decides to do them on its own, unless you have trusted that agent for that kind of action.
  - **When you told it to do it** ("go and install X", "delete those"), your instruction is the approval, and it just does it. If the order turns out much bigger than you probably meant ("clean up Downloads" = 300 files), it shows one line first: "300 files, 4.2 GB · Go".
- **Setup gives access; agents decide when to use it.** During setup, alongra enables WSL and installs its virtual-desktop helper in the background.
- **Crew members can have their own workspace.** This happens when a Crew member asks for one and you approve, or when you set it up that way.
  - The workspace is persistent and fits the job: its own virtual desktop with its own Chrome profile, a desktop with no browser, terminal only, or nothing.
  - It stays with that Crew member across jobs and is removed when the Crew member is retired.
- **Agent workspaces are made on demand.** Agents create as many virtual desktops, Chrome profiles and WSL workspaces as a task needs. There is no single fixed "desktop 2".
- New env kind: `host-terminal`. The existing kinds stay: `box-terminal` (WSL), `box-browser` (its own Chrome, on a virtual desktop it creates), and `host-app` (borrows your screen with a lock).

## Consequences
- Setup stays short. WSL and the desktop helper install in the background while you continue.
- More power means more depends on trust and the gate. Every host command is in the job's steps, and changes get receipts.

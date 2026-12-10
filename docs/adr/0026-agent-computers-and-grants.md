# 0026 — Agent computers and grants: the lightest environment that works

- Status: Accepted (amended by [0030](0030-alongra-browser-and-passwords.md))
- Date: 2026-12-10
- Amends: [0010](0010-environments.md), [0021](0021-environments-on-demand.md)
- Details: [agent-computer.md](../design/12-v1-gaps/agent-computer.md), [windows-agent-session.md](../design/12-v1-gaps/windows-agent-session.md) · decisions: [DECISIONS.md](../design/12-v1-gaps/DECISIONS.md)

## Context
ADR 0010/0021 put agent Chrome windows on Windows virtual desktops. That needs an undocumented API that changes per build. Windows also throttles windows on other desktops, and new windows land on the owner's screen first. None of it had been tested.

Tested on this laptop on 2026-12-10:
- A headless Chrome profile is CDP-ready in 0.8 s and uses 0.4–0.8 GB. A live screencast tile with input works.
- Microsoft's MXC IsolationSession gives an agent its own Windows session in under 1 s, using 0.1–0.4 GB, with no admin, no Insider and no reboot. It never touched the owner's screen.
- Copilot's Agent Workspace needs Insider and isn't offered in the EEA.
- The owner wants the smallest, fastest option; the OS doesn't matter.

## Decision
- **Environment kinds (grants), lightest first:**

| Grant | What the agent gets | Watch / take over |
|---|---|---|
| `none` | connectors via the alongra MCP server | — |
| `browser:<profile>` | its own headless Chrome profile over CDP; `login(site)` types saved passwords by code, bound to the site's origin | live screencast tile; click into it, or **Open in window ↗** |
| `terminal` | PowerShell in an agent Windows session, or on the host (`host-terminal`, ADR 0021) | PTY tile (xterm.js) |
| `computer` | **its own Windows session (MXC)**, with an alongra helper inside for screenshots, input and launching apps; agents drive apps by screenshots plus keys and clicks | helper-fed tile with input |
| `host-screen` | the owner's screen, mouse and keyboard, with the `user-desktop` lock; only for apps that don't run in an agent session | "Borrowing your screen" + Stop |

- **Windows only in v1 (owner, 2026-12-10).** There is no WSL and no Linux computer. Tools agents need (Python, Node, ffmpeg, git) are installed natively with winget when needed. A Linux environment is added later only if a real task needs it.
- **Several computers and browsers can run at once.** Each agent can have its own.
- **The orchestrator grants freely.** When the owner says "get this done", it uses whatever it needs without asking. Only `host-screen` needs the owner in the moment (the lock).
- **A sub-agent gets at most its parent's grants,** checked in code when the lease is made. Crew members keep standing grants in their definition (`grants:` replaces `environments:` and `workspace:`).
- **Agents never use the owner's own Chrome profiles.** Chrome 136+ blocks automating them anyway.
- **No memory budget.** The orchestrator sees free RAM and decides how many environments to run. Idle profiles close after a while; their logins stay on disk.
- **Code guards** what MXC doesn't isolate:
  - working folders are granted explicitly (world-writable folders like `C:\codebases` are reachable);
  - alongra's local API needs a token, because localhost is shared.
- **The gate is unchanged** (ADR 0004/0005). The host terminal runs as the owner, and every command is logged.

## Consequences
- The virtual-desktop helper and WSL are dropped from setup (no restart needed), along with "desktop 2" and "Go to desktop 2 ↗". The agent wall is tiles in alongra's UI.
- Hand me the wheel (ux §5) happens in the tile, or in a popped-out window for passkeys and OS dialogs.
- The sensor skips agent windows by process, not only cloaked ones.
- Risks:
  - MXC is a preview SDK (Node ≥ 24, pinned version, re-probe after Windows updates) and not a security boundary;
  - sites may flag headless Chrome (override the UA);
  - Store apps and headed Chrome don't draw in the agent session.
- Spikes before M3: the headless profile end to end (logins, sleep and wake); tile take-over in Electron; real target apps in an MXC session.

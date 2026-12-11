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
| `browser:<profile>` | its own headless Chrome profile over CDP; `login(site)` types saved passwords by code, bound to the site's origin | live screencast tile (at most ~10 fps, only while visible; opened large or a one-shot snapshot for QR codes); click into it, or **Open in window ↗** (a profile relaunch, ~1 s) |
| `terminal` | PowerShell in an agent Windows session (the safe, tested default; can ship in M3), or on the host (`host-terminal`, ADR 0021) | PTY tile (xterm.js) |
| `computer` | **its own Windows session (MXC)** for classic Win32/Qt apps, installers and Explorer, with an alongra helper inside for screenshots, input and launching apps; **not** browsers or Electron/DirectX apps (they draw blank). Later than `terminal` | helper-fed tile with input |
| `host-screen` | the owner's screen, mouse and keyboard, with the `user-desktop` lock; only for apps that don't run in an agent session | "Borrowing your screen" + Stop |

- **Windows only in v1 (owner, 2026-12-10).** There is no WSL and no Linux computer. The agent account has git and PowerShell 5.1 only; Python, Node and ffmpeg must be installed machine-wide (winget, may need admin) or copied into a granted folder. A Linux environment is added later only if a real task needs it.
- **Several computers and browsers can run at once.** Each agent can have its own.
- **The orchestrator grants freely.** When the owner says "get this done", it uses whatever it needs without asking. Only `host-screen` needs the owner in the moment (the lock).
- **A sub-agent gets at most its parent's grants,** checked in code when the lease is made. Crew members keep standing grants in their definition (`grants:` replaces `environments:` and `workspace:`).
- **Agents never use the owner's own Chrome profiles.** Chrome 136+ blocks automating them anyway.
- **No memory budget.** The orchestrator sees free RAM and decides how many environments to run. Idle profiles close after a while; their logins stay on disk.
- **Code guards** what MXC doesn't isolate:
  - working folders are granted explicitly (world-writable folders like `C:\codebases` are reachable);
  - alongra's local API needs a token, because localhost is shared (agent to owner loopback was refused in tests; keep the token anyway);
  - alongra reaps orphan agent sessions and accounts at start and after a crash, deletes the per-session workspace only after copying files out, and hides the exec-host console window.
- **The gate is unchanged** (ADR 0004/0005). The host terminal runs as the owner, and every command is logged.

## Consequences
- The virtual-desktop helper and WSL are dropped from setup (no restart needed), along with "desktop 2" and "Go to desktop 2 ↗". The agent wall is tiles in alongra's UI.
- Hand me the wheel (ux §5) happens in the tile, or in a popped-out window for passkeys and OS dialogs.
- The sensor skips agent windows by process, not only cloaked ones.
- Risks:
  - MXC is a preview SDK (Node ≥ 24, pinned version, re-probe after Windows updates) and not a security boundary;
  - sites may flag headless Chrome (override the UA);
  - Store apps don't launch in the agent session, and Chromium, Electron and DirectX apps (tested Chrome, Edge, VS Code, Notion, T3 Code, Wispr Flow, Zed) draw blank whatever flag is used. They need `host-screen` or a connector. Browsers never go through `computer`.
- Spikes 1-3 are done (2026-12-11, `spikes/`):
  - Take-over in Electron works: clicks, keys, wheel, pause within ~50 ms, hand back. Three profiles at once are about 1.7 GB and ~4% CPU when working. Tiles stream at most ~10 fps (a busy page otherwise casts ~95 fps and ~30% of the machine for 3 tiles), only while visible; hidden tiles stop casting.
  - Open in window is a close and relaunch of the profile (~1 s). Persistent cookies, localStorage and tab URLs survive; session cookies, sessionStorage, drafts and scroll are lost unless alongra carries them over via CDP.
  - MXC: session plus helper ready in 1.6 s, ~100 fps screenshots, 11 ms keypress to change. Pin `@microsoft/mxc-sdk` 1.2.0 and re-run the smoke test after each Windows update. Office is untested.
  - Still open: real sleep/resume and reboot with the browser.

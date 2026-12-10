# 0010 — Environments

- Status: Accepted (amended by 0021, [0026](0026-agent-computers-and-grants.md))
- Date: 2026-12-06

## Context
Agents need their own space so they never fight me for the screen. Windows 11 Home has no Hyper-V, Windows Sandbox or RDP host. WSL2 + virtual display + VNC is heavy and laggy for browser work.

## Decision
The orchestrator picks an environment per task, as a tool:
| Env | Use | How |
|---|---|---|
| `none` | Reasoning, API/connector calls | — |
| `box-terminal` | Scripts, downloads, transcription, file work | Headless WSL2 Ubuntu distro `alongra-box`, tmux per task |
| `box-browser` | Web tasks, WhatsApp Web | Native Chrome with its own profile, driven via CDP, on **Windows virtual desktop 2** |
| `host-app` | Native Windows apps | Takes the `user-desktop` lock: only when I'm idle or I agree |

- I watch the browser by switching to desktop 2 (Win+Ctrl+→) and can take over directly; agent input pauses when I do.
- Simple locks prevent two agents using the same resource.

## Consequences
- CDP doesn't use my mouse/keyboard, so the browser agent never interrupts me.
- Moving windows between virtual desktops needs care (public API limits) — see spec risks.
- Cloud sandboxes and always-on hosts are future options, not v1.

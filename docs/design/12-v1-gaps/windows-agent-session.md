# Windows agent session on this laptop (spike S5, 2026-12-10)

Answers [agent-computer.md](agent-computer.md) option D and spike S5: can agents run Windows apps in their own Windows session, without the owner's screen, mouse or keyboard?

**Short answer: yes, partly.** Microsoft's MXC SDK starts a second Windows session under a fresh agent account on this Windows 11 Home laptop. No admin, no UAC, no setting change, no reboot. Notepad and File Explorer ran in it. Code typed text and saved a file. The owner's screen, focus and mouse were never touched. But Windows gives no built-in way to watch or take over that session, UI Automation is weak there, and GPU apps like Chrome draw blank windows.

## 1. What it is

Two related Microsoft things. Only the second one is usable here today.

| | Agent Workspace (Copilot Actions) | MXC IsolationSession |
|---|---|---|
| What | Windows' own agent workspace: a separate session and agent account per agent, with folder grants and agent connectors (MCP) | Open-source SDK that starts a separate Windows session under an agent account and runs commands in it |
| Status Dec 2026 | Private preview for Windows Insiders, behind Settings > System > AI components > Experimental agentic features | MXC is GA since Oct 2026. IsolationSession is a V1 backend. Its Windows API is `Windows.AI.IsolationSession.Preview` |
| Who can use it | Copilot and registered agents. Third-party apps reach it through agent connectors (MCP servers in the On-Device Registry) | Any app, through the .NET, TypeScript or Rust SDK, or the `wxc-exec.exe` CLI |
| On this laptop | Not available. The laptop is not an Insider (no `WindowsSelfHost` ring). `odr.exe` is missing. Copilot Actions is not offered in the EEA (home location: Germany). | **Works** (tested below) |

Both use the same OS parts, and these are installed here: `IsoSession*.dll`, the `IsolationSession` and `IsoSessionCore` services, `Windows.AI.Agents.dll`, `McpManagementService`, the `Agent Users` group.

Sources:
- [Experimental agentic features (Microsoft Support)](https://support.microsoft.com/en-us/windows/ai/ai-features/experimental-agentic-features)
- [Securing AI agents on Windows (Learn)](https://learn.microsoft.com/en-us/windows/security/book/operating-system-agentic-security)
- [MXC overview (Learn)](https://learn.microsoft.com/en-us/windows/apps/develop/mxc/)
- [MXC platform support (Learn)](https://learn.microsoft.com/en-us/windows/apps/develop/mxc/platform-support)
- [IsolationSession availability (GitHub)](https://github.com/microsoft/mxc/blob/main/docs/backends/isolation-session/availability.md)
- [IsolationSession one-shot design](https://github.com/microsoft/mxc/blob/main/docs/development/architecture/backends/isolation-session/oneshot.md) and [state-aware design](https://github.com/microsoft/mxc/blob/main/docs/development/architecture/backends/isolation-session/state-aware-rust.md)
- [TypeScript SDK README](https://github.com/microsoft/mxc/blob/main/sdk/node/README.md)
- [MXC GA blog, Oct 2026](https://blogs.windows.com/windowsdeveloper/2026/10/07/microsoft-execution-containers-policy-driven-containment-for-ai-agents/)
- [Ignite 2026: Windows](https://blogs.windows.com/windowsexperience/2026/11/17/microsoft-ignite-2026-building-windows-for-the-next-era-of-work/)

## 2. What I installed or enabled

Nothing was installed or enabled on the machine.

- **No setting changed.** The Experimental agentic features toggle was not turned on. MXC IsolationSession did not need it, and the Copilot Agent Workspace needs an Insider build.
- **No admin and no UAC prompt** at any point. Everything ran as `mgsuk`, not elevated.
- **No Insider channel, no reboot, no optional feature, no winget, no DISM.**
- **Downloaded:** `@microsoft/mxc-sdk@1.2.0` from npm (publisher: Microsoft). It went into a scratch folder only, and `wxc-exec.exe` has a valid Microsoft Corporation signature. The scratch folder was deleted afterwards.
- **What Windows did by itself:** the `IsoSessionCore` service (manual start) was left running.
- **What MXC did by itself:** it created `%LOCALAPPDATA%\mxc\correlation`, and I deleted it.
- **Agent accounts:** MXC created five throwaway agent accounts (for example `N7-F6`, `K6-X2`) with profiles in `C:\Users`. All were removed by deprovision. `Agent Users` is empty again, and no agent profile folders remain.
- **Test files:** one probe file was written to `C:\codebases\alongra` from inside the agent session and deleted at once. `git status` is clean of it.

Nothing needs undoing.

## 3. Test results

All numbers were measured on this laptop with the owner's normal apps open. "Available" memory is noisy because the owner was working at the same time.

### 3.1 Availability
| Check | Result |
|---|---|
| `wxc-exec --probe` (legacy and `--experimental --use-new-isosession`) | `isolationSessionAvailable: true` |
| UI policy capabilities reported | All `canBlock*` true: clipboard, input injection, desktop switching, and the rest |
| Needs admin? | No |
| Needs the Settings toggle? | No |

### 3.2 Lifecycle timing
| Step | Time |
|---|---|
| Provision (create agent account and profile) | 315–426 ms |
| Start (new Windows session, IDs 4, 5, 6) | 366–428 ms |
| Exec of a short command | ~0.5–1.5 s per call |
| Exec that leaves a GUI app running | +5 s, because MXC waits for output to drain |
| Notepad window appears after launch | ~0.7–0.8 s |
| Stop | 3.4–3.8 s |
| Deprovision (account and profile deleted) | 0.2–0.4 s |
| One-shot (provision, start, run, stop, deprovision) | 8.5 s |
| **Cold start to a usable session** | **under 1 s** |

### 3.3 Driving Notepad and Explorer from outside
- **Session:** `WinSta0\Default`, a 1024×768 virtual screen, classic look (no DWM), no taskbar or shell until Explorer is started.
- **Notepad:** classic `C:\Windows\System32\notepad.exe` started.
- **Typing and saving a file:** all done from the owner's PowerShell through `wxc-exec --operation exec`.
  - `WM_SETTEXT` put text in the edit box.
  - `SetForegroundWindow` plus `SendKeys` (SendInput) typed a second line.
  - `WM_COMMAND 4` opened Save As.
  - `SendKeys` typed the path, and `BM_CLICK` pressed Save.
  - Result: `C:\Users\<agent>\Shared\agent-note.txt` held both lines, and the owner read it from the host.
- **UI Automation:** works, but it is weak in the agent session.
  - Notepad's edit box shows up as a plain `Pane`.
  - The Save dialog's file-name box rejects `ValuePattern` ("Unsupported Pattern").
  - So agents must drive apps with screenshots plus synthetic input, or with Win32 messages, not UIA patterns.
- **Synthetic input:** `SendInput` (through SendKeys) and `SetCursorPos` both work inside the session. MXC's docs say input injection is blocked, but that was not true in this test.
- **File Explorer:** `explorer.exe C:\Users\<agent>\Shared` opened a working window, ~16 MB private.
- **Chrome (headed):**
  - It started (10 processes, ~200 MB private) and loaded example.com.
  - Its window is **blank white** in screenshots, even with `--disable-gpu`, because the session has no compositor.
  - Its CDP port on loopback **was reachable from the owner's session**.
- **Not tested:**
  - Word: not installed.
  - Store apps (new Notepad, Paint, Calculator, Terminal): **not available**. The agent account has 0 AppX packages.

### 3.4 Did it touch the owner?
| Check, before and after every run | Result |
|---|---|
| Owner's foreground window | Unchanged (same window handle) |
| Owner's mouse position | Unchanged |
| New windows in the owner's session (session 2) | None |
| Anything visible on the owner's screen | Nothing |

### 3.5 Watching and taking over
- **Windows gives the owner no view** of the session. There is no thumbnail, no switch-user entry and no RDP (Home).
- **Watching from inside works.** A helper running in the session can take screenshots:
  - `CopyFromScreen` of the full 1024×768 screen: 30 frames in 23 ms;
  - `PrintWindow` of one window also works.
  - So alongra can stream frames to a tile through the shared folder or loopback.
- **Taking over is possible only as relayed input.** The owner clicks the tile, and an in-session helper replays it with SendInput. There is no way to move the session onto the owner's screen.

### 3.6 Resources
| State | Processes | Private memory | Notes |
|---|---|---|---|
| Empty session | 8 | ~105 MB | ~40 MB is Windows (csrss, winlogon, fontdrvhost, Defender helper, NVIDIA container). **~60–90 MB is Logitech Options+**, which autostarts for every user. |
| Notepad + Explorer + Chrome | 24 | ~373 MB | Chrome 203 MB |
| Available RAM drop, empty session | | 104–246 MB | Noisy |
| Available RAM freed by stop + deprovision | | ~460 MB | The bigger session |
| Idle CPU, bigger session | | | ~6 % of one core (~0.5 % of the machine) |

### 3.7 What the agent account can reach
| Resource | Access |
|---|---|
| Owner profile (`C:\Users\mgsuk`, Documents, Desktop, Downloads, AppData, Chrome data) | **Denied** |
| Owner registry hive | Denied |
| `C:\codebases\alongra` | **Read and write.** `C:\codebases` gives Authenticated Users Modify, which is the default for folders made at the root of `C:\`. |
| `C:\` root | Read only |
| `C:\Users\Public` | Write |
| Its own profile `C:\Users\<agent>` | Full. Deleted on deprovision. |
| Shared folder `C:\Users\<agent>\Shared` (`ephemeralWorkspacePath`) | Owner and agent can both modify it. This is how files move in and out. Deleted on deprovision. |
| Network | Open. MXC requires "allow all" for IsolationSession. |
| Loopback | **Shared with the owner.** The agent can reach the owner's localhost services, and the reverse. |
| Owner's process list | Visible (names only) |
| WSL distros | None (WSL is per user) |
| Privileges | Standard user, medium integrity, groups `Users` + `Agent Users` + `INTERACTIVE` |

## 4. Verdict on this laptop

| Need | Verdict |
|---|---|
| Separate Windows session for an agent, started by code | **Works.** Under 1 s, no admin. |
| Classic Win32 apps (Notepad, Explorer, most installed desktop apps) | **Works** |
| Code driving them without the owner noticing | **Works**, through screenshots + SendInput or Win32 messages |
| UIA-based driving | **Partly.** The tree is shallow, and value patterns are missing. |
| Store / packaged apps | **Doesn't work** (none registered for the agent account) |
| GPU-drawn apps (Chrome headed, likely Electron apps such as WhatsApp Desktop and Notion) | **Doesn't work visually** (blank). Chrome still works through CDP. |
| Owner can watch live | **Partly.** Only through alongra's own capture helper and a tile. |
| Owner can take over | **Partly.** Only relayed input through the tile. |
| File isolation from the owner's profile | **Works** |
| Isolation of other folders | **Weak.** Anything Authenticated Users can write is writable, including the repo. |
| Copilot "Agent Workspace" and agent connectors | **Doesn't work.** Insider-only preview, EEA. |

## 5. How alongra would use it

- **Use:** a `windows-session` grant for Windows desktop apps that draw with GDI or plain Win32: installers, legacy tools, Office if installed, file dialogs, Explorer. It replaces borrowing the owner's screen for those apps.
- **Do not use it for browsers.** Option B (headless Chrome + CDP tile) stays. Headed Chrome is blank here anyway.
- **API surface:**
  - TypeScript `@microsoft/mxc-sdk` (`provisionContainer`, `startContainer`, `runInContainer`, `spawnInContainer`, `spawnInContainerWithPty`, `stopContainer`, `deprovisionContainer`). It needs Node ≥ 24, while this laptop's Node is 22.
  - Or spawn the signed `wxc-exec.exe` that ships in the package: `--operation provision|start|exec|stop|deprovision --container-id …`. JSON on stdout. This is what was tested.
  - The Rust crate `mxc-sdk` (feature `isolation_session`) fits the sensor.
  - Rule: calls must come from the owner's interactive session (not a scheduled task, not Session 0).
- **Shape:**
  1. Provision one agent account per task, or keep one warm.
  2. Exec a small **in-session helper** (PowerShell or a small Rust exe) that:
     - launches apps;
     - takes screenshots (`CopyFromScreen` or `PrintWindow`) and streams them over loopback or the shared folder;
     - replays the input the model or the owner chooses (SendInput, Win32 messages);
     - returns window lists.
  3. The wall tile shows the frames. "Hand me the wheel" means owner clicks in the tile, relayed by the helper.
  4. Files go in and out through `ephemeralWorkspacePath`.
  5. Stop + deprovision at the end. Stop takes ~3.5 s.
- **Budget:** ~0.1 GB base per session, plus the apps. That fits §7's 3 GB budget.
- **Guards alongra must add in code**, because the OS does not provide them:
  - **Grant working folders explicitly.** Copy them into the shared folder instead of relying on ACLs, because `C:\codebases` is writable by every account.
  - **Treat loopback as shared.** Don't expose alongra's local API to agent sessions without a token.
  - **Watch for autostart apps.** Logitech Options+ (HKLM Run) starts in every agent session.

## 6. Still blocked, and what the owner must do

- **Nothing needs doing to keep using MXC IsolationSession.** It works now, without admin.
- **Copilot Agent Workspace and agent connectors (MCP on Windows):** blocked.
  - It needs the Windows Insider program (Dev or Beta channel, where the toggle shipped in build 26220.7262+).
  - Copilot Actions is not offered in the EEA.
  - Joining Insider changes the update channel and can need a reboot and a clean install to leave. **Not recommended.** I did not join.
- **The Experimental agentic features toggle:** not turned on.
  - It is not needed for MXC.
  - On this non-Insider build it is very likely absent.
  - If the owner wants to check: Settings > System > AI components > Agent tools, as an administrator.
- **Open questions for a later spike:**
  - Does a real target app (WhatsApp Desktop, Notion, Office) draw in the session? A software-rendering flag may help.
  - Can a Store app be registered for the agent account (`Add-AppxPackage -Register`)?
  - Is the shallow UIA tree a missing-proxy issue that a flag fixes?
- **Preview risk:** the WinRT API is `…Preview`. A third-party MXC guide quotes Microsoft's docs: "No MXC profiles should be treated as security boundaries currently" (not checked against the source). Pin the SDK version, and re-probe after Windows updates.

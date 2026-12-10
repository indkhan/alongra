# The agent computer: where agents work, and what they may touch (2026-12-10)

Draft for the owner's decisions (§9). Nothing here is decided yet. It covers spec §9, ADR [0010](../../adr/0010-environments.md), [0021](../../adr/0021-environments-on-demand.md), ux §2 (agent wall) and ux §5 (hand me the wheel).

The owner's words (2026-12-10): *"It also has the VM in my laptop itself that it can give access to agents when it thinks it needs, or only terminal or only browser or any."*

## 1. The gap

- The docs pick four places to work: `host-terminal`, `box-terminal` (WSL), `box-browser` (native Chrome on a Windows virtual desktop), `host-app` (the owner's screen, with a lock). None of them has been tried on this laptop.
- `box-browser` rests on three things nobody checked:
  - Chrome keeps rendering when its window sits on another virtual desktop.
  - alongra can create virtual desktops and move Chrome windows there. Windows only offers this through an undocumented API that changes between builds.
  - The owner can watch and take over these windows.
- ADR 0010 rejected "WSL2 + virtual display + VNC" as "heavy and laggy" without measuring it.
- There is no grant model. Nothing says how the orchestrator gives an agent "only terminal", "only browser" or "the whole computer", what a sub-agent inherits, or what is enforced in code.
- There is no memory budget. The laptop has 16 GB, and the owner's own apps already use most of it (§2).
- Windows apps for agents only work by borrowing the owner's screen. Nobody has checked whether Windows now offers anything better on Home.

## 2. What I checked on this machine (read-only, 2026-12-10)

| Check | Result | What it means |
|---|---|---|
| Edition, build | Windows 11 **Home** (EditionID `Core`), 26H2, build **26300.9974** | Home: no Hyper-V Manager, no RDP host, no Windows Sandbox. |
| Hypervisor | `HypervisorPresent: True`. Virtualization-based security **running** (HVCI on). | The Windows hypervisor is always on. VirtualBox and VMware can only run on top of it, through the slower Windows Hypervisor Platform. |
| WSL | WSL **2.7.13**, kernel 6.18, WSLg 1.0.73. Distros: `docker-desktop` (default), `Ubuntu-24.04`. Both stopped. No `.wslconfig`. | WSL2 already works. Docker Desktop shares the same WSL VM. WSL defaults apply: VM memory up to 50 % of RAM, distro stops after 15 s idle, VM after 60 s. |
| RAM | 16 GB total. **1.2 GB free** while the owner worked. The owner's Chrome: 33 processes, 4.9 GB private. WebView2 apps 1.7 GB. T3 Code 1.2 GB. ChatGPT 0.9 GB. Notion 0.7 GB. | Agents have very little room. Every agent browser and VM competes with the owner's own apps. |
| Chrome | 158.0.8127.108. The owner's own data folder has `Default` and `Profile 1–4`. | Since Chrome 136, remote debugging is refused on the default data folder. Agents can't drive the owner's Chrome profiles through a debugging port. They need their own data folders. |
| Headless agent Chrome, own scratch profile (measured) | CDP ready in **826 ms** (cold). 12 processes, **359 MB private** with a blank page. **+134 MB** with Wikipedia open. **+290 MB** with WhatsApp Web's QR page. | One agent browser costs about **0.4–0.8 GB**. A logged-in WhatsApp Web with chats loaded will cost more. |
| CDP screencast on that headless Chrome (measured) | First screenshot 506 ms, 83 KB. Screencast at 640×400: **49 frames in ~4 s** (~12 fps) while scrolling, 26 KB per frame. Injected wheel input scrolled the page. The page reported `visibilityState=visible`, `webdriver=false`, and a UA that says **`HeadlessChrome/158`**. | A live tile with take-over works without any OS window. The UA has to be overridden, or sites will see a headless browser. |
| Virtual desktops | One desktop. `VirtualDesktopIDs` is empty. | Nothing to reuse. Not tested further, because creating desktops changes the owner's setup. |
| Windows agentic features | `Agent Users` local group exists ("non-human agentic users"), empty. `microsoft-onecore-agenticplatform` component and `Windows.AI.Agents.dll` present. Agent Activation Runtime service present (stopped). Recall-style `WindowsAI` key: `HardwareCompatibility 0`. | The plumbing for Windows Agent Workspace is installed on this Home build. No agent account exists. Whether the toggle can be turned on here is unknown (needs the Settings page or an MXC probe, §10 S5). |
| MXC build requirement | Microsoft's MXC table needs **26300.9550** for both Process Isolation and Session Isolation on 26H2. This machine has **26300.9974**. | The build is new enough. Whether isolation sessions are *enabled* is a separate runtime check. |
| Codex sandbox users | Local users `CodexSandboxOffline` and `CodexSandboxOnline` (group `CodexSandboxUsers`) exist. | The Codex app already runs commands as separate low-privilege Windows users here. That pattern works on Home. |
| Optional features | `Get-WindowsOptionalFeature` needs elevation, so not read. | WSL2 running proves Virtual Machine Platform is on. |

## 3. What the market does

| Product | Where the agent works | Browser | Watch and take over | Source |
|---|---|---|---|---|
| **Claude Cowork** (Anthropic) | Code runs in a local Linux VM under the OS hypervisor (Hyper-V on Windows). Users report the VM at **~1.8 GB RAM** on every launch. Many reports say it fails on Windows 11 Home (needs `vmms`). | A **built-in browser** in the desktop app with its own login store (Aug 2026), or the user's Chrome through the Claude in Chrome extension. On Windows, cookie import works only from Firefox. | The built-in browser shows in a side panel "while you watch". Computer use drives the user's real screen, "no sandbox". | [architecture](https://support.claude.com/en/articles/14479288), [built-in browser](https://claude.com/blog/cowork-built-in-browser), [help](https://support.claude.com/en/articles/16607400), [VM RAM](https://dev.to/gentic_news/claude-desktop-spawns-18-gb-hyper-v-vm-on-every-windows-launch-4f0c), [Home fails](https://claudeissues.com/issue/43915-cowork-silent-fail-on-windows-11-home), [VM Platform needed](https://support.claude.com/en/articles/12622703) |
| **Claude computer use** (API) | Reference setup: a Linux container with a virtual X display and VNC. | Inside that container. | VNC view. | Anthropic reference implementation |
| **OpenAI Dots** (Sep 2026), ChatGPT agent | Each Dot gets its own **cloud VM** and browser. The user's laptop is touched only if the user connects it. | In the cloud VM. | In ChatGPT. | [TNW](https://thenextweb.com/news/openai-dots-always-on-ai-agents-cloud-computers-devday), [Tom's Guide](https://www.tomsguide.com/ai/openai-gave-chatgpt-a-virtual-computer-to-run-errands-for-you) |
| **ChatGPT Atlas agent mode** | The user's own browser session. No file system, no code. | The user's own tabs, with an optional **logged-out mode** (no cookies). | Side panel. | [OpenAI](https://openai.com/index/introducing-chatgpt-atlas/), [help](https://help.openai.com/en/articles/12628199-chatgpt-atlas-agent-mode) |
| **Manus My Computer** (Mar 2026) | The **host terminal**. Only folders the user authorized. Every command approved. | Not described. | Desktop app. | [Manus](https://www.manus.im/blog/manus-my-computer-desktop), [TNW](https://thenextweb.com/news/meta-manus-my-computer-desktop-ai-agent) |
| **Perplexity Personal Computer** | A Mac, ideally a Mac mini, always on. Local or hybrid with the cloud. | Local. | App. | [Perplexity](https://perplexity.ai/help-center/en/articles/14659663-what-is-personal-computer), [MacRumors](https://www.macrumors.com/2026/04/16/perplexity-personal-computer-for-mac/) |
| **Project Mariner / Gemini agent** | Cloud VMs, up to **10 tasks at once**. | In the cloud VM. | In the product. | [TechCrunch](https://techcrunch.com/2025/05/20/google-rolls-out-project-mariner-its-web-browsing-ai-agent/), [Google](https://support.google.com/labs/answer/16270604) |
| **OpenClaw** | **Host by default.** Sandbox modes `off` / `non-main` / `all`, backend Docker, Podman or SSH. | A managed **`openclaw` Chrome profile** with its own data folder and CDP port. A `user` profile attaches to the user's signed-in Chrome through Chrome DevTools MCP. Sandboxed sessions can't reach the host browser (`allowHostControl: false`). | Chat channels. | [sandboxing](https://docs.openclaw.ai/gateway/config-agents/sandbox), [browser](https://docs.openclaw.ai/tools/browser), [existing session](https://docs.openclaw.ai/tools/browser/existing-session) |
| **Hermes Agent** (Nous) | Terminal backends: local, Docker, SSH, Daytona, Modal, Singularity. | Separate tool. | — | [docs](https://hermes-agent.nousresearch.com/docs/user-guide/features/tools), [backends](https://www.mintlify.com/NousResearch/hermes-agent/user-guide/features/terminal-backends) |
| **Codex Windows sandbox** (May 2026) | Host checkout, but commands run as **separate local users** (`CodexSandboxOffline` is firewalled), with write ACLs and restricted tokens. Windows Sandbox was rejected because Home lacks it. | — | — | [OpenAI engineering](https://openai.com/index/building-codex-windows-sandbox/), [docs](https://developers.openai.com/codex/windows) |
| **Microsoft UFO²** | "Picture-in-picture" desktop for the agent, built on **RDP loopback**. | Inside it. | The PiP window. | [paper](https://arxiv.org/abs/2504.14603). Home can't host RDP ([Microsoft](https://learn.microsoft.com/en-us/answers/questions/2193146/why-is-my-window-11-home-not-allowing-me-to-remote)). |
| **Windows Agent Workspace / Copilot Actions** | A **separate Windows session** under a separate **agent account**. Off by default; an admin turns it on. Access to six known folders, set per agent. Preview. Copilot Actions is **not offered in the EEA**. | Apps run in the agent session. | Microsoft says users can "monitor and take over". | [Microsoft support](https://support.microsoft.com/en-us/windows/ai/ai-features/experimental-agentic-features), [Insider blog](https://blogs.windows.com/windows-insider/2025/11/17/copilot-on-windows-copilot-actions-begins-rolling-out-to-windows-insiders/) |
| **Microsoft Execution Containers (MXC)** v1.0 | Open-source (MIT) SDK for .NET, **TypeScript** and Rust. Windows backends: **ProcessContainer** (process sandbox), **IsolationSession** (separate session), **WSLc** (Linux containers, needs WSL ≥ 3.0.5). Policy covers files, network, and UI (windows, clipboard, synthetic input). | No display in WSLc. | Not described. | [Learn](https://learn.microsoft.com/en-us/windows/apps/develop/mxc/), [platform support](https://learn.microsoft.com/en-us/windows/apps/develop/mxc/platform-support), [GitHub](https://github.com/microsoft/mxc), [builds](https://github.com/microsoft/mxc/blob/main/docs/backends/process-container/os-version-support.md), [isolation session](https://github.com/microsoft/mxc/blob/main/docs/backends/isolation-session/availability.md), [WSLc](https://github.com/microsoft/mxc/blob/main/docs/backends/wslc/wsl-container-getting-started.md) |
| **Browserbase, Cloudflare Browser Run, Steel** | Cloud or self-hosted browsers. Steel is Apache-2.0 and self-hosts in Docker at **~200–500 MB per session**. | Headless Chrome. | **Live view plus human-in-the-loop**: a streamed view of the page where a person takes control, then hands it back. | [Browserbase](https://docs.browserbase.com/features/session-live-view), [Cloudflare](https://developers.cloudflare.com/browser-run/features/human-in-the-loop/), [Steel](https://github.com/steel-dev/steel-browser), [Railway](https://railway.com/deploy/steel-browser) |
| **E2B, Daytona** (comparison only) | Cloud sandboxes and desktops. Excluded by ADR 0015. | — | — | — |
| **Playwright MCP, Chrome DevTools MCP** | Drive Chrome through CDP. DevTools MCP `--autoConnect` (Chrome 144+) attaches to the user's running Chrome, and **Chrome asks the user each time**. `--isolated` uses a temporary profile. | — | — | [auto-connect](https://developer.chrome.com/docs/devtools/agents/use-cases/auto-connect), [Chrome 136 change](https://developer.chrome.com/blog/remote-debugging-port) |

**What they learned:**
- **Everyone splits three places:**
  - a box for code (VM, container or sandbox user);
  - a browser with its own login store;
  - the user's real screen, used only when the user explicitly lends it.
  This is the same split as alongra's.
- **Nobody ships "a browser on a hidden Windows virtual desktop".** Live view (a streamed view, then take over in place) is the standard way to watch and help.
- **Full local VMs on Windows need Pro.** Cowork's VM is the clearest warning: ~1.8 GB always on, and broken on Home for many users.
- **Windows is building the right primitive for Windows apps:** a separate session, an agent account, and an SDK to reach them (MXC). It is new and partly preview.
- **Agents don't drive the user's own browser by default.** Atlas adds a logged-out mode. Cowork moved to its own browser. OpenClaw's own profile is the default. Chrome itself now blocks debugging of the default profile.

## 4. Options

Four genuinely different designs. B, C and D can be combined. A is the current plan.

### Option A · Headed Chrome on agent virtual desktops (current plan)
**How it works:**
- alongra launches Chrome with `--user-data-dir=<profile>` and a CDP port, then moves the window to an agent virtual desktop.
- Creating, moving and switching desktops needs `IVirtualDesktopManagerInternal` (through the `winvd` crate or VirtualDesktopAccessor).
- The public `IVirtualDesktopManager::MoveWindowToDesktop` returns `E_ACCESSDENIED` for windows owned by another process ([SO](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/38633392/move-window-of-other-process-to-another-virtual-desktop)).

**Reliability problems:**
- **Undocumented API.** The interface IDs change between builds ([winvd](https://docs.rs/crate/winvd/latest)). winvd is tested up to 26200, and this laptop runs **26300**.
- **Window lands on the owner's desktop first.** It flashes, may steal focus, then gets moved. There is no Chrome flag to start on another desktop.
- **Throttling.** Chromium treats windows on other virtual desktops as occluded. Their foreground tab is handled as a background tab: rendering stops and timers slow down ([Chromium doc](https://chromium.googlesource.com/chromium/src/+/master/docs/windows_native_window_occlusion_tracking.md)).
  - Workaround flags: `--disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling --disable-features=CalculateNativeWinOcclusion` ([flags](https://raw.githubusercontent.com/GoogleChrome/chrome-launcher/HEAD/docs/chrome-flags-for-tools.md)).
  - alongra launches Chrome itself and Playwright MCP only attaches, so Playwright's default flags don't apply. alongra must pass these.
- **Screenshots.** Our screen report found that Windows.Graphics.Capture gives frames for occluded windows but none for minimized ones. Cloaked windows are untested. The wall would have to use CDP screencast anyway.
- **The owner's own desktop switching gets cluttered.** Win+Ctrl+arrow and Task View walk through every agent desktop.
- **Hand me the wheel** must move the window back across desktops, or switch the owner to that desktop. Both need the same undocumented API.

**Other properties:**
- Isolation: none beyond Chrome's own profile. It runs as the owner.
- RAM: like a normal Chrome window. Measured headless ≈ 0.4–0.8 GB per profile; headed is a little more.
- Watch: only by switching desktops, or through a CDP screencast tile.
- Effort: medium. Plus ongoing maintenance whenever Windows changes the COM layout.
- Risks: breaks silently on a Windows update, focus theft, throttling regressions.

### Option B · Headless agent Chrome on the host, live tiles instead of windows
**How it works:**
- Each agent profile is a real Chrome (`--headless`, the same browser code since Chrome 132) with its own persistent `--user-data-dir` and CDP port. Playwright MCP attaches with `--cdp-endpoint`.
- No window, no virtual desktop, no focus, no occlusion.
- **Watch:** the wall tile shows a CDP `Page.startScreencast` stream. It runs only while a tile is visible. Measured here: ~12 fps at 640×400, ~300 KB/s per visible tile.
- **Take over in the tile:**
  - The owner's clicks and keys are sent as CDP `Input.*` events. Typing a TAN or scanning a QR happens right in the tile. Agent input pauses (code).
  - This is the Browserbase and Cloudflare live-view pattern.
- **Pop out**, for anything the tile can't do (passkeys, OS dialogs, a site that fights forwarded input):
  - alongra closes the headless instance and reopens the **same profile** as a normal window on the owner's current desktop, at the same URL.
  - Cookies and logins carry over. In-page state (half-filled forms) may not.
  - When the owner hands back, it returns to headless.

**Properties:**
- Isolation: same as A (own profile, runs as the owner).
- Reliability: no undocumented Windows API. Rendering never throttles, because there is no window to hide.
- RAM: measured 359 MB base + 130–300 MB per page. CDP ready in 0.8 s, so idle profiles can be closed and reopened cheaply.
- Effort: low to medium. A tile viewer with input forwarding, launch and relaunch code, a UA override.

**Risks:**
- **Headless detection.** The UA says `HeadlessChrome` (measured). The fix is a UA and client-hints override (`--user-agent`, CDP `Emulation.setUserAgentOverride` with `userAgentMetadata`).
- Some sites may still detect headless. Google sign-in and banks are the usual suspects (untested).
- **Fallback:** mark a profile `headed`. It then runs as a normal window, parked as in A or shown on the owner's desktop when needed.

### Option C · A Linux agent computer in WSL2 (the owner's "VM")
**How it works:**
- `alongra-box` is a WSL2 distro with a real desktop: Xvfb or Xvnc, a light window manager (Openbox), x11vnc, Linux Chrome, a terminal and any Linux GUI app.
- The wall tile is a VNC or noVNC view. Take over means enabling input on the tile. WSLg can also pop a single Linux window onto the owner's desktop.
- The CDP port is forwarded to Windows `localhost`, so the same Playwright MCP and `login(site)` code work.

**Isolation:** real, if configured.
- Linux kernel in the WSL utility VM.
- Per-distro `wsl.conf`: `[automount] enabled=false` and `[interop] enabled=false`. Only the task work folder is mounted, through `/etc/fstab` ([WSL config](https://learn.microsoft.com/en-us/windows/wsl/wsl-config)).
- The agent can install anything there without touching Windows.
- **Limit:** all WSL2 distros share one VM, including Docker Desktop's. Distros are isolated from each other only by namespaces.

**Reliability:**
- Linux Chrome under Xvfb is the most proven automation setup there is.
- WSL quirks:
  - A distro stops 15 s after the last `wsl.exe` client leaves, and the VM 60 s later. tmux and Chrome die with them unless alongra holds a keepalive client or sets `instanceIdleTimeout=-1`.
  - `/mnt/c` file access is slow.
  - Memory reclaim (`autoMemoryReclaim`, default `dropCache`) returns cache to Windows only after a delay.

**Checking ADR 0010's claim, "heavy and laggy":**
- *Laggy:* **wrong for agent work.** CDP and Playwright never go through the display. Lag only matters when the owner takes over through VNC, and that is fine for logins and clicks.
- *Heavy:* **partly right.** The VM's own overhead plus a small desktop stack is modest. Chrome costs the same as on Windows. The catch is that the VM holds memory as one block (`Vmmem`) that Windows sees only as "in use", and it grows with cache. Cowork's always-on VM sits at ~1.8 GB. On a laptop with 1.2 GB free, that matters.
- *Not named in 0010:*
  - Logins from Linux Chrome inside a VM look like a **new device**, which can mean extra 2FA, new-device mails and bank alerts.
  - Windows apps can't run there.

**Properties:**
- RAM: about 0.5–1 GB for the VM and desktop (to measure, §10 S4), plus Chrome. Startup: VM cold start to measure. Effort: medium (image build, VNC tile, keepalive, mounts).
- Risks: memory pressure, WSL updates, Docker Desktop sharing the VM, the new-device friction for logins.

### Option D · A second Windows session for Windows apps (MXC IsolationSession / Agent Workspace)
**How it works:**
- Microsoft's MXC SDK (TypeScript) starts a workload in a separate Windows session under an agent account, with a policy for files, network and UI.
- It is the same idea as Agent Workspace: Windows GUI apps run in parallel with the owner, never on the owner's screen.

**Status on this laptop:**
- The build meets MXC's 26300.9550 requirement, and the agentic plumbing is installed (§2).
- Unknown:
  - whether isolation sessions are enabled on Home and in this region (Copilot Actions skips the EEA);
  - how the owner views the session;
  - how much RAM a session costs.
- MXC's own docs warn that a high enough build "does not guarantee that isolation sessions are available".

**Properties:**
- Isolation: separate session, separate account. Folder access is per grant. The agent account does **not** have the owner's app logins, so desktop WhatsApp, Notion and similar apps would need their own sign-in there.
- Reliability: unknown. Preview, and Microsoft's API surface is still moving.
- Effort: low to try (a probe), unknown to build.
- Risks: it may simply be unavailable. Viewing and take-over may not be exposed to third-party apps.

### Rejected, with reasons

| Idea | Why not |
|---|---|
| VirtualBox, or VMware Workstation (free for personal use) | With VBS and the hypervisor always on (§2), both run on the Windows Hypervisor Platform. Oracle advises disabling Hyper-V. Reviewers call that mode "painfully slow" ([Oracle](https://sources.debian.org/src/virtualbox/7.2.2-dfsg-2/doc/manual/en_US/dita/topics/ts_hyperv.dita), [The Register](https://www.theregister.com/2025/08/23/virtualbox_72_fixes_3d_guests/)). Turning the hypervisor off would break WSL2 and Docker. |
| QEMU with WHPX | Same hypervisor path. No better than WSL2 for Linux. Much more to build. |
| A Windows VM | Needs a separate Windows licence (the host's Home licence doesn't cover a VM), 4+ GB RAM, and one of the slow hypervisors above. |
| A second Windows user over RDP (RDP Wrapper) | Home can't host RDP. RDP Wrapper patches Windows components, breaks on updates, and running concurrent sessions breaches the Windows licence terms ([ctrl.blog](https://ctrl.blog/entry/how-to-rdpwrapper-win10-home)). |
| UFO²-style picture-in-picture | Built on RDP loopback, which Home lacks. |
| Docker Desktop as the box | It runs inside the same WSL2 VM and adds its own engine and memory. A plain distro does the same job. Containers can come later through MXC WSLc (needs WSL ≥ 3.0.5; this laptop has 2.7.13). |
| An embedded browser inside alongra's Electron window (Cowork style) | Electron is not Chrome. Google sign-in blocks embedded browsers, and sites see an unusual browser. Headless Chrome (B) gives the same "no window" result with the real browser. |
| Cloud VMs or sandboxes | Excluded by ADR 0015. |

### Side by side

| | A · Desktops | B · Headless + tiles | C · WSL computer | D · Windows session |
|---|---|---|---|---|
| Browser work | Yes | **Yes** | Yes | Possible |
| Terminal and code | — (host or box) | — (host or box) | **Yes** | — |
| Windows GUI apps | No (only by borrowing) | No | No | **Yes**, if available |
| Isolation from the owner | Profile only | Profile only | VM + mounts | Session + account |
| Uses undocumented APIs | **Yes** | No | No | No (preview APIs) |
| Logins look like the owner's laptop | Yes | Yes (with UA override) | No (new device) | Yes |
| RAM per unit (measured or estimated) | ~0.5–0.9 GB | **0.4–0.8 GB** measured | 0.5–1 GB + Chrome | Unknown |
| Watch | Switch desktop, or screencast | **Screencast tile** | VNC tile | Unknown |
| Take over | Switch desktop | Tile input, or pop out | VNC input, or WSLg window | Unknown |
| Effort | Medium + upkeep | **Low to medium** | Medium | Unknown |

## 5. Recommendation

**Use B for every browser, C as the on-demand "full computer", and the host for the rest. Keep D as a spike that can replace screen borrowing later. Drop A as the default.**

| Grant (§6) | Runs on | Why |
|---|---|---|
| `browser` | **B:** headless agent Chrome on the host, own profile, live tile | No undocumented API, no focus theft, no throttling, cheapest RAM, the logins look like this laptop. The market's live-view pattern. |
| `box` | WSL2 `alongra-box`, tmux per task (as now) | Linux tools and untrusted code, away from Windows. |
| `computer` | **C:** the same `alongra-box`, with its desktop started on demand | This is the owner's "VM". Used when an agent needs to install things, run a Linux GUI app, or needs a browser sealed off from the laptop. Off when no agent uses it. |
| `host-terminal` | PowerShell as the owner (ADR 0021, unchanged) | Already decided. |
| `host-screen` (was `host-app`) | The owner's screen with the `user-desktop` lock (unchanged) | Only option for Windows GUI apps today. Replace with D if spike S5 passes. |

- **The virtual-desktop helper leaves setup.** If the headless spike (S1) finds sites that refuse headless, those profiles run `headed`.
- **Headed fallback:**
  - First choice: the window opens on the owner's desktop only when someone is looking (pop-out).
  - Second choice: park the window as in A, but only if S3 shows it works on build 26300.
- **The owner's VM idea is kept, but sized to the laptop:**
  - one Linux computer, shared across agents with a workspace each;
  - started when needed, stopped when idle;
  - not a VM per agent.

## 6. Grant model: "only terminal, only browser, full computer, host"

The orchestrator gives each task a set of **grants**. A grant is a lease on an environment. The alongra MCP server exposes tools **only for granted environments**, so an agent without a `browser` grant has no browser tool at all.

| Grant | The agent gets | It can see | It can't see | Enforced by |
|---|---|---|---|---|
| `none` | Connectors through the alongra MCP server (ADR 0022) | Connector data | Files, shell, browsers | Code (tool list) |
| `browser:<profile>` | CDP to one agent Chrome profile. `login(site)` for sites saved to that profile. | That profile's cookies and pages | The owner's Chrome profiles. Other agent profiles. Passwords. | Code (one endpoint per lease). Chrome (no debugging of the default data folder since 136). `login()` types only on the saved site's origin. |
| `box` | A shell in `alongra-box`, `/work` = this task's folder | The task folder | Windows drives, Windows programs | OS (`automount` and `interop` off, one fstab mount) |
| `computer` | `box` + a Linux desktop, GUI apps and a Linux Chrome inside | The task folder, its own browser | Windows drives, the owner's browsers | OS (VM boundary + mounts) |
| `host-terminal` | PowerShell as the owner | Everything the owner can see | — | **Code, not the OS:** alongra runs each command, classifies it (read-only, change, delete/install/settings/push) and applies trust and the gate (ADR 0021). Logged as job steps. |
| `host-screen` | The owner's mouse, keyboard and screen | The owner's screen | — | Code: the `user-desktop` lock. Any owner input pauses the agent and frees the lock. |
| `owner-chrome` (optional, §9 Q4) | The owner's real Chrome through DevTools MCP `--autoConnect` | The owner's tabs and logins | — | Chrome asks the owner on each connection. An alongra setting is off by default. |

**Rules:**
- **The orchestrator decides grants itself** (open by default). It shows them on the task card ("browser: uni · box").
- Two grants need the owner in the moment:
  - `host-screen` needs the lock (owner idle, or "Can I borrow your screen?");
  - `owner-chrome` needs Chrome's own prompt.
- **Sub-agents get a subset of the parent's grants, never more.** Checked in code when the lease is created.
- **Crew members** keep standing grants in their definition (`grants:` replaces `environments:` and `workspace:` in spec §8.1). A persistent workspace is a profile or box folder on disk, not a running process.
- **Two agents can share one profile** (same logins) in separate tabs. The lock moves from `chrome:<profile>` to `tab:<id>`. This saves ~360 MB per extra agent.
- **Credentials:**
  - Stored in Windows Credential Manager (ANSWERS Decision 1) and bound to a profile and a site origin.
  - Code types them through CDP. That works in B and in C, because C's CDP port is forwarded to Windows.
  - A model never sees them. A page on another origin can't trigger them.
- **The gate is unchanged:**
  - Hard gate on alongra's own tools.
  - Soft gate in browsers: `commit.request` before an irreversible click.
  - Code mode's outward calls become pending commits (ADR 0022).

**Enforced in code or the OS, versus by instruction:**

| Guarantee | How |
|---|---|
| An agent only touches granted environments | Code (tool list per lease) |
| The owner's own Chrome is off limits | Chrome 136+ blocks it, and alongra never enables auto-connect unless the owner turned it on |
| Box and computer can't read Windows files | OS (`wsl.conf`) |
| Passwords never reach a model | Code (`login(site)`) |
| The owner's screen is used only with the lock | Code |
| Agent input stops when the owner takes over | Code (env layer drops agent input while `owner-control` is set) |
| Host-terminal changes follow trust | Code classifier. Not airtight: a clever command can hide a change. Accepted (ADR 0017, single user). |
| No irreversible click in a browser without `commit.request` | **Instruction** (soft gate, ADR 0004). Accepted. |

## 7. Resources on 16 GB

- **Measured:** one headless agent profile costs ~0.36 GB empty, ~0.5 GB with a normal page, ~0.8 GB with WhatsApp Web's QR page. It takes 0.8 s from cold to CDP-ready.
- **Measured:** the owner's own load left **1.2 GB free**.
- **Budget (a setting, per "limits are settings"):** agents may use up to **3 GB** by default. That is roughly:
  - 3–4 browser profiles at once; or
  - the Linux computer + 1–2 profiles.
- **Pressure rule (code):**
  - Before acquiring an environment, read free memory (`GlobalMemoryStatusEx`).
  - Below 1.5 GB free: close idle agent profiles first, then queue the job and say so on its card.
  - Never touch the owner's apps.
- **Idle close:** a profile with no task for 5 minutes closes. Its logins stay on disk, and reopening costs 0.8 s.
- **WhatsApp Web:** stays open only while a Crew member's standing job needs it. Otherwise it opens per check.
- **The Linux computer:** its desktop starts only for a `computer` grant and stops when the last one ends. The distro follows WSL's idle stop. Set `.wslconfig` `memory=` to the budget so the VM can't take 8 GB.
- **CPU:** screencast runs only while a tile is visible. Twelve threads are enough. The GPU isn't needed.
- **Sleep and wake** (spec §16):
  - On resume, ping every CDP endpoint (`/json/version`) and run `wsl -d alongra-box -- true`.
  - Relaunch dead profiles and reopen each task's last URL from its checkpoint.
  - Re-run `login(site)` if a session expired. Re-attach tiles.
  - A task whose page state was lost restarts its current step, not the whole job.

## 8. Watching and taking over, per kind (agent wall tiles)

| Kind | Tile shows | Take over | Hand back |
|---|---|---|---|
| `browser` (B) | CDP screencast of the active tab | Click into the tile: input goes to the page and the agent pauses. Or **Open in window ↗** (pop-out, same profile, headed). | "Hand back" button, or close the pop-out window |
| `box` | The task's tmux session in an xterm.js tile, read-only attach | Type in the tile (read-write attach). The agent pauses. | Hand back |
| `computer` (C) | noVNC view of the Linux desktop | Enable input on the tile, or pop one app out with WSLg | Hand back |
| `host-terminal` | The PTY alongra runs the commands in (ConPTY + xterm.js) | Type in the tile | Hand back |
| `host-screen` | "Borrowing your screen" + a large Stop | Touch the mouse or keyboard. The agent stops at once and frees the lock. | "Continue" in the pill |
| T3 / Claude Code / Codex | Status + a link into that app | Open the app | — |

**Hand me the wheel** (ux §5) becomes:
- "the agent's tile opens large, framed at the spot, with input on"; or
- for passkeys and OS dialogs, "the agent's window pops out on your desktop".

**Sensor rule** (screen REPORT): a popped-out agent window sits on the owner's desktop. The sensor must skip windows owned by agent Chrome processes (known PIDs and data folders), not only cloaked ones.

## 9. Decisions for the owner

Each has a recommended answer first.

**Q1. How should agent browsers run?**
- **(a) Headless with live tiles** (B). Take over inside the tile, pop out to a real window when needed. *Recommended.*
- (b) Real windows on agent virtual desktops (A, today's plan).
- (c) Inside the Linux computer (C) only.

**Q2. What is "the VM", the full computer agents can get?**
- **(a) One Linux desktop in WSL** (`alongra-box` with a screen). Started on demand, shared across agents with a workspace each, stopped when idle. *Recommended.*
- (b) No full computer: terminal and browser grants only.
- (c) A real VM (VirtualBox or VMware, Linux or Windows), accepting slow speed, RAM and a Windows licence.

**Q3. Windows apps for agents?**
- **(a) Borrow your screen with the lock for now.** Probe Windows' second session (MXC IsolationSession), and switch when it works on this laptop. *Recommended.*
- (b) Borrow your screen only, no probe.
- (c) No Windows GUI apps for agents.

**Q4. May agents use your own Chrome and its logins?**
- **(a) No.** Agents have their own profiles. You log in once through the tile ("hand me the wheel") or a saved password (`login(site)`). *Recommended.*
- (b) Yes, per task, through Chrome's auto-connect. Chrome asks you each time.
- (c) Yes, always.

**Q5. Who hands out grants?**
- **(a) The orchestrator, freely**, shown on the card. Only your screen (lock) and your own Chrome (Chrome's prompt) need you in the moment. *Recommended.*
- (b) The orchestrator, but the first `computer` or `host-terminal` grant for each agent asks once.
- (c) Only what each agent's definition lists.

**Q6. How much memory may agents use?**
- **(a) A setting, default 3 GB.** Idle browsers close after 5 min, and jobs queue when the laptop is low. *Recommended.*
- (b) No budget. The orchestrator judges.
- (c) A fixed number of browsers and computers.

**Q7. Host terminal: as you, or as a limited user?**
- **(a) As you** (ADR 0021), with every command classified and logged. A limited mode (MXC ProcessContainer or a Codex-style sandbox user) can come later as an option. *Recommended.*
- (b) Agent-started commands run as a separate low-privilege Windows user by default. Your direct orders run as you.

## 10. What changes in the spec and ADRs (after the decisions)

- **New ADR 0025, "Agent computer and grants"** (amends 0010 and 0021):
  - Environment kinds become `browser`, `box`, `computer`, `host-terminal`, `host-screen`.
  - Headless agent Chrome is the default. Virtual desktops are dropped as the default (fallback only).
  - Adds the grant model (§6), the memory budget (§7) and sub-agent narrowing.
- **ADR 0010:** mark it amended. Correct the context line: WSL2 + VNC isn't laggy for CDP work. Its real costs are memory and new-device logins.
- **ADR 0021:** "agents create virtual desktops" becomes "agents create profiles, box workspaces and the Linux computer as needed". The Crew workspace becomes a persistent profile and/or box folder.
- **ADR 0016:** WhatsApp Web runs in a headless agent profile, and the QR code is shown in the tile.
- **spec §2:** glossary, environment kinds.
- **spec §3:**
  - Agent Chrome is "headless agent Chrome profiles, launched on demand".
  - `alongra-box` gets "optional desktop (Xvfb + VNC)".
  - The virtual-desktop helper is removed.
- **spec §8.1:** `environments:` and `workspace:` become `grants:`.
- **spec §9:**
  - `env.acquire` kinds;
  - `env.view` returns `{screencast | tmux | vnc | pty}`;
  - locks become `tab:<id>`, `user-desktop`, `computer`;
  - Chrome launch flags and the UA override;
  - WSL keepalive and `wsl.conf`.
- **spec §16:** wake checks (§7).
- **spec §20:** replace the virtual-desktop risk with headless detection, WSL idle stop and memory pressure.
- **ux §2:** "Go to desktop 2 ↗" becomes "Open in window ↗". The wall is tiles in alongra's UI.
- **ux §5:** the wheel works through the tile or the pop-out.
- **ux §11 setup step 4:** drop "virtual-desktop helper". Keep WSL.
- **Screen REPORT rule:** the sensor ignores agent Chrome windows by process, not only cloaked windows.
- **ANSWERS Decision 1:** site checks run in headless profiles, and `login(site)` is origin-bound.

## 11. First spikes (before building M3)

| # | Spike | Pass if | Time |
|---|---|---|---|
| S1 | **Headless profile, end to end.** Persistent profile with UA and client-hints override. Code-typed login to the uni portal. WhatsApp Web linked by QR through a tile. Google sign-in. The owner's bank login page. Switch headless → headed → headless on the same profile. Sleep and wake. | Sessions survive switching and sleep. No site refuses, or the refusing ones work `headed`. | 1 day |
| S2 | **Tile take-over in Electron.** Screencast + input forwarding (click, type, paste, scroll). Three tiles at once. | TAN typing and QR scanning feel normal. Under 5 % CPU per visible tile. | 1 day |
| S3 | **Only if Q1 = (b), or a headed fallback is needed:** `winvd` on build 26300. Create a desktop, launch Chrome and move it. Focus theft, rendering with the four flags, WGC capture of a cloaked window, after an Explorer restart. | No flash or focus theft. It renders at full speed. It survives an Explorer restart. | ½ day |
| S4 | **WSL agent computer.** Minimal distro, Xvfb + Openbox + x11vnc + Chrome, `automount`/`interop` off. Measure cold start, idle RAM, `Vmmem` growth and reclaim, the noVNC tile, the keepalive, alongside `docker-desktop`. | Cold start under 5 s. Idle under 1 GB. Memory comes back after stop. | 1 day |
| S5 | **MXC probe.** In a scratch folder: `npm i @microsoft/mxc-sdk`, `getAvailableBackends()`. If IsolationSession is available, start Notepad in it, look for a way to view it, measure RAM. | We know yes or no for Home + this region, plus the viewing story. | ½ day |
| S6 | **Memory day.** A normal owner day + 3 agent profiles + the computer, with the budget rule on. | The owner never notices slowness. Jobs queue instead of swapping. | 1 day |

S1, S2 and S5 decide Q1 and Q3. Run them first.

## Sources

The links are inline in §3 and §4. Machine data comes from read-only checks and one throwaway headless Chrome run in the session scratchpad, deleted afterwards. Nothing was installed or enabled.

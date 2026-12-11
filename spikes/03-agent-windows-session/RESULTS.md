# Spike 3 results: real apps in an MXC agent Windows session

Run 2026-12-11 on the owner's laptop (Windows 11 Home 26300, Node 22, `@microsoft/mxc-sdk@1.2.0`, signed `wxc-exec.exe`). No admin, no Insider, no reboot, no setting changed. Builds on [windows-agent-session.md](../../docs/design/12-v1-gaps/windows-agent-session.md).

Run it: `.\build.ps1` (compiles `helper.cs` with the csc that ships in Windows), set `WXC_EXEC` to `wxc-exec.exe`, then `node exp-basics.mjs <helper.exe> <outDir>`, `exp-apps.mjs`, `exp-screen.mjs`, `exp-tools.mjs`, `exp-loopback.mjs`.

## 1. The in-session helper (helper.cs, 20 KB exe, no install)

Runs inside the session as the agent account. JSON lines over loopback, first line is a token. Ops: launch, windows, shot (screen or one window, jpg/png), text, keys, click, focus, uia tree, kill, procs, res.

| Check | Result |
|---|---|
| Session up with helper ready (provision + start + helper connect) | **1.6 s** (provision 0.5 s, start 0.6 s) |
| Screenshot loop, full 1024x768 screen | **~100 fps** jpg (10 ms/frame, 21 KB), 70 fps png |
| Keypress to visible change in Notepad | median **11 ms**, max 15 ms |
| Helper round trip (ping) | median 5.5 ms |
| Stop / deprovision | 2.7-8 s / 0.2-15 s (varies; deprovision of a big session was slow once) |
| Helper rejects a connection with a wrong token | yes |
| Helper memory | ~33 MB |
| Owner's screen, focus, mouse touched | no |

Verdict: **PASS.** A helper-fed tile with input is feasible: the frame rate and input latency are far better than needed.

One thing to handle: wxc-exec's own `cmd.exe` console is a visible window in the session (40,110,984,507) and shows in screenshots. The helper can hide it (`show` op, cmd 0).

## 2. Which real apps work

"Draws" = screenshot (screen or PrintWindow) shows real pixels (colors > 20); "blank" = 1-3 colors. UIA = nodes/depth.

| App | Launches | Draws | Input changes it | UIA | Verdict |
|---|---|---|---|---|---|
| Notepad (classic) | yes, 0.2 s | yes | yes | 27 / 3, Value+Invoke | **works** |
| Explorer | yes, 10 s | yes | yes | 194 / 11, full | **works** |
| KeePass (WinForms) | yes, 1.7 s | yes | yes | 9 / 1 | **works** |
| Anki (Qt6, copy) | yes, 0.8-10 s | yes | no change seen from Tab Tab | 19 / 3 | **draws**, input untested properly |
| Edge (PDF or page) | yes, 0.7-5.6 s | **blank** (also with `--disable-gpu`, `--use-angle=swiftshader`) | n/a by pixels | **96 / 15**, with `--force-renderer-accessibility` the page's text box and button are in the tree | **drivable by UIA or CDP, not by sight** |
| Chrome | yes | blank | | same as Edge | same |
| VS Code (copy) | yes, 2.3 s | blank | | 14 / 7 | blank |
| Notion (copy) | yes, 4-15 s | blank (with and without `--disable-gpu`) | | 17 / 8 | blank |
| T3 Code (copy) | yes | blank | | 14 / 7 | blank |
| Wispr Flow (copy) | yes | blank | | 10 / 7 | blank |
| Zed (DirectX) | yes | blank | | 7 / 3 | blank |
| Paint / any Store app | **no** (Access denied; no AppX registered for the agent) | | | | **fails** |
| Per-user installs in the owner's profile (Notion, T3 Code, Wispr, Anki, VS Code) | **Access denied** | | | | works only from a world-readable copy |
| Word / Excel / Office | **not installed on this laptop, not tested** | | | | unknown |

Pattern: **anything GDI or classic Win32 or Qt draws. Anything that composites on the GPU or with DirectComposition (Chromium, Electron, Zed) is blank**, whatever flag was tried. Chromium UIA is rich enough to read and click if `--force-renderer-accessibility` is passed, but an agent can't see the page and the owner can't watch it.

### Toolchains (exp-tools.mjs)
| Check | Result |
|---|---|
| PowerShell 5.1 as the agent user | **works**, compute and file I/O fine |
| git | on PATH (C:\Program Files\Git) and works |
| Python, Node, npm, ffmpeg, winget, pwsh | **not on the agent's PATH** (installed per-user for the owner, or not installed). Must be installed machine-wide or copied to a shared place. |
| Outbound internet | works (example.com 200) |

## 3. Risks measured

| Risk | Finding |
|---|---|
| Agent reads the owner's profile (Documents etc.) | **Denied** |
| Agent writes the repo (`C:\codebases\...`) | **Writable** (Authenticated Users Modify on `C:\codebases`). Confirmed again. |
| Owner's per-user app installs | not readable by the agent (Access denied) |
| Owner -> agent loopback (helper) | works |
| Agent -> owner loopback listener | **not reachable in these tests** (refused once, empty read once). The earlier doc said loopback was shared both ways; treat it as shared anyway and token every local API. |
| Shared folder `C:\Users\<agent>\Shared` | owner and agent both write; fine for file exchange |
| Network | fully open (MXC requires it) |
| Orphan accounts | a run that timed out left an agent account (`J8-B6`, 8 processes). Cleaned by building the id by hand: `iso:` + base64url of `{"version":1,"agentUserName":"<name>"}` then stop + deprovision. alongra must reap orphan sessions at start. |

## 4. Verdict: is the `computer` grant viable in v1?

**Yes, narrowly, as "classic desktop apps and a terminal". No for browsers and Electron.**

- Viable and good: PowerShell/git/CLI tools (this is what `terminal` needs), classic Win32/WinForms/Qt apps, Explorer and file dialogs, installers. Latency and frame rate are excellent.
- Not viable by sight: every Chromium/Electron app (Edge, Chrome, VS Code, Notion, T3 Code, Wispr Flow) and DirectX apps (Zed). They run but the screen stays blank, so a tile shows nothing and the agent can't take screenshots of them.
- Browsers therefore stay on headless Chrome + CDP with a screencast tile (ADR 0026 `browser:` grant). Do not route a browser through `computer`.
- Electron apps the owner wants an agent to use (Notion, WhatsApp Desktop) need `host-screen`, a connector, or an API instead. Edge/Chromium UIA with `--force-renderer-accessibility` is a possible text-only fallback, untested for real use.
- Store apps and Office are unproven or missing.

## 5. What to change in ADR 0026 and the spec

1. Rewrite the `computer` row: "its own Windows session (MXC) for classic Win32/Qt apps, installers, Explorer and a terminal; **not** browsers or Electron/DirectX apps (they draw blank)". Remove "Notion, WhatsApp Desktop" style examples from anywhere that implies `computer` runs them.
2. Add to Consequences: "Chromium, Electron and DirectX apps draw blank in an agent session whatever flag is used (tested Chrome, Edge, VS Code, Notion, T3 Code, Wispr Flow, Zed). They need `host-screen` or a connector."
3. Split `terminal` from `computer`: `terminal` (PowerShell via the helper, no tile pixels needed) is the safe, tested default and can ship in M3. `computer` is the pixel tile, later and for classic apps only.
4. Tools: the agent account has no Python/Node/ffmpeg. State that they must be installed machine-wide (winget, may need admin) or copied into a granted folder, instead of "installed natively when needed".
5. Add to guards: reap orphan sessions and agent accounts on start (and after a crash); delete the per-session `ephemeralWorkspacePath` only after copying files out; hide the exec-host console window; token on every local port.
6. Correct windows-agent-session.md section 3.7: agent -> owner loopback was refused in this spike's tests; keep the token rule.
7. Pin the SDK (1.2.0), keep the preview-API warning, and re-run `exp-basics.mjs` after each Windows update as a smoke test.
8. Spec: add a "Spike 3 done" line and move "real apps in MXC" from open to answered; keep Office as an open question (not installed here).

## 6. Cleanup done

Deleted the 3.5 GB world-readable app copies in `C:\Users\Public\alongra-spike3-apps` (made by the earlier run), the npm package in %TEMP%, the compiled `helper.exe`, and all agent accounts and profiles (`Agent Users` is empty, `C:\Users` has only `mgsuk` and `Public`). Nothing was installed. The owner's accounts and data were not touched.

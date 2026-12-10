# v1 gaps: the owner's decisions (2026-12-10)

A full review of the plan (spec, ADRs 0001–0024, ux §1–11, memory build draft) found parts that weren't planned enough to build v1. Each part got an Opus research report in this folder. The owner's decisions are recorded here as they're made. ADRs and spec are updated once all parts are decided.

## Scope
- **Meetings are in v1.** alongra first uses what the owner already has (for example Wispr Flow, or a meeting-notes tool): it turns that on and takes the output from there. If the owner has nothing, alongra shows how to get a local speech-to-text model or a cloud one, and uses its output. Afterwards it shows what came out of the meeting, and things said or learned there go into memory. Plan: [meetings.md](meetings.md).
- **Meetings, details** (owner, 2026-12-10):
  - Wispr Flow is the first source, read through its MCP, with its local database as the "meeting finished" signal.
  - If nothing is recording, alongra records itself (mic and call audio as separate streams), silently, but **only real calls**:
    - a live call in a call app (Teams, Zoom, Meet, WhatsApp, Discord…) with other people's voices;
    - not videos, music, dictation or a call alongra's sensor can't confirm.
    - **Every real call is kept, personal ones too.** A meeting doesn't need a calendar event.
  - Transcription goes to the cloud by default (better at telling speakers apart); local Whisper on the GPU is a setting.
  - Nothing is shown during the call. Results wait (ADR 0018): "you promised · they owe you · notes ↗".
  - Notes live in alongra, linked to the tool's page. **Audio and transcripts are kept forever.**
  - **What the owner says in a meeting counts as "heard in a meeting"** (sourced like sent mail), not as `[you:]`.
- **Connectors added to v1:** GitHub, and **any MCP server the owner adds**. Settings gets an easy "Add MCP server" flow (paste a URL or a command, sign in, done).
- **Privacy/GDPR is not a design constraint** (personal use only). That includes other people in meetings.

## Screen → offer engine ([screen-to-offer.md](screen-to-offer.md))
- **The Quick model reads the text of every screen segment** (option C). This is not 24/7 video streaming, which is too expensive; it is text per segment.
- **Screenshots may be sent to cloud models** when they help: when a window has little text (canvas, images, video, remote desktop), or when a run needs to see the window.
- This replaces ux §10 "Screen to cloud: nothing streams; images only on hotkey or task" and the "screen moments stay code-first" line of ADR 0020/0024.
- Annoyance is controlled by delivery (ADR 0018), not by seeing less: seeing more doesn't mean offering more.
- **v1 help kinds:** drafts at the source, pages tied to open loops, stuck on the same error, quietly capturing deadlines seen on pages.
- **Plus "I saw you were about to do this, so I did it"** (owner, 2026-12-10). When alongra sees the owner starting something it can do, it does it quietly in its own environment (draft-by-cost, ADR 0003). It shows the result when the owner gets there, or as "already done" if the owner starts it. Outward effects still wait at the gate. A wrong guess costs only compute, and the owner isn't interrupted.
- **AI cost is not a design constraint** (owner, 2026-12-10). Pick models and how often they run for quality, not price. Spend stays visible on the Models page.
- **Defaults taken:**
  - The Now card comes from the Quick read of each segment.
  - An ignored offer is a weak no; after two in a row, that kind only shows at its source (ADR 0018; spec §6.3 gets fixed).
  - Screen metadata (app, title, URL) is kept like History, and screen text for 14 days.
  - New kinds of screen-started offers run a shadow week before they're shown.

## Agents' computer ([agent-computer.md](agent-computer.md))
- **Final shape (owner, 2026-12-10), the lightest first:**
  - **Full computer = the Windows agent session (MXC),** several at once. It is lighter and faster than a VM, and runs the owner's own Windows apps.
  - **Browser only = background Chrome** with its own profile.
  - **Terminal = PowerShell** in the agent session or on the host.
  - **Windows only in v1** (owner: "whatever is better"). No WSL and no Linux computer: agents' tools are installed natively with winget, and setup needs no restart. Linux is added later only if a real task needs it.
  - The notes below are the earlier step of this decision; where they differ, this shape wins.
- **The smallest thing that works wins.** The OS doesn't matter: Linux or anything small is fine for agent browsers and full computers.
  - **Browser only:** a background (headless) Chrome with its own profile, watched and controlled through a live tile on the agent wall.
  - **Full computer:** a small Linux computer in WSL, started on demand and stopped when idle. **Several can run at once** (for example two agents, each with its own). No VirtualBox or VMware, and no full Windows VM.
- **Windows apps: agents get their own Windows session** via Microsoft's MXC SDK (tested on this laptop, [windows-agent-session.md](windows-agent-session.md)).
  - It starts in under 1 s and uses about 0.1–0.4 GB. It needs no admin, no Insider channel and no reboot, and it never touched the owner's screen.
  - alongra adds a small helper inside the session for the live tile and take-over (screenshots plus replayed input), because Windows has no built-in view.
  - Agents drive apps by screenshots plus keys and clicks; UIA is shallow there.
  - Code must guard two leaks: folders every account can write to (e.g. `C:\codebases`) and the shared localhost.
  - Borrowing the owner's screen stays the fallback for apps that don't run there (Store apps; Chrome draws blank, but agents use headless Chrome anyway).
  - Copilot's Agent Workspace isn't used: it needs Insider, and Copilot Actions isn't offered in the EEA.
- **Agents never use the owner's own Chrome profile;** they have their own logins. Passwords are typed by code.
- **The orchestrator hands out access freely.** When the owner says "get this done", it uses whatever it needs (browser, terminal, Linux computer, host terminal) without asking. A helper agent gets at most its parent's access.
- **The host terminal runs as the owner,** and every command is logged.
- **No memory budget.** The orchestrator is told how much RAM is free and decides for itself how many environments to run.

## WhatsApp ([whatsapp.md](whatsapp.md))
- **`wacli` (whatsmeow linked device) is the route, and it is read-only:**
  - it sees every message, edit, delete and voice note;
  - alongra never sends a message through it.
- **Replies:** alongra drafts the reply and opens it prefilled in the owner's own WhatsApp (click-to-chat link `whatsapp://send?phone=…&text=…`). The owner presses Send. For a group, the text is copied and the chat is opened. This follows ux §1 "Open in app ↗" and ADR 0007's return to the source.
- **alongra never marks a chat read. No exceptions.** `wacli` reads silently, and the Web backup must not open chats in a way that sends read receipts. A chat is marked read only when the owner opens it in WhatsApp. That includes clicking "Open in WhatsApp" on a draft, because that click is the owner's own action, and the button says so.
- **History on first link:** full history up to 2 GB; media from the last 90 days at once, older media on demand.
- **Backup:** if linking is blocked (for example by the 2026 passkey step), WhatsApp Web in alongra's own browser is used for reading only.
- This supersedes ADR 0016 (new ADR once all gaps are decided).

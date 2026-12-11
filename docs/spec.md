# alongra — Spec

The working reference for building alongra. Decisions and their reasoning live in [ADRs](adr/README.md); this document describes **what** is built and **how the parts fit**. Look and feel live in the UX doc (next).

---

## 1. What it does

alongra runs on my Windows laptop all day. It:
1. **Observes** what I'm doing (window, text on screen, idle state, calls) and my connected apps (Gmail, Calendar, Notion, WhatsApp, GitHub, meeting notes, any MCP server I add).
2. **Understands** it in context of memory (who I am, my projects, people, preferences).
3. **Offers** to take work over — or I **hand off** the thing I'm looking at with one hotkey.
4. **Executes** with agents in their own environments, or delegates coding to T3 Code / Claude Code / Codex.
5. **Delivers** the finished result where it belongs (Gmail draft, Notion page, file, repo), and asks before anything irreversible.
6. **Learns** from what I accept, edit, postpone or reject.

## 2. Glossary

| Term | Meaning |
|---|---|
| **Orchestrator** | The one AI I talk to. Plans, creates and runs agents, owns the relationship. |
| **Agent** | A runnable definition: charter, tools, environments, model, trust, lifetime. |
| **Task** | A unit of work with a source, a state, a log, and outputs. Shown as a card. |
| **Source** | The thing a task is about: email thread, chat, URL, file, calendar event, selection. |
| **Offer** | A proposal from alongra's initiative — either a finished draft or a question. |
| **Commit** | An irreversible/outbound action (send, post, push, pay, delete, external write). |
| **Trust** | Per-agent, per-action rule: `ask` · `do-and-tell` · `do-silently`. |
| **Now card** | What I'm doing this minute: built by code on every screen settle; Quick adds `doing` (ADR 0025). |
| **Segment** | A settled view of one object (one window, one item). Quick reads each one (ADR 0025). |
| **Grant** | An environment leased to an agent: `none`, `browser:<profile>`, `terminal`, `computer`, `host-screen` (ADR 0026). |
| **Crew** | Persistent agents I own, with a standing job. |
| **Pill** | The draggable surface for offers, answers, asks, approvals and Crew faces. Alt+Space opens the ask and search box. |

## 3. System overview

```
┌──────────────────┐  JSONL/stdio  ┌──────────────────────────────────────────────┐
│ alongra-sensor   │──────────────►│ alongra-worker (TypeScript, durable)         │
│ (Rust)           │◄──────────────│                                              │
│ focus · UIA ·    │   commands    │  Record (SQLite) · Notebook (git) · Loops    │
│ idle · hotkey ·  │               │  Runs: triage · consider · heartbeat · dream │
│ screenshot · OCR │               │  Screen lanes + Now card (ADR 0025)          │
│ call · audio     │               │  Attention (offers, learned gate, timing)    │
└──────────────────┘               │  Orchestrator                                │
┌──────────────────┐  webhook      │  Agent runtime ── Brains (model adapters)    │
│ wacli (whatsmeow)│──────────────►│  Environments (headless Chrome, MXC, PTY)    │
└──────────────────┘               │  Commit gate · Trust · Scheduler · Receipts  │
┌──────────────────┐  WebSocket    │  Connectors (Gmail, Calendar, Notion,        │
│ alongra-ui       │◄─────────────►│   GitHub, meeting sources, added MCPs)       │
│ (Electron)       │  localhost    │  External agents (T3 / Claude Code / Codex)  │
│ pill · bar ·     │  + token      │  MCP server (context for external agents)    │
│ board · tiles    │               └──────────────────────────────────────────────┘
└──────────────────┘
```

Processes:
- **alongra-worker** — starts at login (Task Scheduler), owns all state. Spawns and supervises `alongra-sensor` and `wacli`.
- **alongra-ui** — Electron app; connects to the worker. Can crash/restart freely.
- **alongra-sensor** — child of the worker; restarts on crash. Reads the screen and, during real calls without a notetaker, records mic + call audio (ADR 0028).
- **wacli** — WhatsApp linked device, read-only (ADR 0027); child of the worker.
- **Agent Chrome** — headless Chrome profiles, one per agent or task, launched on demand (ADR 0026).
- **Agent sessions** — Windows sessions made with the MXC SDK on demand, each with an alongra helper inside (ADR 0026). Windows only; no WSL in v1.

## 4. Data layout

```
%USERPROFILE%\.alongra\
  settings.toml            every setting, with a schema (ux §10); added MCP servers
  alongra.sqlite           record, index, loops, watches, fixed points, jobs, offers, offer_kind/offer_event, commits, receipts, traces
  blobs\                   attachments, audio, screenshots, by hash
  memory\                  the notebook (git), ADR 0023: me.md, rules.md, now.md, index.md,
                           people\, projects\, procedures\<name>\SKILL.md, alongra\lessons.md, journal\, dreams\
  agents\
    <name>.md              agent definitions (resident, crew, and saved task agents)
  work\<task-id>\          per-task working folder (granted to agent sessions explicitly)
  chrome-profiles\<name>\  agent Chrome profiles (own logins: Google, uni portals, …)
  whatsapp\                the wacli store
  logs\                    process logs
```

Secrets (OAuth tokens, API keys) live in **Windows Credential Manager**, never in these files.

## 5. Sensing

### 5.1 Sensor events (sensor → worker, JSONL)
```ts
type SensorEvent =
  | { t: "focus";      ts: number; app: string; pid: number; hwnd: string; title: string; url?: string }
  | { t: "uia";        ts: number; hwnd: string; text: string; focusedText?: string; selection?: string }
  | { t: "idle";       ts: number; state: "active" | "idle" | "away"; sinceMs: number }
  | { t: "activity";   ts: number; typingBurst: boolean; fullscreen: boolean; inCall: boolean }
  | { t: "hotkey";     ts: number; id: "handoff" | "pill" }
  | { t: "screenshot"; ts: number; hwnd: string; path: string; ocrText?: string }
  | { t: "segment";    ts: number; hwnd: string; ref?: string; level: "sure" | "likely" | "unsure"; how: string }
  | { t: "call";       ts: number; state: "start" | "end"; app: string; pid: number; peer?: string; url?: string; capturing: boolean }
```
- `segment` is emitted when a view settles; identity per the screen REPORT (ids from URLs, then text matched against the record).
- `call` comes from mic capture sessions + call controls in UIA + meeting URLs (ADR 0028). `inCall` is derived from it.
- The sensor skips agent windows by process (agent Chrome, popped-out tiles), not only cloaked ones.
- `url` comes from the browser address bar via UI Automation.
- `uia` text is sampled on focus change and on debounce (not every keystroke).
- `inCall` is inferred from known call apps + mic in use.
- Worker → sensor commands: `screenshot(hwnd)`, `uia_snapshot(hwnd)`, `set_never_capture(list)`.

### 5.2 Ingest
1. **Never-capture filter** — drop events matching app / URL pattern / title pattern lists.
2. **Redaction** — regexes for passwords, API keys, tokens, card numbers, OTPs.
3. **Store** in `events` (raw, expires after 14 days).
4. **Segment** — consecutive events on the same object (app + title/URL) form a segment; a boundary is emitted on object change, idle, or after a long run.

### 5.3 Now card (ADR 0025)
Built by code on every settle; it is "this minute", not `now.md` (this week).
```ts
type NowCard = {
  ts: number
  state: "normal" | "call" | "presenting" | "fullscreen" | "quiet" | "away"
  focus: { hwnd: string; app: string; title: string; url?: string; monitor: number }
  object: { kind: "email"|"chat"|"event"|"doc"|"web"|"code"|"terminal"|"file"|"other";
            ref?: string; level: "sure"|"likely"|"unsure"; how: string; title: string }
  alsoVisible: { app: string; ref?: string; level: string }[]
  dwellS: number; input: "typing" | "paused" | "idle"; sinceBreakpointS: number
  links: { offers: string[]; loops: string[]; people: string[]; project?: string; procedures: string[] }  // local lookups only
  signals: { repeatLine?: { hash: string; count: number }; dateSeen?: string[]; pageNew?: boolean; loopPageChanged?: string }
  doing?: string                    // written by Quick when it reads the segment
}
```

## 6. Attention and offers

### 6.1 Pipeline (ADR 0025, 0023)
```
 connector item ─► triage (Quick) ─► consider (Deep) ─┐
 screen settle ─► Now card ─┬─ lane 1 · at the source (code): prepared offers/loops for this ref ─┤
                            └─ lane 2 · every segment (Quick: text, or a screenshot when text is thin)
                                  help? kind · small/big · sure? ── unclear ─► Deep          │
 heartbeat / watches / meetings ─► consider ───────────────────────────────────────────────┤
                                                                                            ▼
   small ─► do it quietly in its own environment (draft-by-cost, no commits) ─► Offer{result}
   big   ─► Offer{question}            ─► learned gate (6.3) ─► delivery (6.2) ─► pill
```
- v1 kinds from the screen: drafts at the source, loop pages, stuck on the same error, deadlines on pages (quiet capture), and "you were about to do this, so I did it".
- **Never-rules** and "Never for this" hard-block matching offers.
- **Prefetch** always runs: the source, related Notion pages, calendar, prior messages with the person, relevant memory.
- New kinds of screen-started offers run a **shadow week** (logged, not shown), then start source-only.

### 6.2 Delivery (ADR 0018)
| Situation | Shown |
|---|---|
| I'm at the source (item or a place tied to its loop) | Right away (low bar) |
| Elsewhere | Tap only when the kind is `tap_ok` and Quick is sure; otherwise wait for the source |
| Call, presenting, fullscreen, Windows quiet | Never; hold |
| Working / done | Silent; results wait for a pill click, the result, or the source |
| Ignored | Comes back once at the source, then retires |

### 6.3 Responses and learning (ADR 0025)
- `offer_kind`: mode `tap_ok | source_only | silent | off`, decayed counts (30-day half-life), owner rule.
- `offer_event`: placement, visible time, outcome (`accepted | edited | dismissed | never | ignored | expired | did_it_myself`), model.
- Score = `(acc + 1) / (acc + rej + ¼·ign + 2)`. At the source: ≥ 0.2. Tap: `tap_ok`, ≥ 0.75 over ≥ 4 outcomes, sure identity, Quick sure. Thresholds are the "how bold" setting.

| Response | Effect |
|---|---|
| Do it / Accept | `acc + 1`; task runs / draft is kept |
| Edit | `acc + 1`; the edit becomes a lesson via dream |
| Dismiss | `rej + 1` |
| Never for this | owner rule `never`, a line in `rules.md`, mode `off` |
| Ignored | `ign + 1` (¼ weight); two in a row → `source_only` |
| Did it myself | timing signal, not a rejection |
| "You should have told me" | a miss → replay case → lesson |

## 7. Orchestrator

### 7.1 Inputs
- My message from the Alt+Space box, the Brief Bar with context chips, the board or a card reply.
- An accepted offer.
- Agent messages: `ask`, `deliver`, `commit`.
- Triggers: schedules, connector events, Crew heartbeats.
- Due scheduled commits.

### 7.2 Context compilation (every turn)
1. System: identity, principles, current trust rules summary.
2. `memory/me.md`, `preferences.md`, `rules.md` (always).
3. Current Now card.
4. Active tasks: one-line summaries + the targeted task in full.
5. Retrieved memory/log snippets relevant to the input (FTS + embeddings).
6. The last N items of the global log.

### 7.3 What it can do (tools)
- Reply to me, choosing a surface: `glance` · `card` · `live` · `in-place` (UX doc).
- Create/route tasks; spawn, message, stop agents; create or edit agent definitions (incl. trust, on my instruction).
- Read/write memory; schedule things; request commits.
- Everything an agent can do (it is itself an agent with broad tools).

### 7.4 Task routing
A message is attached to: the card I replied on → the task whose source I'm looking at → the task the orchestrator judges I mean → a new task. Ambiguity → one-line "I think you mean X" I can correct.

## 8. Agents

### 8.1 Definition (markdown + frontmatter, `agents/<name>.md`)
```md
---
name: outreach
kind: crew                 # resident | crew | task
model: default             # role name or explicit model id
grants: [browser:outreach, none]   # standing grants (ADR 0026); a persistent workspace is a profile/folder on disk
tools: [web, gmail.read, gmail.draft, gmail.send, notion.read]
triggers:
  - on: email.received
    match: "from:*@mistral.ai"
  - cron: "0 9 * * MON"
memory: [people/*, projects/outreach.md]
trust:
  gmail.send: ask          # ask | do-and-tell | do-silently
  notion.write: do-and-tell
  default: ask
reports: bring             # bring | quiet (ADR 0019)
report_conditions: []      # quiet only: user-set exceptions, e.g. "ride under €20"
rehearsal: { state: passed, last_run: 2026-12-06 }
---
## Charter
Find the right people at target companies, draft personal outreach, send on my approval, follow up after 5 days.

## Example of good work
(link to a finished task promoted with "Keep doing this")
```
- Task agents are created by the orchestrator at runtime; they can be saved as Crew.
- Changing trust by talking ("don't ask me for this next time") edits this file and logs the change.

### 8.2 Runtime
- A generic tool loop: model ↔ tools until the agent decides it's done. **No step limits or budgets** (ADR 0002).
- Tools come from MCP servers + built-ins (`env.*`, `memory.*`, `task.post`, `commit.request`, `agent.spawn`, `skill.write`).
- State is checkpointed to SQLite after every tool call → resumes after crash/sleep.
- **Watchdog**: if the process is dead or produces no events for a long time while waiting on nothing, restart from the last checkpoint and tell the orchestrator.

### 8.3 Messages (to the log)
```ts
type AgentMessage =
  | { type: "update";  taskId: string; text: string }                         // never surfaces alone
  | { type: "ask";     taskId: string; question: string; options?: string[] }  // needs my decision
  | { type: "deliver"; taskId: string; summary: string; artifacts: Artifact[] }
  | { type: "commit";  taskId: string; action: CommitAction }                  // see §10
type Artifact = { kind: "gmail-draft" | "notion-page" | "file" | "url" | "t3-thread" | "branch"; ref: string; title: string }
```
The orchestrator merges and paces everything that reaches me.

### 8.4 External agents (coding — ADR 0011)
Adapter interface:
```ts
interface ExternalAgent {
  start(opts: { repoPath: string; prompt: string; files?: string[] }): Promise<{ sessionId: string; viewRef: string }>
  send(sessionId: string, message: string): Promise<void>
  status(sessionId: string): Promise<"running" | "waiting" | "done" | "failed">
  result(sessionId: string): Promise<{ summary: string; artifacts: Artifact[] }>
}
```
- **T3 Code** (default): `t3 thread start` in the project mapped to `repoPath`, `t3 thread send --wait --json` with `--output-schema` for a structured report, `t3 thread show` for status. Threads appear in T3 Code.
- **Claude Code**: `claude -p --output-format stream-json`.
- **Codex**: `codex exec`.
- The prompt always includes: the goal, the context alongra gathered, file paths it prepared, and "do not push; report what you did, tests run, and the diff summary". Push happens after commit approval (or per trust).

### 8.5 Crew (ADR 0014, 0019)
- **Roles:** alongra owns the relationship (main conversation, routing, offers). A Crew member owns one standing job. Only Crew have an identity.
- **Jobs:** table `jobs(id, owner, status, request, result_ref, pending_ask, pending_commit, facts_json, created_at, updated_at)`.
  - Exactly one owner per job.
  - The orchestrator checks for an existing owner before starting work. On a redirect it offers "always use <name> for this" and stores a routing preference.
- **Talking:**
  - Through alongra: the pill, then routing to the owner.
  - Directly: `@name` opens the Crew page.
  - Both append to the same job. A message can also become a new job or a standing instruction.
- **Memory:**
  - The Crew file keeps standing instructions, `## Lessons` and examples.
  - Job facts live in `jobs.facts_json`.
  - Shared "about me" memory gets a fact only when I approve it.
  - A correction applies to the job now, then `lesson.propose` asks before saving it to the file.
- **Creating:**
  - "Handle this next time" (that result becomes the example);
  - "New Crew member" (from words);
  - orchestrator proposal (as an offer).
  - All produce the same draft card: what it does · when it starts · what it can look at · when it involves me.
- **Rehearsal:**
  - `crew.rehearse(draft)` replays the last ~2 weeks of sensor and connector events against the draft triggers, without acting.
  - It returns would-act moments plus near misses. My corrections rewrite the trigger text.
  - With too few events, triggers stay off and only direct requests work.
  - Any change that makes it act more often re-runs rehearsal.
- **Reporting:**
  - `reports: bring`: offers and results go through the ADR 0018 pipeline.
  - `reports: quiet`: no outbound messages except matches on `report_conditions`. Asks, commits and results wait on job cards. Expired items are summarised on the next open.
- **Heartbeat:** Crew agents can schedule their own wake-ups (`schedule.wake(at, reason)`).
- **Pause:** no new jobs. **Retire:**
  - disables triggers, stops active jobs and cancels pending asks/commits;
  - keeps results and receipts;
  - can move lessons to another Crew member.

## 9. Environments (ADR 0026; amends 0010, 0021)

```ts
env.acquire(grant: "browser" | "terminal" | "computer" | "host-terminal" | "host-screen", opts?) → { id, grant, view }
env.exec(id, command, { cwd?, timeoutMs? }) → { stdout, stderr, code }   // terminal (agent session or host)
env.browser(id) → CDP endpoint, used through Playwright MCP                // browser
env.view(id) → { screencast | helper | pty }                                // how I watch it as a tile
env.release(id)
```
- **Windows only in v1.** No WSL, no virtual desktops. The agent account has git and PowerShell 5.1 only; python, node and ffmpeg must be installed machine-wide (winget, may need admin) or copied into a granted folder.
- **browser:** one shared persistent alongra browser profile (ADR 0030), one tab per agent, so logins are shared; a separate profile only for a clean slate or other logins. UA recipe required: `--user-agent`, `--disable-blink-features=AutomationControlled` and a per-tab CDP UA override, else `HeadlessChrome` and `webdriver=true` get sites to block. Quit gracefully; alongra snapshots session cookies and re-injects them on start (Chrome flushes cookies only every ~30 s). Budget about 350 MB plus ~180 MB per page. `login(site)` types saved passwords by code on the saved origin only. Playwright MCP (accessibility snapshots first, screenshots as fallback; re-check the target before acting). Idle profiles close; logins stay on disk.
- **Tiles:** default 10 fps cap, 400x224 JPEG q70, streaming only while visible; a large tile (at least 640 px) or a snapshot for QR codes; a clipboard bridge between my clipboard and the tile (headless Chrome has none). Take-over pauses the agent on first click, key or wheel.
- **computer:** an agent Windows session via the MXC SDK (`@microsoft/mxc-sdk` 1.2.0 or `wxc-exec.exe`; Node ≥ 24; pinned). A small helper inside launches apps, streams screenshots and replays input. Viable for classic Win32/Qt apps, Explorer, installers and a terminal; **not** browsers or Electron/DirectX apps (they draw blank; use the browser grant, `host-screen` or a connector). Agents drive apps by screenshots plus keys and clicks. Orphan sessions and agent accounts are reaped at start. Work folders are granted explicitly; alongra's local API needs a token (localhost is shared).
- **terminal / host-terminal** (ADR 0021): PowerShell in an agent session or on the laptop, run through a PTY alongra owns; every command logged. Read-only commands are free; changes follow trust; agent-initiated deletes, installs, system settings and pushes follow the gate. A direct instruction counts as approval; a much bigger-than-expected order shows its scope once.
- **host-screen:** the `user-desktop` lock, when I'm idle/away or after "Can I borrow your screen?". Only for apps that won't run in an agent session (Store apps, Chromium/Electron apps such as Notion or WhatsApp Desktop). Any input from me stops the agent.
- **Grants:** the orchestrator grants freely; when I say "get this done" it doesn't ask. Sub-agents get at most the parent's grants (checked in code). The orchestrator sees free RAM and decides how many environments to run (no memory budget). Several computers and browsers can run at once.
- **Locks:** `user-desktop`, `tab:<id>`. Simple FIFO with priority for handoffs over initiative.
- **Take over:** click into an agent's tile (or "Open in window ↗", a ~1 s profile relaunch that loses session-only state unless carried over; agents pause and reconnect); the agent pauses until I hand back.

## 10. Commit gate, trust, scheduling (ADR 0004, 0005)

```ts
type CommitAction = {
  agent: string
  action: string                 // "gmail.send", "notion.write", "git.push", "browser.click:irreversible", …
  target: string                 // recipient / page / repo+branch / URL
  payload: unknown               // exactly what goes out
  preview: string                // human-readable
  untrustedInputs: boolean       // derived from outside content (ADR 0017)
  idempotencyKey: string
}
type CommitState = "pending" | "approved" | "scheduled" | "executing" | "done" | "failed" | "undone"
```
Flow:
1. Agent calls `commit.request(action)`.
2. Lookup trust for `(agent, action)`: `ask` → pending (surfaces via pill); `do-and-tell` → execute, then report; `do-silently` → execute, receipt only.
3. I approve now, approve with a time ("Monday 8:00" → `scheduled`), edit the payload, or reject.
4. Executor checks `idempotencyKey` + verifies destination state before executing (no duplicates on retry).
5. **Receipt** stored: source, payload, result ref, undo handle if available (e.g. Gmail undo-send window, Notion page trash, git revert).

Hard-gated tools refuse to run without an approved commit or a trust rule. Browser and external-agent actions are soft-gated by instruction.

## 11. Memory (ADR 0023, 0024)
Details: [memory-v1-draft.md](design/08-memory/memory-v1-draft.md).
- **Record** (code writes): every mail, event, Notion revision, WhatsApp message, meeting, site snapshot, screen moment, turn and job step. Hybrid search (FTS5 + embeddings + reranker).
- **Notebook** (model writes, git): `me`, `rules`, `now`, `index` always loaded; people, projects, procedures (`SKILL.md`), lessons, journal on demand. Every line has a source tag (`[you:date]`, `[src:id]`, `[learned:…]`); owner lines win.
- **Loops, watches, fixed points:** structured rows that code schedules.
- **Runs:** triage (Quick, every incoming item), consider (Deep), heartbeat (~30 min), dream (nightly).
- `ask` checks memory first; Forget reaches everything.

## 12. Connectors
| Connector | Read | Write | How |
|---|---|---|---|
| Gmail | threads, labels, attachments, sent mail | drafts (free), send / reply / forward (commit) | Google's official Gmail MCP (`gmailmcp.googleapis.com`), OAuth client from "personal mode onboarding" |
| Calendar | events | create/update/respond (commit unless trusted) | Google's official Calendar MCP (`calendarmcp.googleapis.com`) |
| Notion | all pages and databases | pages/blocks (one rule for all of Notion: ask / update and tell / don't touch) | Notion hosted MCP (`mcp.notion.com/mcp`, OAuth + PKCE) |
| WhatsApp | every message, edit, delete, media, history (older history by paced per-chat backfill) | none: replies open prefilled in my WhatsApp, I press Send; never marks read | `wacli` sidecar, read-only enforced by a command allowlist in code (ADR 0027) |
| Meetings | transcripts, summaries, speakers, calendar link | none | Wispr Flow MCP + local DB (read-only) as "done" signal (ready = finalized, transcriptReady, summaryReady, refineStatus complete; ~8 s); other notetakers' MCP/API; own capture of real calls as fallback (ADR 0028) |
| GitHub | notifications, issues, PRs | per trust (commit) | GitHub's official MCP; a standing watch feeds the record (ADR 0029) |
| Any MCP server | its tools; watches I or alongra set up | per trust, starts at ask | "Add MCP server" in Settings: paste a URL or command, sign in (ADR 0029) |
| Sites without an API | what the page shows (code captures) | per the gate | site checks in an agent browser profile with `login(site)` (ANSWERS D1) |
| Files | watched folders | write in `work\` freely; elsewhere commit | local |

Polling/push intervals are settings; new items go to the record → triage.

## 13. alongra MCP server (ADR 0022)
One MCP server for all brains and external agents. It shares context and gives the orchestrator a choice between direct calls for single actions and code mode for search, filtering and bulk work.

- `now()` — current Now card
- `timeline.search(query, range?)`
- `memory.read(path)`, `memory.search(query)`, `memory.write(path, patch)`
- `ask` — ask the user a question
- `task.post(taskId, message)` — report back into alongra
- `commit.request(action)`
- `tools.search` — discover connector functions
- `tools.run_code` — run a script in a local sandbox against the typed connector library. Outward changes become pending commits.
- `env.*` — use alongra environments (grants, ADR 0026)

## 14. Models (ADR 0012, 0020)
`settings.toml`:
```toml
[brains]                        # connected routes
claude      = { kind = "sdk", via = "claude-agent-sdk" }     # your Claude plan; best official route
codex       = { kind = "app-server", via = "codex app-server" } # Sign in with ChatGPT
antigravity = { kind = "agent", via = "agy (official interface)" } # Google AI plan
openrouter  = { kind = "api" }                               # key in Credential Manager

[models]                        # one model per call category (ADR 0024); cost is not a constraint
orchestrator = "claude:opus"                  # talking with me
quick        = "anthropic:haiku"              # triage, every screen segment, recall, ask-check (API only)
deep         = "anthropic:opus"               # consider, heartbeat, dream, procedures (API only)
implementers = ["codex:gpt-mini", "openrouter:haiku", "claude:sonnet"]  # pool; orchestrator picks per task
search       = "cloud:multilingual-embed+rerank"
listening    = "cloud:<picked by bake-off>"   # or "local:whisper-large-v3-turbo" on the GPU (~10-28x real time, no diarization; ADR 0028)
```
- The orchestrator rates each task (small / normal / hard) and picks an implementer from the pool.
- A Crew member's definition can pin its own model.
- Every receipt names the model used.

## 15. Privacy and safety
- Never-capture lists: apps, URL patterns, window-title patterns (bank, password manager by default).
- Redaction before storage and before any model call.
- No clipboard capture.
- Untrusted-content tagging (ADR 0017).
- Pause control: one click/hotkey to pause all sensing (visible state on the pill).
- All data local except model calls. Screen text goes to Quick per segment, and screenshots when useful (ADR 0025); Don't send per app still applies. No 24/7 video.
- Retention: History forever; screen text 14 days; screen metadata like History; call audio and transcripts forever (ADR 0028). Forget reaches everything.
- Personal use: privacy/GDPR and other people's consent are not design constraints.

## 16. Reliability
- Worker checkpoints every agent step; resumes after crash, sleep, reboot.
- Sleep/wake: on wake, re-validate environments (ping each CDP endpoint, re-check agent sessions, relaunch dead profiles, re-run `login(site)` if needed), check wacli is linked, resume tasks, re-evaluate scheduled commits that were due while asleep (ask before sending anything overdue by more than a set window).
- Idempotent commits with receipts.
- UI is stateless; reconnects and redraws from the worker.

## 17. Use cases (acceptance tests)

**UC1 — Outreach to Mistral.** "Reach out to Mistral about X."
Agent researches people + emails in its own browser → list on the card → personalized Gmail drafts → asks ("8 drafts ready, 2 emails unverified") → I say "send Monday 8:00" → scheduled commit → sends → receipt → offers "Keep doing this" (follow up after 5 days if no reply).
*Pass:* drafts are personal and correct; sends at the scheduled time without me; no duplicates.

**UC2 — Seminar case with a WhatsApp recording.** alongra knows (Notion) I'm in the seminar and sees I'm working on the case; a 15-min audio arrives on WhatsApp.
The audio is already in the record (wacli) and transcribed → ask-first offer → on yes: copy the audio into the repo → start a T3 thread in that codebase with context + file path → T3 does the codebase work (transcription, report) → alongra reports only the outcome with links.
*Pass:* I never touched WhatsApp or wrote the T3 prompt; result links are correct.

**UC3 — New project arrives.** I open webmail/CMS showing a new project.
Agent fetches the project file, understands it → starts a T3 thread in the right repo with a full prompt → T3 builds, runs tests → report card before `git push` → I approve → push.
*Pass:* push only after approval (unless trust lifted); report includes tests and diff summary.

**UC4 — Handoff.** Hotkey over any email → one proposed outcome → Enter → result in place.
*Pass:* zero typing needed for the common case.

**UC5 — Return-to-source.** An email needing a reply arrives while I'm away → draft prepared → nothing shown until I open that thread → pill offers the draft.

**UC6 — Call with Lena.** Wispr Flow (or alongra's own capture) records the call → consider makes "you promised the report by Fri" and "Lena sends the data" loops → nothing during the call → when I open the event or click the pill: "3 you promised · 2 they owe you · notes ↗".
*Pass:* both directions right; my words are sourced as "heard in a meeting"; nothing shown mid-call.

**UC7 — About to do it.** I open the course portal and start the registration form I do every term → Quick sees the segment, matches the procedure → alongra fills it in its own browser → "Already filled in · Open ↗ · Submit?" (the gate).
*Pass:* no interruption mid-typing; nothing submitted without me; a wrong guess shows nothing.

**Memory moments (ADR 0023):** Mistral follow-up · a recording from someone else closes the ask · "keep checking my webmail" · Final vs Metz · "this is how you do it, I can take over".

## 18. Build plan

One build plan: the app milestones with the four memory steps (ADR 0023) inside them. Memory is not a separate project.

**Spikes (done 2026-12-11, results in `spikes/`):**
1. DONE: headless Chrome profile end to end. Persistence, vault login by code, TOTP, tabs, CSV import pass; headed take-over is a ~1.2 s restart; cookies flush ~30 s so alongra snapshots them; UA override needed. Real sleep/resume untested.
2. DONE: tile take-over in Electron (screencast + input, hand back, 3 profiles at once). Cap 10 fps; hidden tiles stop casting; QR needs a tile of at least 640 px.
3. DONE: MXC agent session with helper. Classic Win32/Qt apps and a terminal work; Chromium, Electron and DirectX apps draw blank. `computer` is narrow; browsers stay on CDP.
4. DONE: wacli linked by QR, no passkey step, quiet live sync running; read-only enforced in code; older history needs per-chat backfill. Phone-side checks still with owner.
5. DONE (partly): Wispr reader is read-only and the ready rule works (~8 s); transcript parsing awaits one real meeting.
6. PARTLY: local Whisper measured (~10-28x real time, no diarization); cloud bake-off harness ready, blocked on API keys and 3 real recordings.

| Milestone | Scope | Done when |
|---|---|---|
| **M1 — Sees** | sensor (focus, UIA, idle, hotkey, screenshot/OCR, segments, identity, call detection), ingest, redaction, record + hybrid search, Now card (code) | The Now card resolves the right item and links over a day (replay) |
| **M2 — Knows and answers** (memory step 1) | worker, brains (Agent SDK + API categories), pill + Brief Bar + Alt+Space, glance/card answers; Gmail (incl. sent), Calendar, Notion, GitHub, "Add MCP server"; notebook (`me`, `rules`, `now`, `index`, journal), active recall, `ask` checks first, Forget (#9); screen lane 1 (prepared drafts at the source) | UC4; "What did Weber say about the deadline?"; never asks twice |
| **M3 — Does, safely** | agent runtime, grants, environments (headless Chrome, MXC sessions, PTY terminals, host screen lock), agent wall tiles + take-over, `login(site)` + site checks; commit gate, trust, scheduled commits, receipts, undo; T3 adapter | UC1 and UC3 end to end |
| **M4 — Notices and follows up** (memory step 2) | wacli + Listening (voice notes); meetings via Wispr Flow + call detection → consider; triage on every item; loops, heartbeat, watches; screen lane 2 (Quick per segment, screenshots) with the five kinds incl. "about to do it" in a shadow week; offer gate + learning; return-to-source delivery | UC2, UC5, UC6; Mistral; recording from someone else; "keep checking my webmail" |
| **M5 — Learns** (memory step 3) | dream (Now page, people/projects, lessons), fixed points + date-clash check, own call capture + local Whisper option, replay bench, screen kinds go live after their shadow week | Final vs Metz; weekly metrics improve (fewer repeated asks, fewer misses) |
| **M6 — Takes over** (memory step 4) | procedures from screen + job traces, take-over offers, UC7, Crew ("Handle this next time", rehearsal, quiet Crew, heartbeats) | "This is how you do it, I can take over"; a Crew member runs a standing job for a week |

After each milestone: use it for real for a few days, read the traces, and fix the first stage that failed before moving on.

## 19. Code to borrow
| Project | License | Take |
|---|---|---|
| OpenClaw | MIT | Skills format, heartbeat, channels |
| Hermes Agent (Nous) | MIT | Turning repeated work into reusable skills |
| Playwright MCP | Apache-2.0 | Browser control via CDP, accessibility snapshots |
| wacli / whatsmeow | MIT / MPL-2.0 | WhatsApp linked device (ADR 0027) |
| MXC SDK (`@microsoft/mxc-sdk`) | Microsoft | Agent Windows sessions (ADR 0026) |
| Microsoft Hybrid Computer Use | MIT | UIA first, pixels fallback, re-check target before acting |
| Coco | Apache-2.0 | Observer + feedback loop for interruption timing |
| Screenpipe | Source-available (current) | Ideas only |

Verify each license at the commit we borrow from.

## 20. Risks and open questions
- **MXC agent sessions** are a preview SDK and not a security boundary: pin the version, re-probe after Windows updates, guard folders and localhost in code.
- **Headless Chrome** may be flagged by some sites: override the UA (flag plus per-tab CDP); fall back to headed for those. Bot-defense sites (Cloudflare, Google) are untested.
- **MXC `computer`** cannot show Chromium/Electron/DirectX apps; Office is untested.
- **WhatsApp:** account restriction (low, owner-accepted); protocol and pairing changes (passkey); keep wacli current.
- **Screen lane 2** guesses wrong sometimes: shadow weeks, the learned gate and replay keep it quiet.
- **Laptop asleep** = agents stop. Future: an always-on host for Crew heartbeats.
- **Google OAuth** setup for personal use (consent screen in testing mode).
- **Subscription CLIs** terms for automated use.
- **UX** — remaining design work is listed in the [project status](../README.md#status).

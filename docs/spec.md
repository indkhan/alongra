# alongra — Spec

The working reference for building alongra. Decisions and their reasoning live in [ADRs](adr/README.md); this document describes **what** is built and **how the parts fit**. Look and feel live in the UX doc (next).

---

## 1. What it does

alongra runs on my Windows laptop all day. It:
1. **Observes** what I'm doing (window, text on screen, idle state) and my connected apps (Gmail, Calendar, Notion, WhatsApp).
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
| **Now card** | Short-lived structured summary of what I'm doing right now. |
| **Environment** | Where an agent works: `none`, `host-terminal`, `box-terminal`, `box-browser`, `host-app`. |
| **Crew** | Persistent agents I own, with a standing job. |
| **Pill** | The draggable surface for offers, answers, asks, approvals and Crew faces. Alt+Space opens the ask and search box. |

## 3. System overview

```
┌──────────────────┐  JSONL/stdio  ┌──────────────────────────────────────────────┐
│ alongra-sensor   │──────────────►│ alongra-worker (TypeScript, durable)         │
│ (Rust)           │◄──────────────│                                              │
│ focus · UIA ·    │   commands    │  Ingest → Timeline (SQLite)                  │
│ idle · hotkey ·  │               │  Now-card builder (cheap model)              │
│ screenshot · OCR │               │  Attention (opportunities, offers, timing)   │
└──────────────────┘               │  Orchestrator                                │
                                   │  Agent runtime ── Brains (model adapters)    │
┌──────────────────┐  WebSocket    │  Environments (WSL box, Chrome CDP, host)    │
│ alongra-ui       │◄─────────────►│  Commit gate · Trust · Scheduler · Receipts  │
│ (Electron)       │  localhost    │  Memory (markdown + search)                  │
│ pill · bar ·     │               │  Connectors (Gmail, Calendar, Notion, WA)    │
│ board · views    │               │  External agents (T3 / Claude Code / Codex)  │
└──────────────────┘               │  MCP server (context for external agents)    │
                                   └──────────────────────────────────────────────┘
```

Processes:
- **alongra-worker** — starts at login (Task Scheduler), owns all state. Spawns `alongra-sensor` and supervises it.
- **alongra-ui** — Electron app; connects to the worker. Can crash/restart freely.
- **alongra-sensor** — child of the worker; restarts on crash.
- **alongra-box** — WSL2 distro, started on demand.
- **Agent Chrome** — dedicated Chrome profiles run on agent virtual desktops created on demand.

## 4. Data layout

```
%USERPROFILE%\.alongra\
  settings.json            models, hotkeys, never-capture lists, connector config
  alongra.sqlite           timeline, tasks, log, offers, commits, receipts, index
  memory\
    me.md                  who I am, how I work
    preferences.md
    rules.md               never-rules ("never email X", "never capture app Y")
    people\<name>.md
    projects\<name>.md
  agents\
    <name>.md              agent definitions (resident, crew, and saved task agents)
  skills\
    <name>\SKILL.md        reusable procedures agents write for themselves
  work\<task-id>\          per-task working folder (shared with WSL via /mnt/c)
  chrome-profile\          the agents' Chrome profile (signed in: Google, WhatsApp Web, …)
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
```
- `url` comes from the browser address bar via UI Automation.
- `uia` text is sampled on focus change and on debounce (not every keystroke).
- `inCall` is inferred from known call apps + mic in use.
- Worker → sensor commands: `screenshot(hwnd)`, `uia_snapshot(hwnd)`, `set_never_capture(list)`.

### 5.2 Ingest
1. **Never-capture filter** — drop events matching app / URL pattern / title pattern lists.
2. **Redaction** — regexes for passwords, API keys, tokens, card numbers, OTPs.
3. **Store** in `events` (raw, expires after 14 days).
4. **Segment** — consecutive events on the same object (app + title/URL) form a segment; a boundary is emitted on object change, idle, or after a long run.

### 5.3 Now card (ADR 0020: rules first; a cheap API model only for ambiguous segments, never on a timer)
```ts
type NowCard = {
  ts: number
  doing: string                     // "Writing the alongra spec in VS Code"
  object: { kind: "email" | "chat" | "doc" | "web" | "code" | "file" | "meeting" | "other"; ref: string; title: string }
  workstream?: string               // matched project/workstream from memory
  stuck?: string[]                  // "same error 3x", "same search repeated"
  opportunities: Opportunity[]
}
type Opportunity = {
  what: string                      // "Draft a reply to Prof. Weber"
  sourceRef: string
  size: "small" | "big"             // draft-by-cost (ADR 0003)
  confidence: number                // 0..1
  why: string                       // evidence
}
```
Connector events (new email, calendar event ended, Notion change, WhatsApp media) also produce opportunities.

## 6. Attention and offers

### 6.1 Pipeline
```
Opportunity ─► score ─► dedupe/never-rules ─► prefetch context (read-only)
     ├─ size=small ─► run a draft task (no commits) ─► Offer{kind:"result"}
     └─ size=big   ─► Offer{kind:"question"} (concrete, context-informed)
Offer ─► delivery rule (6.2) ─► pill
```
- **Score** = confidence × learned acceptance rate for this kind of opportunity, adjusted by recency of a similar rejection.
- **Never-rules** and "Never for this" responses hard-block matching opportunities.
- **Prefetch** always runs: read the source, related Notion pages, calendar, prior emails with the person, relevant memory.

### 6.2 Delivery (ADR 0007)
| Offer origin | Shown |
|---|---|
| Result of a handoff | Immediately when done |
| Initiative, has source | When I return to the source (Now card `object.ref` matches `sourceRef`) |
| Initiative, time-sensitive | Next task boundary; never mid-flow, during calls, or fullscreen |
| Otherwise | Queued; pill counter |

### 6.3 Responses and learning
| Response | Effect |
|---|---|
| Do it / Accept | Positive signal; task runs / draft is kept |
| Edit | Opens the bar with plan + chips; edits are learned as preferences |
| Later, when I'm back here | Re-attach to source; timing signal |
| Never for this | Adds a never-rule for this kind + source pattern |
| Ignored | Unknown (no penalty); stays in the queue |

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
environments: [box-browser, none]
workspace: own-desktop+chrome   # none | terminal | own-desktop | own-desktop+chrome (ADR 0021; asked for by the agent and approved by you, or set by you)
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

## 9. Environments (ADR 0010, 0021)

```ts
env.acquire(kind: "host-terminal" | "box-terminal" | "box-browser" | "host-app", opts?) → { id, kind, view }
env.exec(id, command, { cwd?, timeoutMs? }) → { stdout, stderr, code }   // host-terminal or box-terminal
env.browser(id) → CDP endpoint, used through Playwright MCP                // box-browser
env.view(id) → how I can watch (virtual desktop, tmux session name, …)
env.release(id)
```
- **host-terminal** (ADR 0021): PowerShell on the laptop. Read-only commands are free. Changes follow trust. Agent-initiated deletes, installs, system settings changes and pushes follow the gate. A direct instruction counts as approval. If a broad order turns out larger than expected, show the scope and ask once before proceeding.
- **box-terminal** (WSL enabled during setup; workspaces created per task): `wsl -d alongra-box`, one tmux session per task, working dir = `/mnt/c/Users/<me>/.alongra/work/<task-id>`. Tools pre-installed: python, node, ffmpeg, git.
- **box-browser**: agents create Chrome profiles and virtual desktops as needed (ADR 0021). Driven through Playwright MCP (accessibility snapshots first, screenshots as fallback; re-check the target before acting).
- **host-app**: requires the `user-desktop` lock — granted when I'm idle/away, or after I accept "Can I borrow your screen for ~30s?". UI Automation first, pixels as fallback.
- **Crew workspaces**: a Crew member can keep its own desktop with or without Chrome, or a terminal workspace, across jobs. I can set it up myself or approve the Crew member's request.
- **Locks**: `user-desktop`, `chrome:<profile>`, `gpu`. Simple FIFO with priority for handoffs over initiative.
- **Take over**: when I interact with the agent's Chrome or attach to its tmux session, the agent pauses input until I hand back.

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

## 11. Memory (ADR 0013)
- **Self-model files** (§4) — always partly in context; agents read/write via `memory.read/search/write`. Each fact line can carry a source link.
- **Index** — SQLite FTS5 over memory, logs, segments, receipts; embeddings for semantic search.
- **Distillation** — on task done: extract decisions, preferences learned (from my edits/corrections), facts about people/projects → write to the right file; mark the task archived.
- **Corrections** — "No, Ali is in the design team" updates the fact in place and logs the correction.

## 12. Connectors
| Connector | Read | Write | How |
|---|---|---|---|
| Gmail | threads, labels, attachments | drafts (free), send / reply / forward (commit) | Google's official Gmail MCP (`gmailmcp.googleapis.com`), OAuth client from "personal mode onboarding" |
| Calendar | events | create/update/respond (commit unless trusted) | Google's official Calendar MCP (`calendarmcp.googleapis.com`) |
| Notion | all pages and databases | pages/blocks (one rule for all of Notion: ask / update and tell / don't touch) | Notion hosted MCP (`mcp.notion.com/mcp`, OAuth + PKCE) |
| WhatsApp | chats, media | send (commit) | WhatsApp Web in box-browser (ADR 0016) |
| Files | watched folders | write in `work\` freely; elsewhere commit | local |

Polling/push intervals are settings; new items become connector events → opportunities.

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
- `box.*` — use alongra environments

## 14. Models (ADR 0012, 0020)
`settings.toml`:
```toml
[brains]                        # connected routes
claude      = { kind = "sdk", via = "claude-agent-sdk" }     # your Claude plan; best official route
codex       = { kind = "app-server", via = "codex app-server" } # Sign in with ChatGPT
antigravity = { kind = "agent", via = "agy (official interface)" } # Google AI plan
openrouter  = { kind = "api" }                               # key in Credential Manager

[models]
orchestrator = "claude:opus"                  # one strong model you choose
implementers = ["codex:gpt-mini", "openrouter:haiku", "claude:sonnet"]  # pool; orchestrator picks per task
watcher      = "openrouter:haiku"                  # rules first; API only, never a harness
transcription = "openai:transcribe"                # cloud (ADR 0019)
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
- All data local except model calls.

## 16. Reliability
- Worker checkpoints every agent step; resumes after crash, sleep, reboot.
- Sleep/wake: on wake, re-validate environments (Chrome, WSL), resume tasks, re-evaluate scheduled commits that were due while asleep (ask before sending anything overdue by more than a set window).
- Idempotent commits with receipts.
- UI is stateless; reconnects and redraws from the worker.

## 17. Use cases (acceptance tests)

**UC1 — Outreach to Mistral.** "Reach out to Mistral about X."
Agent researches people + emails in box-browser → list on the card → personalized Gmail drafts → asks ("8 drafts ready, 2 emails unverified") → I say "send Monday 8:00" → scheduled commit → sends → receipt → offers "Keep doing this" (follow up after 5 days if no reply).
*Pass:* drafts are personal and correct; sends at the scheduled time without me; no duplicates.

**UC2 — Seminar case with a WhatsApp recording.** alongra knows (Notion) I'm in the seminar and sees I'm working on the case; a 15-min audio arrives on WhatsApp.
Ask-first offer → on yes: fetch audio via WhatsApp Web into the repo → start a T3 thread in that codebase with context + file path → T3 does the codebase work (transcription, report) → alongra reports only the outcome with links.
*Pass:* I never touched WhatsApp or wrote the T3 prompt; result links are correct.

**UC3 — New project arrives.** I open webmail/CMS showing a new project.
Agent fetches the project file, understands it → starts a T3 thread in the right repo with a full prompt → T3 builds, runs tests → report card before `git push` → I approve → push.
*Pass:* push only after approval (unless trust lifted); report includes tests and diff summary.

**UC4 — Handoff.** Hotkey over any email → one proposed outcome → Enter → result in place.
*Pass:* zero typing needed for the common case.

**UC5 — Return-to-source.** An email needing a reply arrives while I'm away → draft prepared → nothing shown until I open that thread → pill offers the draft.

## 18. Build plan

| Milestone | Scope | Done when |
|---|---|---|
| **M1 — Sees** | sensor (focus, UIA, idle, hotkey, screenshot/OCR), ingest, redaction, timeline, segments, Now card | Now card correctly describes what I'm doing over a day |
| **M2 — Hands off** | worker, orchestrator, brains adapter, UI pill + bar with context chips, glance/card answers | UC4 works for questions and simple tasks |
| **M3 — Does** | agent runtime, environments (WSL box, Chrome on agent desktops), Gmail/Calendar/Notion connectors, T3 adapter | UC2 and UC3 work when I trigger them manually |
| **M4 — Safe** | commit gate, trust in agent definitions, scheduled commits, receipts, undo, memory files + distillation | UC1 works end to end |
| **M5 — Proactive** | opportunities, prefetch, draft-by-cost, return-to-source delivery, response learning | UC5 works; offers feel welcome most of the time over a week |
| **M6 — Crew** | persistent agents, "Keep doing this", heartbeats, WhatsApp Web | A Crew agent runs a standing job for a week |

After each milestone: use it for real for a few days before moving on.

## 19. Code to borrow
| Project | License | Take |
|---|---|---|
| OpenClaw | MIT | Skills format, heartbeat, channels |
| Hermes Agent (Nous) | MIT | Turning repeated work into reusable skills |
| Playwright MCP | Apache-2.0 | Browser control via CDP, accessibility snapshots |
| Microsoft Hybrid Computer Use | MIT | UIA first, pixels fallback, re-check target before acting |
| Coco | Apache-2.0 | Observer + feedback loop for interruption timing |
| Screenpipe | Source-available (current) | Ideas only |

Verify each license at the commit we borrow from.

## 20. Risks and open questions
- **Virtual desktops**: validate that the setup helper can create desktops on demand and move agent windows to them.
- **WhatsApp Web** UI changes; agents must adapt rather than rely on fixed selectors.
- **Laptop asleep** = agents stop. Future: an always-on host for Crew heartbeats.
- **Google OAuth** setup for personal use (consent screen in testing mode).
- **Subscription CLIs** terms for automated use.
- **UX** — remaining design work is listed in the [project status](../README.md#status).

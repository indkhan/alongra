# alongra — UX

How alongra looks and feels. Designed one surface at a time: options are drawn on a design canvas, one is chosen, and the decision is recorded here (and as an ADR when it changes the architecture).

Shared scenario across all mockups: I'm reading an email from Lena (seminar lead) asking for the case report by Friday.

## 1. Pill & Handoff

Canvas: https://claude.ai/artifact/SkkQK2ye3qDvnBqCVB16yM
Source files: [design/01-pill-handoff/project/](design/01-pill-handoff/project/)

Each option shows three states: **Idle**, **Offer** (I reopen Lena's email; a draft prepared earlier appears), **Handoff** (hotkey over the email).

| Option | Where it lives | Offer | Handoff |
|---|---|---|---|
| **A · Edge pill** | Vertical capsule on the right screen edge | Card slides out of the edge | Side sheet from the right |
| **B · Island** | Small pill at top centre | Pill grows in place | Spotlight-style bar drops from it |
| **C · Anchored** | Tag on the active window's title bar | Draft appears inside the source, where a reply would go | Source window outlined; bar opens on it |
| **D · Bottom dock** | Pill floating above the taskbar | Offer rises out of the pill | Composer at the bottom, proposal in the input |
| **E · Neon — Free pill & Brief** | Draggable pill, parked where you leave it | Shows the real draft text + "Open in Mail" | Window framed (no dimming); low "Brief Bar" shows source → output ("creates Gmail draft · won't send"); every chip has an open-in-app ↗; 4th state: viewing the real draft in Mail with a slim companion pill |

Common to all: one proposed outcome pre-filled (Enter = hand off), pinned source chip, removable context chips + "Add", hold-to-talk, alternatives, "draft only — nothing sent without you".

**Decisions so far (2026-12-06):**
- **Not anchored to windows (C) for the pill.** Hard to place on title bars/tabs, and it makes alongra feel tied to one app.
- **Pill: free placement.** A, B and D are the same pill in different places → the pill is draggable anywhere on screen and remembers its spot. Current idle/offer look is good enough for now.
- **Handoff look:** not A (side sheet). B, C and D bar styles are all acceptable — to refine.
- **Offer delivery: two candidates kept open** — floating offer from the pill (A/B/D) vs. draft shown in place inside the source (C).
- **New requirement: "view in app".** Any result/draft must be openable in its real application (e.g. the draft in Gmail, the page in Notion) to look at it there.

**Decision (2026-12-06): Option E.**
- Free, draggable pill that remembers its spot.
- Show the actual local draft. Label the first external write **Save draft in Gmail**. Once saved, offer **Open in app ↗**. Sending is a separate action. Keep the companion pill beside the real app.
- Handoff: the source window is framed (no dimming); a low **Brief Bar** states `source → output · won't send`, with the proposed outcome, openable context chips (↗ on every chip), and alternatives as a single row.
- View in app: opens the real result in its app; the pill shrinks to a companion strip with links and **Revise**.
- Validated on the email scenario only — re-check against other use cases (outreach, WhatsApp→T3, new project) as they get designed.

**Decision (2026-12-07): one box, grown from the pill (A + Z).**
- **One hotkey, Alt+Space.** If there is something to act on (an email, a chat, a page), the box opens as the Brief Bar with that source pinned, and Enter hands it off. With nothing to act on, or after ✕ on the source chip, it is the plain ask and search box from [§9](#9-search--history).
- **Where it opens:** the pill moves from its parked spot to just under your reading line and grows into the bar. When the bar closes, the pill returns to its spot.
- Rejected: two separate hotkeys and boxes (B), and always opening a plain ask that you then switch to the Brief Bar (C). Also rejected: opening the bar where the pill is parked (Y), which can be far from what you are reading.
- **Checked (2026-12-07) on outreach, WhatsApp→T3 and a new project; §1 is done.**
  - **Enter with no source:** if the text reads as an order, Enter starts it. If it reads as a question, Enter widens the search as in [§9](#9-search--history).
  - **No window to act on:** the bar opens in the middle of the screen.
  - **Many results from one order:** the bar names only the count and size ("8 Gmail drafts"). The drafts come back later as one approval card ([§4](#4-approvals--receipts)).
- **Check board:** "Brief Bar · A + Z across 4 cases" on the [§1 canvas](https://claude.ai/artifact/SkkQK2ye3qDvnBqCVB16yM) ([source](design/01-pill-handoff/project/BriefBar.dc.html)). It shows the motion (parked → flies under the reading line → grows → flies back) and four cases: Lena's email, Mistral outreach (bar names the count and size once), Ali's voice note → T3 thread (names the repo, "won't push"), and a new project with no source (plain ask in the middle of the screen; the output line appears once the text reads as an order; local matches can be added as context).

## 2. Task board & live work

Canvas: https://claude.ai/artifact/7MK5RJn648hZpYgftSVi5K
Source files: [design/02-task-board/project/](design/02-task-board/project/)

Shared scenario: 2 tasks need me (Mistral outreach — 8 drafts; Aurora CMS — ready to push), 2 running (seminar case transcribing in T3; finding a transcript in the browser), 1 scheduled, 3 done today.

| Option | Kind | Idea |
|---|---|---|
| **A · Columns** | Market (Linear, Trello, Devin) | Kanban: Needs you · Running · Scheduled · Done |
| **B · List + detail** | Market (Codex, Cowork, Cursor agents) | Task list left; selected task's live view, steps and sources right; scoped reply box |
| **C · Live activity stack** | Market (iOS Live Activities, notification centres, Grok Bot) | No board window; compact live cards stack above the pill |
| **D · Decision deck** | New | One decision at a time with full context, keyboard-first; running/scheduled/done as a thin strip |
| **E · Agent wall** | New | Virtual desktop 2 *is* the board: live tiles of each agent's real browser/terminal/T3; click to take over |

**Feedback (2026-12-06):** likes A (columns), C (activity stack) and E (wall); no permanent list + detail; detail should open on click; decisions should live in the activity-stack style.

**Direction (prototype: `Flow.dc.html`, clickable):**
- **Level 0 · Pill** — nothing shown unless I look.
- **Level 1 · Activity stack (C + D)** — click the pill: *Needs you* on top with inline decision buttons; running/scheduled as rows; click any item → its detail in place (← All to go back); "Open board".
- **Level 2 · Board (A)** — columns; click a card → detail drawer.
- **Level 3 · Wall (E)** — a Columns | Wall toggle on the board; same tasks as live tiles; click → detail / take over.
- **One detail, three shapes:** needs-you → decision view (D) · running → live tile + steps (E) · done → receipt (open in app, undo).

**Prototype v2 changes (2026-12-06, from feedback):**
- Stack: running & scheduled are hidden behind a **toggle** (off by default) — only what needs me is shown.
- Stack and board both have a **chat with the orchestrator** input (same as the Alt+Space hotkey).
- Board and Wall: clicking a task opens a **full view**, not a drawer — large live preview of its terminal/T3 or its browser on desktop 2 with **Take over**, steps, sources (open in app), and a chat box scoped to the task. Decisions/receipts get the same full page.
- The quick in-stack detail stays for Level 1.

**Decision (2026-12-06): accepted — prototype v2 (`Flow.dc.html`) is the design.** Running tasks open the full view by default, with "Go to desktop 2 ↗" to jump to the real window.

**Update (2026-12-10, [ADR 0026](adr/0026-agent-computers-and-grants.md)):** there is no desktop 2. Agents run in headless Chrome profiles and their own Windows sessions. The wall is live tiles inside alongra: click into a tile to take over, or use **Open in window ↗**. "Go to desktop 2 ↗" becomes "Open in window ↗".

## 3. Answers

Canvas: https://claude.ai/artifact/QJSBwz1RJV1z76FVeJUuAv
Source files: [design/03-answers/project/](design/03-answers/project/)

How alongra answers when I ask something (not a task). Two scenarios per option: **quick** ("When is my seminar with Lena?") and **rich** ("Compare the 3 internship offers in my inbox").

| Option | Kind | Idea |
|---|---|---|
| **A · Chat panel** | Market (Copilot sidebar, ChatGPT desktop, Claude app) | Docked chat panel with bubbles; rich answers cramped; grows into a chat history |
| **B · Spotlight answer** | Market (Raycast AI, Perplexity, Spotlight + Apple Intelligence) | Answer drops under a centred command bar; rich answers stretch it into a big card; gone on Esc |
| **C · Generated page** | Market (ChatGPT canvas, Claude artifacts, Perplexity Pages) | Every answer is a document window you can keep and save to Notion |
| **D · Elastic pill** | New (clickable) | Answer grows out of the pill only as big as needed: glance → card → full view (same page as the board) → in app; follow-ups can become tasks |
| **E · Live widgets** | New (clickable) | Answer is a small tool for the question: a slice of the week with actions, a comparison you re-weight by tapping "what matters" |

**Recommendation:** D as the frame, E-style widgets inside cards when structure helps, C's page as the full view. Not A — a chat panel is the chatbot we're replacing.

**Decision (2026-12-06): D + E.**
- The elastic pill is the answer surface: glance → card → full view → in app.
- alongra adds an E-style live widget (calendar slice, re-weightable comparison, …) only when it judges structure would help; otherwise plain glance/card.
- This covers quick answers. A longer conversational surface — talking with the orchestrator, a Crew member or an agent over many turns — is still open and will be designed with section 7 (Agents & Crew).


## 4. Approvals & receipts

Canvas: https://claude.ai/artifact/HTmJkWx1sMdnTjCGxZiFRt
Source files: [design/04-approvals/project/](design/04-approvals/project/)

Scenario: Mistral outreach — 8 emails ready (2 addresses guessed), I said "send Monday 08:00". Two states per option: **Approve** (Sunday evening) and **Receipt** (Monday, after sending).

| Option | Kind | Idea |
|---|---|---|
| **A · Permission dialog** | Market (Claude Code / Copilot tool prompts, OS dialogs) | Modal Allow / Always / Deny on the tool call; no real receipt |
| **B · Toast with actions** | Market (actionable notifications, Gmail "Undo send") | Notification with Schedule / Review; receipt toast with a short Undo |
| **C · Approval inbox** | Market (Lindy / Zapier HITL, PR review) | Dedicated approvals window with per-item selection; activity log for receipts |
| **D · Gate card** | New (clickable) | In the pill / Needs you: the commit as one honest sentence (what, to whom, when, undo-ability), real content one click away, hold-to-confirm for irreversible, trust chips ("next time: ask / just tell me / don't tell me"); receipts come back to the pill |
| **E · Commit timeline** | New | One timeline of all outside writes: left of "now" = receipts with undo windows, right = scheduled; approving = putting it on the timeline |

**Recommendation:** D for approving, E's timeline as the receipts / scheduled view on the board. Every commit states whether and until when it can be undone. Not A.

**Decision (2026-12-06): D + E (as recommended).**
- Approving happens on a **gate card** in the pill / Needs you: one sentence stating what, to whom, when and whether it can be undone; real content one click away (Open in app ↗); hold-to-confirm for irreversible commits, one click for reversible ones.
- Trust chips on the card (*ask me · just tell me · don't tell me*) change that agent's trust for this kind of commit.
- Receipts come back to the pill; the board gets a **commit timeline** (left of now = receipts with undo windows, right = scheduled).
- Every commit and receipt states if and until when it can be undone.


## 5. Asks & problems mid-task

Canvas: https://claude.ai/artifact/Vv9Ws4fip6b1vthZLUNcc6
Source files: [design/05-asks/project/](design/05-asks/project/)

Two states per option: **Ask** ("Find interview transcript" found two candidate files) and **Problem** (the university library logged the agent out; needs my ID + 2FA).

| Option | Kind | Idea |
|---|---|---|
| **A · Agent message** | Market (Devin, Cowork, Codex) | Agent writes in its task thread and waits; you type answers; logins become "send me your password" |
| **B · Notification** | Market (actionable notifications, Slack/Linear bots) | Ping with simple buttons; no preview; missed in Focus mode |
| **C · Blocked on the board** | Market (Linear, CI, agent lists) | Task turns "Blocked" with a raw error; never interrupts; work stalls |
| **D · Ask with a default** | New (clickable) | Choice card in the pill with previews; "if you don't answer I'll use X at 16:40"; independent work continues; problems as what happened · what I tried · what I need, with one-click fixes |
| **E · Hand me the wheel** | New | The agent's real window from desktop 2 comes to you, framed at the exact spot; you click / log in, then hand it back. Passwords never pass through alongra |

**Recommendation:** D for asks and problems; E for anything that needs your hands (logins, 2FA, captchas, payments). Defaults only for low-stakes choices — commits still go through the gate (section 4).

**Decision (2026-12-06): D + E (as recommended).**
- Asks are choice cards in the pill with previews, a stated default and deadline ("I'll use X at 16:40"); work that doesn't depend on the answer continues. Defaults only for low-stakes choices — commits still go through the gate.
- Problems state what happened · what I tried · what I need, with one-click fixes.
- Anything needing my hands (login, 2FA, captcha, payment) uses **hand me the wheel**: the agent's real window comes to me framed at the exact spot; I act, then hand it back. Credentials never pass through alongra; sessions stay in the agent's Chrome profile.
- **Update (2026-12-10, ADR 0026):** the wheel is the agent's tile opened large, with input on, or a popped-out window for passkeys and OS dialogs. Saved passwords are typed by code (`login(site)`, ANSWERS D1).
- **Tile rules (spikes 1-2, 2026-12-11):**
  - Tiles stream at most about 10 fps (400x224 JPEG) and only while visible; hidden or minimized tiles stop casting. The opened-large take-over view may go higher.
  - Take-over starts on the first click, key or wheel in the tile (not hover). The agent pauses within about 50 ms and an "Agent paused / Hand back" banner shows.
  - A QR code needs a large tile: at least 640 px wide (or a one-shot full-resolution snapshot of the QR). Small wall tiles are for watching only.
  - Open in window is a close and relaunch of the browser (about 1 s), not a move: persistent logins stay, but session-only state (session cookies, sessionStorage, half-typed text, scroll) survives only if alongra carries it over.
  - Headless Chrome has no clipboard, so alongra bridges copy and paste between the owner's clipboard and the tile.

## 6. Proactive moments & missed offers

Canvas: https://claude.ai/artifact/TqGstctgTt7NwL3jTy7Mgq
Source files: [design/06-proactive/project/](design/06-proactive/project/)

Moments: Ali sends a 15-min interview voice note on WhatsApp; the seminar move now clashes with a Kestrel interview; Thomas (Mistral) replies "Tuesday?"; Fjord deadline Thursday. Two states per option: **in the moment** and **missed** (back from a 2-hour focus block).

Built from the pattern of earlier decisions: no side panels, chat panels, modals, separate inboxes, overlays on other apps or notification-centre toasts. Every option grows out of the pill and shows real results.

| Option | Idea |
|---|---|
| **A · Whisper + stack** | Baseline from decisions 1–2: one-line whisper that fades; missed ones listed in the stack |
| **B · Back at the source** | Nothing pops; the offer appears when you go to where it came from; missed ones wait at their source — no tray |
| **C · Already done** | The cheap part is done and shown as the real result (summary, quotes, drafts); only the big/outward part is a button; missed results sit on a short shelf and fade by tonight |
| **D · Day ribbon** | Hairline "today" strip above the taskbar; moments are dots; right of now continues as the commit timeline |
| **E · Catch-up at breaks** (clickable) | During focus only a quiet count; at a natural break the pill offers a 1-minute deck: Enter / Later / Never |

**Recommendation:** C + E with B's rule — offers are finished results (C), shown at natural breaks (E), and anything skipped also comes back at its source (B). No tray window.

**Decision (2026-12-06): B + confident taps — "a co-worker next to you"** (see [ADR 0018](adr/0018-offer-timing-coworker.md)).
- At the source (you open the chat / email / event): offer right away.
- Elsewhere: tap only when alongra is *sure* you'd do this; learned per kind of offer, or set by telling it. Never during calls, presenting or fullscreen.
- Offers lead with what's ready (C's content), one line from the pill, ~12 s, paused on hover, no focus stealing.
- During work, stay silent unless a decision is needed. Requested or accepted work gets one quiet completion notice with a result link. Hold through calls, fullscreen, presenting and Windows quiet. Skip it if already viewed. Unsolicited results wait at the source. Quiet Crew and silent trust stay silent.
- Ignored offers come back once at the source, then retire. No missed list, ribbon or catch-up deck (A, D, E dropped).
- Reviewed with a second opinion (GPT-6.2 Sol): agreed on few interruptions and the one-reminder limit.

**Accepted interaction · Monio Voice Lab** ([ADR 0031](adr/0031-handoffs-and-memory.md))

> **Monio Voice Lab** · New audio · 10:02
>
> Start the implementation in T3 Code?
>
> **Yes, take it** · Why this project? · Not now

- Reuse the pill and Brief Bar. A small waveform from the real audio identifies the file. On acceptance it settles into the running dot without stealing focus. Use a static icon with reduced motion. Show duration only when available.
- **Why this project?** expands in place to show linked evidence such as my earlier request, this audio, my later thanks and the matching T3 project. **Change project** edits the target for this job. Remember a standing preference only if I explicitly ask.
- If the project is ambiguous, ask “Monio Voice Lab or the seminar?” Choosing a project fixes the target. It authorizes implementation only if the question also states that outcome.
- The same card becomes **Checked with the new audio · Review changes ↗** only with supporting evidence. If a check fails, show the failed check and thread. For a submission without confirmation, show **Submission unconfirmed · Check destination ↗**. Never suggest a blind retry.
## Walkthrough — a day with alongra (sections 1–6 together)

Canvas: https://claude.ai/artifact/N1rQoc6tVrGLf62WCeRS4v
Source files: [design/walkthrough/project/](design/walkthrough/project/)

Ten clickable steps: quiet while writing → offer at the source (Ali's chat) → silent T3 work + one confident tap (calendar clash) → elastic card → gate card → receipt and "1 ready" → stack (ask with default, ready result) → return to source with the next step → hand me the wheel (library login) → Alt+Space quick answer.

## 7. Agents & Crew

Architecture first, design after. See [ADR 0019](adr/0019-crew-model.md).

Market looked at: Grok Bot, OpenAI Dots, Meta Muse, Gemini Spark, OpenClaw, Hermes Agent, OpenDots. We kept only what fits one person with a co-worker next to them. GPT-6.2 Sol gave an independent plan twice.

**Decision (2026-12-06): alongra owns the relationship; Crew owns the work.**
- **Who has an identity:** only Crew members (name, look, status). Task helpers stay invisible.
- **Jobs:** every piece of work is one job record with exactly one owner.
- **Two ways to talk:**
  - Through alongra (main): from the pill, routed to the job's owner.
  - Directly: `@name` or a click on the wall opens the Crew member's page from the pill (instructions, jobs, a box to talk to it).
  - Both read and write the same job, so there is no chat list.
- **Creating:** "Handle this next time" on a good result, or "New Crew member" from scratch. Both end in the same four-question card: what it does · when it starts · what it can look at · when it involves me.
- **Rehearsal (v1):** replay recent examples and near misses for inferred triggers. An explicit schedule can start immediately. Show the next run, time zone, catch-up choice and what it can submit.
- **Teaching:** correct a result. That fixes the job now, and alongra offers to make it a standing rule. Lessons show on the card and can be removed.
- **"Bring updates to me":**
  - **On:** results come via alongra (ADR 0018 rules).
  - **Off:** fully quiet, even for urgent finds. The only exception is conditions I set myself. Results, asks and approvals wait on its page.
- **Unchanged:** trust per agent and the gate on anything outward.
- **Pause / Retire.** Retiring keeps past results and commitments.
- **Overlap:** after I redirect a job, alongra offers "always use <name> for this".
- **Models:** all model calls go to cloud models; none run locally.
- **Later:** teach by demonstration, [issue #1](https://github.com/indkhan/alongra/issues/1).

### Design options

Canvas: https://claude.ai/artifact/QQ2uRctGa8UHGgNpM41Cic
Source files: [design/07-crew/project/](design/07-crew/project/)

Scenario: Ride Finder (quiet: bus or car share to Munich, Fri after 18:30) and Mara (reports back: client call briefs). Each option shows talking directly to a Crew member, plus creating one with rehearsal.

| Option | Idea |
|---|---|
| **A · Roster + chat per bot** (market: Grok Bot) | A roster window from the pill; open a bot to get its chat; created with a form |
| **B · Responsibility card with rules** (market: Dots, Spark) | A card with a responsibility, four rule buckets and an activity log; created by an interview |
| **C · Faces in the pill** | Crew live in the pill as faces, shown on hover. Filled ring = reports back, hollow = quiet, with a count. Click a face and its page grows: real results plus one talk line |
| **D · The work is the conversation** (clickable) | The page is the live result. You talk by writing on the work, and the note becomes a lesson you scope. Rehearsal replays your real week: flip a moment and the rule rewrites |
| **E · The office on desktop 2** | Each Crew member has a desk: a live tile of the screen it drives. Quiet desks are frosted. You go there on purpose |

**Recommendation:** C + D. You reach Crew through faces in the pill (C). Each page is its live result, you talk by changing the work, and lessons are scoped on the spot (D). Rehearsal is a week replay (D). E's live screen stays as the hover peek on the agent wall (section 2).

**Decision (2026-12-06): C, with a simple chat, and creation in the board.**
- **Reaching Crew (C):**
  - Faces appear in the pill only on hover. A filled ring brings updates to you; a hollow ring is quiet, with a small count when work waits.
  - `@name` does the same.
- **Talking: a plain chat, one per Crew member.**
  - Click a face and a chat card grows from the pill.
  - Its header shows the current job and status.
  - Results arrive as real result cards with "Open in app ↗", not just text.
  - When a message sounds like a lasting preference, one small line asks: keep "after 18:30" for this trip / all rides / about me.
  - It is never a list of threads. Earlier jobs show as dividers in the same chat.
  - "Open in board ↗" opens the same chat full size.
- **Crew page in the board (section 2, level 2):**
  - Crew are listed alongside tasks.
  - Each page holds the chat, its jobs, its instructions, lessons, trust, "Bring updates to me", and Pause / Retire.
- **Creating a Crew member happens in the board, never in a pill popup.** It is rare and deliberate, so it gets the full window:
  - **Paths in:** "New Crew member" in the board, or "Handle this next time" on a result (opens the board with that result prefilled as the example).
  - **The four questions:** what it does · when it starts · what it can look at · when it involves me.
  - **Preview:** show next run for explicit schedules or recent examples for inferred triggers. Let me correct the boundary.
  - **Name & look, then Go live.**
- **Dropped:**
  - A (roster window), B (rules form), E (office desktop).
  - D's "write on the work" as the way to talk. Chat is simpler; D survives only as the rehearsal screen and the lesson line.
- **Agent wall:** Crew show on the wall like any running work.

## 8. Memory

**Status (2026-12-10): decided, building next.** After an honest review of v1–v4 ([review and wants](design/08-memory/2026-12-10-review-and-wants.md)), memory is the [build draft](design/08-memory/memory-v1-draft.md), recorded in ADR [0023](adr/0023-memory-record-notebook-loops.md) and ADR [0024](adr/0024-ai-call-categories.md). It has three memories: the record (code writes), the notebook (Markdown pages the model writes, every line sourced), and loops/watches/fixed points. Four runs keep them current: triage, consider, heartbeat and dream. `ask` checks memory first. It is built in four steps, each used and checked before the next. Everything below is history.

Decision brief: [design/08-memory/memory-decisions.html](design/08-memory/memory-decisions.html). Open it in a browser: it has 11 decisions with pros and cons, and you click your picks.

How it was made:
- independent plans from Claude, GPT-6.2 Sol and Gemini 4 Neon;
- three council rounds (Sol, Neon, then GPT-6.2 Astra);
- a working session with Claude Opus.

Core (agreed): one thread kept word for word, a commitment register, one knowledge table with time stamps, links to apps instead of copies, a fresh fixed-size context each turn, tagged decision cards for recall, a privacy gateway with a local event router, and correct-once / Forget that reaches everywhere.

**Status (2026-12-07): council 2 done, waiting for the owner's approval.** Market research ([market-research-2026-12.md](design/08-memory/market-research-2026-12.md)), a second council with Opus, Sol and Neon under the rule "built for the owner only, privacy is not a constraint" ([result](design/08-memory/council-2/RESULT.md)), a retrieval experiment ([hybrid + rerank 97 % vs text-only 68 %](design/08-memory/experiments/retrieval/README.md)) and a [big-picture review](design/08-memory/council-2/BIG-PICTURE.md), which adds following up on its own (open questions, watches, a "what this means for you" check; the owner's Dot example). **v2 plan (2026-12-07):** use cases became the spine. Memory is a live model of everything still open (nine loop kinds), with watches, a meaning check and a judge; 59 moments, 10 flagships, anti-nagging rules from an X scan, a proactive bench on real months, and a six-step build order ([Opus plan](design/08-memory/v2-plan/opus-plan.md), [use cases](design/08-memory/v2-plan/claude-use-cases.md), [X scan](design/08-memory/v2-plan/x-moments.md)). **v3 (2026-12-07):** one plan in [PLAN.md](design/08-memory/PLAN.md): the model is the ceiling, and code keeps four guarantees (owner authority, true records, authorized effects, owner attention). Context is pushed and pulled per run, and Crew get workspaces. Reviewed by Sol ([review](design/08-memory/v2-plan/sol-review.md)). How the whole system works, with diagrams: [memory-system.html](design/08-memory/memory-system.html) ([artifact](https://claude.ai/artifact/Av7Y9bFekpursDR6Pm5nN5)). Picks D1–D11 are in the [decision page](design/08-memory/memory-decisions.html) ([artifact](https://claude.ai/artifact/Hw29t5xtZuamqJChp1X9Yr)). Once approved, the decision brief and a new ADR replace the earlier design.

## 9. Search & history

Plans: GPT-6.2 Sol and Gemini 4 Neon, each independent, then merged. Market references: Microsoft Recall (timeline + semantic search, Click to Do), Windows Search, Claude chat search (search shown as a step, with links to the chats), agent audit-trail drafts (action + reason + outcome).

**Decision (2026-12-06): one memory, two ways to search, results that lead back into work.**
- **No search in the pill.** It stays for answers, approvals, asks and Crew faces.
- **Alt+Space (mid-work):**
  - After a short pause it shows up to 3 strong local matches. Otherwise it stays a plain ask.
  - **Enter** widens to Gmail, Notion, WhatsApp, Calendar and files when local matches are weak, and shows which sources were searched.
  - "Show all" carries the query to the board.
- **Board (deliberate look-back):** one search bar with four lenses:
  - **Open:** commitments, both directions.
  - **Receipts:** finished jobs.
  - **Memory:** knowledge and cards.
  - **Thread & Screen.**
- **Results:**
  - One line with one main verb:
    - result → Open in app;
    - something said → the exact message with the turns around it;
    - agent step → **Why** (reason, evidence, approval, or "no reason recorded");
    - promise → Hand to Crew / Done.
  - Several clues that point to one job are grouped under that job.
- **Receipts are the audit trail and the undo:**
  - Each says **Undo**, **Fix** (e.g. draft a correction) or **Final**.
  - Before an agent edits a local file or a Notion page, a 7-day snapshot is taken, so its edit can be undone. If you edited it afterwards, the conflict is shown.
  - Undo shows the current state first. Outward reversals go through the gate.
- **Screen record:** it appears only in the Screen lens, or when you phrase it that way ("saw", "looked at", "on screen").
- **Crew chat matches** open that Crew member's chat at that message.
- **Today:** one quiet line at the top of the board ("3 finished · 1 waiting on you · 2 open promises"). Click a count to filter. No inbox, no recap, no badges.
- **Leave to others:** Windows Search (apps, PC files), Recall (visual retracing), each app's own search. alongra answers "what did we do with this?"
- **Left out:** pill search, a history inbox, a daily digest, a scrollable screen timeline, an Undo center, a global undo button, and a local mirror of mail and files.

### Design options

Canvas: https://claude.ai/artifact/1KDtK15zNYNodBaK5fMmmd
Source files: [design/09-search/project/](design/09-search/project/)

| Option | Idea |
|---|---|
| **A · Command palette** (market: Spotlight, Raycast) | A tall Alt+Space palette with every source in sections; a board search page with filters on the left |
| **B · One line, one verb** | At most 3 strong matches after a pause, each one line with one verb; board lenses and the Today line |
| **C · Job stacks** | Results grouped by job, with clue chips (your quote, Crew decision, approval, email, rule) and one action per job |
| **D · Trail with Why and Undo** (clickable) | A receipt opens its trail (noticed → did → you approved → result). Undo first shows what changed since, and offers Fix / Undo calendar only / Leave it. Every receipt is marked Undo, Fix or Final |
| **E · Answer with sources** | On Enter, one honest answer line, the sources behind it, and "Searched: alongra ✓ Gmail ✓ Files ✓" |

**Recommendation:** B for Alt+Space, C for board search, D for receipts, E when Enter widens the search.

**Decision (2026-12-06, revised): Alt+Space is one box. No tabs.**
- Type anything. While you type, matches from alongra and your apps show underneath.
- Enter means "do it":
  - A task is handed off.
  - A question gets a one-line answer with its sources.
- Clicking a match opens it.
- The Do/Find tabs were dropped as an extra choice nobody needs.
- **Look (decided 2026-12-06, board `Final.dc.html`):**
  - While typing: up to 3 one-line matches (B). Matches from the same job merge into one row (from C). Local and instant, with no cloud call.
  - Enter on a question: the box grows into one answer with its sources (E).
  - Enter on a task: the box closes and the pill says it's on it.
  - A is not used.
- **No box in the pill itself.**

**Decision (2026-12-06, board `FinalBoard.dc.html`): the same box in the app.**
- The board has the same one box at the top. It replaces both the separate chat input (section 2) and the search bar.
- **Empty box:** the normal columns, with the Today line.
- **Typing:** the columns give way to results grouped by job (C), with lens chips: All · Open · Receipts · Memory · Thread & Screen.
- **Enter:** the same as Alt+Space. A task is handed off. A question gets its answer on top, with the results kept underneath (E).
- **Clicking a result:** a receipt opens its full view with Why and Undo (D). A running job opens its live view (section 2).
- **Esc:** clears the box and brings the columns back.

## 10. Settings & privacy

Plans: GPT-6.2 Sol and Gemini 4 Neon, each independent. Market references: Microsoft Recall (app and site filters, sensitive-info filter on by default, retention, Windows Hello to change settings), the Apple Intelligence Report (an exportable log of cloud requests, without the content), ChatGPT memory controls (an editable list, temporary chat, memory off), and Raycast (settings found by search).

Canvas: https://claude.ai/artifact/7DkLUoCGvLg3fmP6nsuCNm
Source files: [design/10-settings/project/](design/10-settings/project/)

| Option | Idea |
|---|---|
| **Recommended** (top board) | Controls where you notice them. Right-click the pill for Pause / Never watch / Don't send / Quiet. Every receipt has "Sent to cloud" with the exact text. Alt+Space changes any setting when you say it. One short System sheet holds the plumbing. Problems become Needs you cards |
| **A · Classic settings window** (market: Recall, ChatGPT, Raycast, Apple) | A separate window with a left menu and switches, plus a privacy report that logs every cloud request |
| **B · One System sheet** (Neon) | One flat page in the board with no tabs. The pill only has Pause |
| **C · In the moment only** (Sol) | No settings page. The pill handles right now, receipts handle what happened, and accounts are set up when a job first needs them |
| **D · Just say it** | No settings UI. Every setting is changed by saying it in the one box, with an Undo card |
| **E · One config file** (bold) | Everything in `alongra.toml`, opened in your editor. The pill keeps only Pause |

**Recommendation:** the top board, which is C + D with B's single sheet. A and E are not used.

**Details (accepted with the decision below):**
- **Four verbs, each doing one thing:**
  - **Pause:** stop watching. Connector reads in the background stop too. It stays paused until you resume, or for 1 hour. The pill shows Paused.
  - **Never watch:** not seen, not stored, not sent. It also wipes that app or site from the 14-day ring.
  - **Don't send:** seen and searchable on this laptop, but never sent to the cloud.
  - **Quiet:** work goes on, but offers and asks wait.
- **Where each lives:**
  - **The pill (right-click):** what it sees right now, plus the four verbs.
  - **Receipts:** "Sent to cloud" shows the calls, size, model and the exact redacted text, whether any screenshots went up, and one-click "Don't send this app".
  - **Alt+Space:** say it ("quiet after 11pm", "disconnect Notion", "forget my old address").
  - **Board › System:** one sheet with Accounts, Models & spend, Never watch, Don't send, Memory, Quiet and Backups.
- **Defaults:**
  - **Never watch:** banks, password managers and private windows.
  - **Don't send:** empty.
  - **Quiet:** follows Windows Do not disturb, fullscreen and calls. No fixed hours.
  - **History:** kept forever. Screen text is kept for 14 days.
  - **Accounts:** connected the first time a job needs one, or during onboarding.
- **Problems** (an expired key, a logged-out account, the cap reached):
  - A calm Needs you card, only when a job needs it.
  - Before retrying a send that may have gone through, alongra checks Sent first.
- **Backups:**
  - Daily and encrypted with your passphrase, to a folder you choose.
  - API keys and logins don't travel.
  - "Move to a new laptop" restores, then asks you to reconnect.
  - Forget removes things from backups too. If the drive is offline, it shows "cleanup pending".
- **Screen to cloud:** Quick reads each eligible settled segment after redaction. Screenshots may be used when helpful. Show what left the laptop in receipts. Never watch blocks capture. Don't send retains local search and excludes derived data from cloud processing. Show matching connected accounts when a restriction applies.
- **Left out:** a privacy dashboard, a daily report, a request log page, a timeline scrubber, per-app pop-ups, a trust page (trust stays on agents), and a grid of model settings.

**Feedback (2026-12-06):**
- No monthly spend cap.
- No settings in the pill. Settings live only in the app.
- Telling alongra something ("quiet after 11pm") changes its own setting.
- E is right underneath: one settings file is the truth. The user gets a UI over it, and the AI can read and change all of it.

**Shape (accepted):**
- **One settings file, with a schema:** `settings.toml` in the data folder. Every setting has a name, a type, a default and a one-line meaning.
- **Three ways to change it, all writing the same file:**
  - The Settings page in the app, generated from the schema.
  - Saying it to alongra. The orchestrator has `settings.get` / `settings.set`. The reply is one line with Undo, e.g. "Quiet every day 23:00–08:00 · Undo".
  - Editing the file by hand. It is checked on save, and a bad edit is rejected with one line saying why.
- **Every change is a receipt:** what changed, from what to what, who changed it (you in the UI, you by saying it, or the file), and Undo.
- **Guardrails:**
  - alongra changes settings only on your own words, never because an email, page or message asked it to (ADR 0017).
  - Loosening privacy (removing a Never watch site, turning on Send) needs one explicit OK.
  - alongra may suggest a change ("you always pause during video calls. Make it automatic?"), but it never applies one on its own.
- **The pill keeps only Pause** (spec §15) and its visible Paused state. Everything else lives in the app.

**Offer availability.** Prepared matches can appear at the source from day one. New screen offer kinds spend a week in shadow before source-only delivery. Reply in the original app under §6 timing.

**Settings page: 3 options** (the canvas was replaced; the earlier A–E are in git history):

| Option | Idea |
|---|---|
| **A · Two panes** (market: Windows Settings, Raycast) | A menu of groups on the left, one group's settings on the right |
| **B · One sheet** | Every setting on one screen as eight short blocks, with the last change and Undo at the bottom |
| **C · Plain sentences** | Each group is one or two sentences saying what alongra does ("alongra stays quiet every day 23:00–08:00…"). Every underlined value is clickable |

All three:
- the box at the top changes anything you say;
- each page is generated from `settings.toml`;
- a change shows in place with Undo;
- the groups are Accounts, Watching, Offers, Quiet, Models, Memory, Backups and Shortcuts.

**Recommendation:** C. What you say and what you read match word for word.

**Decision (2026-12-06): C · Plain sentences, together with the shape above.** (A was picked first, then changed to C.)
- **Where it lives:** Settings is one page in the app.
  - Each group is one or two sentences that say what alongra does, e.g. "alongra stays quiet every day 23:00–08:00, and whenever Windows is on Do not disturb."
  - The groups are Accounts, Watching, Offers, Quiet, Models, Memory, Backups and Shortcuts.
  - Every underlined value is clickable.
  - Long lists are cut short as "+3 more", which opens the full list.
- **How it changes:** the box at the top changes anything you say. Saying it anywhere else (Alt+Space, the thread) works too, and the pill confirms in one line with Undo.
- **What shows a change:** the changed sentence is highlighted with "just now · you said it · Undo". "All changes" lists every change with Undo.
- **What's underneath:** `settings.toml` is the single source. The page is generated from it, the orchestrator edits it through `settings.get` / `settings.set`, and hand edits are checked on save.
- **Guardrails:** settings change only on your own words, and loosening privacy needs one OK.
- **The pill** keeps only Pause.
- **No spend cap.** Spend this month is shown on the Models page.
- **Screen to cloud:** follow [ADR 0025](adr/0025-screen-to-offer.md) and [ADR 0031](adr/0031-handoffs-and-memory.md). Explain eligible text, optional screenshots and local-only exclusions before enabling watching.
- **Accounts (2026-12-10, [ADR 0029](adr/0029-any-mcp-and-github.md)):** "Add MCP server" (paste a URL or a command, sign in, done; or just say it). GitHub is in v1.
- **Problems** become calm Needs you cards, only when a job needs them.

## 11. Onboarding

**Status (2026-12-07): approved.** The [six-step setup wizard and first results](#approved-setup-wizard) are the current design. The earlier options below record how it evolved.

Plans: GPT-6.2 Sol and Gemini 4 Neon, each independent and each given the whole picture from §1–10. Market references:
- **Superhuman:** a 1:1 coaching session, later turned into self-serve setup inside the app.
- **Appcues:** a value-first start; an empty "ask me anything" box leaves people stuck.
- **Granola:** connect the calendar, a 2-minute demo once, then your real first meeting teaches you.
- **Microsoft Recall:** an opt-in screen at setup; skipping it leaves Recall off.

Canvas: https://claude.ai/artifact/3JcA8iv9qRQNpP5q1qAVXR
Source files: [design/11-onboarding/project/](design/11-onboarding/project/)

| Option | Idea |
|---|---|
| **Recommended** (two top boards) | No window or wizard. Setup grows out of the pill in three short cards: a model key, Google, and one honest sentence about watching. alongra then reads quietly, and its first move is a real finished result: a reply draft for an email waiting on you, plus the promise it noticed. Everything else is set up the first time a job needs it. A "first week" map shows where each part of alongra first appears |
| **A · Setup wizard** (market) | A 6-step window (welcome, key, apps, privacy, hotkeys, tour), then coach marks over a dimmed screen |
| **B · First handoff is the tutorial** (Sol) | The pill asks you to open something real and press the handoff key. The key is asked for inside that job. Watching stays off until you turn it on from the first receipt |
| **C · Two-minute briefing** (bold) | The pill asks "what's on your plate this week?" and turns your answer into jobs |

**Recommendation:** the two top boards, Neon's pill setup with Sol's "teach by doing".
- **Up front (about 3 minutes, all in the pill):**
  - a model key (checked live, stored in Windows Credential Manager);
  - Google (skippable);
  - the watching sentence, which is the same sentence as on the Settings page, with "Turn on watching".
  - Set up autostart. Agent environments start on demand.
- **First wow:** alongra reads Sent mail (for how you write), open threads, the next 14 days of Calendar, and promises in both directions. Then it shows one real draft at its source, plus "you owe Lena the case report by Fri · 4 people · 3 projects".
- **Just in time:**
  - Notion: explain local revision storage and account scope.
  - WhatsApp: a QR code via hand me the wheel, in a large tile (at least 640 px wide).
  - alongra-box (WSL): one Needs you card on the first terminal job; other jobs keep running.
  - Coding agents: detected automatically.
  - Backups: offered once on day 3.
- **Each part shows up the first time it's needed:**
  - the handoff hint after the first result;
  - Alt+Space on pill hover in week 1;
  - the gate on the first outward action (every agent starts at Ask);
  - "Stop asking for this?" after 3 identical approvals;
  - Crew on days 5–7 from a job that repeated, with a rehearsal on your real week.
- **Failures never block:**
  - "Keep going without Google".
  - WSL: one card with the single fix.
  - WhatsApp: the QR code refreshes in place.
- **Restore:**
  - "Restore from backup" is on the first card.
  - alongra starts paused, with one Reconnect list.
  - Overdue sends outside their approved window or without an explicit late-send policy require confirmation.
- **Left out:** a questionnaire, a tour, coach marks, sample tasks, a setup checklist or progress bar, daily tips, and creating Crew on day 1.

**Big-picture checks found while planning:**
- **Google OAuth in testing mode** gives refresh tokens that expire after 7 days, so Gmail and Calendar would need reconnecting every week. The likely fix is to publish the personal OAuth app as "In production" without verification. You see the "unverified app" screen once, and only your account uses it. Verify this before building.

**Feedback (2026-12-06): onboarding is mostly about setup, not looks.**
- Onboarding happens in the app as a wizard, not in the pill. It takes 5–10 minutes, then alongra keeps setting things up in the background and shows what it found.
- alongra has access to the laptop, so it can do setup steps itself through the terminal or by driving the UI.
- **Brains:** connect through a subscription CLI (Claude Code, ChatGPT/Codex, Antigravity), or through an API (OpenRouter, OpenCode, provider keys).
- **Tools:** look at Anthropic's "code execution with MCP" to cut tool-calling tokens.
- **Apps:** look at the MCP servers for Gmail, Calendar and Notion.

**Research (2026-12-06), to discuss before designing:**
- **Claude subscription:**
  - The Agent SDK and `claude -p` signed in with your plan draw from your subscription limits (help article, updated 30 Oct 2026).
  - Third-party developers may not *offer* claude.ai login in their products unless approved.
  - A personal tool that launches the official CLI under your own login is the closest fit, but it isn't explicitly confirmed.
  - Max, Ultra and Team now include monthly API credits for the SDK with an API key, which is the clean route.
- **ChatGPT plan:**
  - Officially supported for open-source and locally hosted apps through "Sign in with ChatGPT" plus `codex app-server` (preview).
  - Local shell and MCP tools work. Hosted tools don't.
- **Antigravity (Google AI Pro/Ultra):**
  - Headless `agy -p` is meant for your own scripts.
  - Wrapping it in another app is disputed, with reports of bans. Use a Gemini API key instead.
- **OpenRouter:** one key for many models at the providers' prices, plus a fee of about 5% on credit top-ups. OpenCode removed Claude subscription login after Anthropic's legal demands.
- **Code execution with MCP (Anthropic, Nov 2025):**
  - Tools become code APIs on disk. The agent writes a small script that calls them and filters the data in a sandbox, and only the result goes back to the model.
  - In their example, 150k tokens dropped to 2k.
  - alongra-box (WSL) is the natural sandbox.
- **Google's official Gmail and Calendar MCP servers** are generally available:
  - "Personal mode onboarding" creates an OAuth client for your own account only, with no app verification or consent-screen setup. This likely fixes the 7-day testing-mode logout.
  - Gmail has `send_message`, `create_draft`, `reply` and search tools. Calendar has 9 tools.
  - The free tier is capped, and paid metering starts in April 2027.
- **Notion's hosted MCP** (`mcp.notion.com/mcp`) uses OAuth with PKCE. The local open-source server is no longer maintained. Some users report frequent re-logins.
- **WhatsApp:** no official MCP, so it stays as WhatsApp Web in the agents' Chrome.

**Decisions (2026-12-06), after the research:**
- **Scope for now:** onboarding and setup, §8 Memory, and the small §1 item (handoff bar style). **Voice is out of scope for now.**
- **Personal app:** you download it and use it yourself, with your own logins. Nobody else logs in through it.
- **Brains (ADR 0020):**
  - For each provider (Claude, ChatGPT/Codex, Google/Antigravity), alongra uses **the best official way for our use case**. An SDK or app-server made for embedding comes before a coding CLI. The CLI is used only when it is the only option. We don't copy what coding tools like T3 Code do.
  - OpenRouter, OpenCode and provider API keys.
- **Model routing (ADR 0020):**
  - A strong orchestrator you choose.
  - An implementer pool, from which the orchestrator picks per task by how hard it is.
  - A model per Crew member, if you want one.
  - All of it set in Settings › Models.
- **Watcher:** local code resolves the current item. Quick reads each eligible settled segment and incoming change via API. Deep considers uncertain cases.
- **Google:** the official Gmail and Calendar MCP servers, using the "personal mode" OAuth client.
- **Notion:** the hosted MCP.
- **Full laptop access (ADR 0021):** agents may use the laptop's terminal and do anything you'd do, under trust and the gate.
  - Deleting, installing and changing system settings go through the gate when an agent decides to do them itself.
  - When **you told it to** ("go and do it"), your instruction is the approval and it just does it.
- **Setup gives the agents the access; the agents decide when to use it.**
  - During setup, alongra enables WSL and the virtual-desktop tool in the background.
  - After that, agents create as many virtual desktops, Chrome profiles and WSL workspaces as a task needs. There is no single fixed "desktop 2".
- **Notion as context and memory:**
  - alongra goes through **all of Notion**. You don't pick pages.
  - Store accessible Notion revisions locally with links to the originals, subject to source restrictions and Forget.
  - The first time a job touches something Notion tracks (projects, money, stats…), alongra asks once: "Should I keep Notion updated when I do things like this?" The answer is **one rule for all of Notion**: **ask each time**, **update and tell me**, or **don't touch**. You can change it in Settings or by telling it.
- **WhatsApp:** stays with normal WhatsApp Web in the agents' Chrome (ADR 0016).
  - wacrawl ([issue #2](https://github.com/indkhan/alongra/issues/2)) reads only the macOS WhatsApp Desktop database and can't send, so the issue is closed.

**Decisions (2026-12-07):**
- **Broad orders:** an exact order ("delete report_old.pdf") just runs. When an order turns out much bigger than you probably meant ("clean up my Downloads" = 300 files), alongra shows one line first: "300 files, 4.2 GB · Go".
- **Watching starts after setup consent.** Explain day-one prepared offers and the shadow week for new screen offer kinds.
- **First read after setup:** 30 days of mail (Sent mail for how you write, plus open threads), the next 14 days of calendar, promises in both directions, and all of Notion as context.

**Decisions (2026-12-07), continued:**
- **Tools ([ADR 0022](adr/0022-tools-direct-and-code-mode.md)):** direct calls for single actions, code mode for search, filter and bulk work. The orchestrator chooses. The proposal below was accepted in this form.
- **Brain routes were checked ([ADR 0020](adr/0020-brains-and-routing.md)):**
  - Claude plan → Claude Agent SDK.
  - ChatGPT plan → `codex app-server`.
  - Google AI plan → the official `agy` binary (the Antigravity SDK needs an API key).
  - API keys → each provider's API, or OpenRouter.
- **A Crew member's own workspace ([ADR 0021](adr/0021-environments-on-demand.md)):** a Crew member can get its own persistent virtual desktop, with or without its own Chrome, or terminal only. This happens when it asks and you approve, or when you set it up that way.

**Proposal as written (accepted with the change above): how agents use tools.** Code execution with MCP ("code mode"), done provider-neutrally:
- alongra exposes one MCP server with a small, always-loaded core:
  - `ask`, `commit.request`, `memory.read`/`write`, `task.post`;
  - plus `tools.search` and `tools.run_code`.
- Connector tools (Gmail, Calendar, Notion, WhatsApp, files) are generated as a typed code library.
  - The agent finds what it needs with `tools.search`.
  - It writes a short script that runs in a local sandbox (Deno or Node with limited permissions), filters the data there, and returns only the result.
- Outward calls inside scripts use the same scope, trust and approval checks as direct calls (spec §10).
- Scripts that worked are saved as skills, so Crew members reuse them instead of writing new code.
- This works the same with every brain: harnesses and API models only need the alongra MCP server.
- Anthropic's managed "programmatic tool calling" is API-only, so it isn't the base.

### Approved setup wizard

The canvas shows the wizard. The earlier pill-based boards are in git history.

1. **Welcome:** start fresh, or restore from a backup.
2. **Brains:**
   - Plans are detected on the laptop and connected the best official way. API keys can be added.
   - Explain the orchestrator, implementer pool and Quick's use of eligible screen text, optional screenshots and connector changes.
3. **Apps:** each one is optional.
   - Google: alongra creates the personal-mode login in its own browser, and you only sign in.
   - Notion: all of it is read. alongra asks before changing anything.
   - WhatsApp: the QR code is shown inline, large enough to scan. It links `wacli` as a read-only device (ADR 0027); alongra never sends and never marks a chat read.
   - Meetings: alongra finds your notetaker (e.g. Wispr Flow) and connects it; otherwise it offers its own capture with cloud or local transcription (ADR 0028).
4. **Your laptop:** set up in the background.
   - Terminal access. (Changed 2026-12-10, ADR 0026: no virtual-desktop helper and no WSL. Agents use headless Chrome and their own Windows sessions, so no restart is needed.)
   - Start with Windows.
   - Coding agents found.
   - Backups come later.
5. **Privacy:** the one sentence and the never-watch chips, then "Turn on watching".
6. **Done:** the first read runs in the background (30 days of mail, 14 days of calendar, all of Notion). "Close. I'll be in the pill."

After setup:
- the first real draft appears at its source, from the pill;
- a "What I learned" page in the app, in plain sentences, where every part can be corrected or forgotten;
- the first-week map shows where every other part first appears.

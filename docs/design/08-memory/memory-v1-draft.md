# alongra memory: the build draft (2026-12-10)

This draft replaces [PLAN.md](PLAN.md) v4 as the thing we build. It is a starting point to build, use and correct; it is not a final design. **The owner made the picks on 2026-12-10 (§13).** The decisions are recorded in ADR [0023](../../adr/0023-memory-record-notebook-loops.md) and ADR [0024](../../adr/0024-ai-call-categories.md). The review behind it is in [2026-12-10-review-and-wants.md](2026-12-10-review-and-wants.md). Visual explainer: [memory-v1.html](memory-v1.html) ([artifact](https://claude.ai/artifact/CYqkVt1t7eNmFt7GpM4oRJ)).

It must deliver what the owner asked for:
- It never asks twice.
- It notices before the owner does.
- It gets better every week.

Anything the owner said is treated as sure. Anything alongra learned says where it learned it.

## 1. The idea in one picture

```
            ┌─────────────────────────── alongra's three memories ───────────────────────────┐
 SOURCES    │  RECORD (code writes)         NOTEBOOK (model writes)       LOOPS + WATCHES     │
 Gmail      │  every mail, event, chat,     me.md · rules.md · now.md     what's still open,  │
 Calendar ──┼► site snapshot, screen       ►  people/ projects/          ►  who it waits on,   │
 WhatsApp   │  moment, chat turn, job       procedures/ journal/          where the answer    │
 Notion·web │  step. Never edited.          plain Markdown, every line    could appear, when  │
 screen     │  Searchable (words+meaning)   says where it came from       to check again      │
            └────────────────────────────────────────────────────────────────────────────────┘
                        ▲ new item            ▲ nightly                ▲ every ~30 min
                    TRIAGE (cheap model,   DREAM (strong model:     HEARTBEAT (due watches,
                    every item: does this  update notebook, learn   loops due for a look:
                    touch a loop, a date,  procedures, prune,       "where else could the
                    a goal, me?)           write what changed)      answer be?")
                        └──────────────► CONSIDER (strong model + tools) ──► offer via pill (ADR 0018)
```

The three memories, in plain words:

1. **Record:** what happened, kept exactly. Code writes it, and only code.
2. **Notebook:** what alongra *knows*. The model reads and writes it as plain pages, and every line names its source.
3. **Loops and watches:** what's still *open*, plus when and where to look again.

These three map onto how the best agents work today:
- **Record:** a raw store with good search (Hermes, OpenClaw). Research shows raw storage plus good retrieval matches heavy fact extraction ([2603.02473](https://arxiv.org/abs/2603.02473)).
- **Notebook:** pages the model edits itself (Letta MemFS, OpenClaw `MEMORY.md`/`USER.md`, Hermes, Claude Code, LangChain), plus people pages (Muse).
- **Loops and watches:** proactive follow-up (Dots, Muse). No competitor keeps a register of what is still open. That is our edge.

## 2. Record (code writes, nobody edits)

- **One SQLite database** (WAL). It has a row per item: email, calendar event, Notion page revision, chat message, site-check snapshot, screen moment, a turn with the owner, a job step or receipt.
- Each item stores:
  - source, account, native item ID and revision as stable identity, separate from thread and media hash
  - event and ingest times, participants, content, parent references, allowed destinations and expiry
  - import mode (history, reconnect or live). Replays merge by identity. Historical evidence can explain a fresh event without triggering a second action.

  Blobs (attachments, audio, screenshots) are files named by hash.
- **Sent mail and the owner's own messages are first-class.** That is where the owner's questions and promises live.
- Extract permitted attachments and transcribe eligible audio with Listening. Keep original media available by reference. Local-only content stays local throughout retrieval and delegation (spec §15).
- **Screen moments** come from the sensor (UIA text, URL, window; see the [screen REPORT](experiments/screen/REPORT.md)) and are kept 14 days.
- **Search:**
  - SQLite FTS5 for words, with umlaut folding and trigram for compounds and short ids.
  - For cloud-eligible sources, combine multilingual embeddings in `sqlite-vec` with weighted text ranking and rerank the candidates. Local-only content stays in local search. Apply destination policy to the query too.
  - Start with 50 candidates and 20 snippets where useful. Let the model expand from any hit. The [local experiment](experiments/retrieval/results-e5-large.txt) found at least one relevant item in the top three for 97% of 38 synthetic queries with weighted fusion and reranking. All required evidence appeared in the top five for 89%. Validate complete answers and cloud providers separately.
- The index also covers the notebook pages, so one `recall` finds both what happened and what alongra knows.

## 3. Notebook (the model writes; plain Markdown; under git)

```
memory/
  me.md            who the owner is: studies, uni, city, goals, stable preferences   (always loaded)
  rules.md         the owner's standing instructions, in their words                 (always loaded)
  now.md           this week and what's coming: commitments with dates, active       (always loaded)
                   projects, what waits on whom, next 60 days of fixed points
  index.md         one line per page below, so the model knows what exists           (always loaded)
  people/<name>.md     who they are to the owner, what's open with them, how the owner talks to them
  projects/<name>.md   goal, state, decisions, where files live, who's involved
  procedures/<name>/SKILL.md how the owner does a recurring thing (see §7)
  alongra/lessons.md   what alongra got wrong or right with the owner (memory of its own work)
  journal/2026-12-10.md  today's notes: what happened, what alongra noticed, what the owner said
  dreams/2026-12-10.md   what the nightly pass changed and why
```

- **Every line names its source**, so "sure vs learned" is visible:
  - `Exam: Robotics, 3 Feb 09:00, Audimax [src:gmail:18c2a…]`
  - `Prefers trains over night buses [you:turn-62]`
  - `Usually transcribes study sessions the same day [learned:job-31,job-42]`

  Validate every reference against the record, including each supporting job and the exact owner turn. Keep the scope and any superseded turn alongside the instruction. A date alone cannot identify two same-day corrections.
- **Owner lines win.** A `[you:]` line can be changed only in a run the owner started. Background runs can add a learned line beside it (for example, "you said X, but the last 3 times you did Y"), but can't overwrite it.
- **Size caps keep the always-loaded part small and cacheable.** `me` + `rules` + `now` + `index` stay at about 4–6k tokens; everything else loads on demand. These are the same caps the market uses: Hermes 2.2k/1.4k chars, OpenClaw 20k/60k, Claude Code 200 lines.
- **Git commit after every change.** That gives history, Undo, and "what did you change about me this week?" for free.
- **One writer per page.**
  - Triage only appends to today's journal.
  - Consider, heartbeat and dream edit pages with a compare-and-swap: a write fails if the page changed since the run read it, and the run re-reads and retries.
  - Dream works on its own git branch (Letta does this with worktrees) and merges at the end. A conflict goes to the next dream instead of being forced.
- **Why files and not a knowledge schema:** models are excellent at reading and editing text. The owner can open any page. And v4's tables (claims, observations, facets, grades) were us guessing the structure in advance. Dates that code must act on live in loops and watches (§4), not in prose. This is a return to ADR 0009's "Markdown files for memory" and ADR 0013 v1, with source tags added.

## 4. Loops and watches (structured, because code schedules them)

**Loop:** anything still open that the owner would want closed.

| Field | Example (Mistral) |
|---|---|
| `title` | Is hackathon travel reimbursed? |
| `waiting_on` | them (Mistral) · me · world |
| `why` | Decides whether the owner books the trip · `projects/mistral-hackathon.md` |
| `could_appear_in` | reply thread · event page `mistral.ai/hackathon` · Mistral announcements |
| `matters_by` | 20 Jan (booking cheaply) |
| `status` | open · resolved · dropped · snoozed until … |
| `evidence` | the sent mail; later, whatever closed it |
| `next_look` | when the heartbeat should think about it again |

- Loops are created by triage and consider runs from:
  - sent mail and the owner's messages (questions, asks, promises);
  - incoming mail (deadlines, requests to the owner);
  - chat with alongra.
- Casual remarks don't become loops. A loop needs a `why` or a `matters_by`.
- A loop is **resolved** only with evidence or the owner's word.
- A missed `matters_by` triggers reassessment. Keep overdue promises open. Drop only on explicit expiry of the opportunity, evidence that it is no longer relevant, or owner cancellation. Record the reason. Track each requested contribution separately from the overall collection and downstream job.

**Fixed point:** a dated thing the owner is committed to: an exam, a final, a trip, an appointment, a deadline someone set.
- Fields: `what`, `when`, `where`, `source`, `superseded_by`.
- Code renders the "coming up (60 days)" part of `now.md` from these rows. So when a date is corrected or forgotten, `now.md` changes at once, with no model and no stale brief (issue #9).
- A new date for the same thing **supersedes** the old row and doesn't overwrite it. It keeps both sources and says which is newer and which is more official. Tracking what replaced what explicitly is the single biggest gain in [StateMemBench](https://arxiv.org/abs/2608.19652).
- If two sources disagree (uni mail says 12 Dec, the portal 15 Dec) and neither is clearly more official, the row is marked **disputed**, and alongra says so instead of picking one.

**Watch:** a check alongra runs again later.

| Field | Example |
|---|---|
| `what` | site check `webmail.uni-saarland.de` (D1, own browser, saved login) · a mail search · a page URL |
| `every` | every 2 days · daily near `matters_by` · on a trigger |
| `for` | a loop, or a standing request ("tell me my deadlines") |
| `made_by` | owner (standing) · alongra (for a loop; ends with the loop) |
| `last_seen` | snapshot hash; the model runs only if it changed |

- alongra **creates its own watches**: a self-made schedule, as in LangChain, Dots and OpenClaw.
- The owner's "keep checking my webmail" is a standing watch with `made_by: owner`.

## 5. The engine: four kinds of run

| Run | When | Model category (§5.1) | Sees | Does |
|---|---|---|---|---|
| **Triage** | every new email, message and Notion change: after a per-thread debounce, or for Notion once a page has stopped changing for ~2 min (it sees only the diff). Bulk and promo mail is grouped, not dropped | **Quick** | cached: `me`, `now`, open-loop index (one line each); tail: the item | answers "does this touch a loop, a date in `now`, a goal, a person page?" → links it, notes it in the journal, creates a loop, or hands it to **consider** |
| **Consider** | triage escalated, or a watch saw a change | **Deep** | always-loaded notebook + the item + linked loops; pulls more with tools | works out what it means for the owner; updates loops/notebook; makes at most one offer (one line + evidence) for delivery under ADR 0018 |
| **Heartbeat** | every ~30 min while the laptop is on, and on wake (urgent first, D2) | code first; **Deep** for loops whose `next_look` is due | the loop + notebook + tools | runs due watches (model only on change); for a due loop: "where else could the answer be?" → `recall`, site check, decide; sets the next `next_look` |
| **Dream** | nightly, or idle on mains power | **Deep** | today's journal, the day's record, job traces, owner corrections, offer reactions | rewrites `now.md`; updates people/project pages; proposes procedures (§7); writes lessons; prunes stale lines; writes `dreams/<date>.md` |

### 5.1 Model categories (settings, not code)

Every AI call belongs to a category. The owner picks the model for each category on the Models page; code never names a model. This extends the Models group from ADR 0020 (orchestrator, implementer pool, watcher, Crew overrides).

| Category | Used for | Default |
|---|---|---|
| **Quick** | triage, active recall, the check in `ask`, screen moments the code can't decide (the old "watcher" role) | Haiku 5.5 |
| **Orchestrator** | talking with the owner: chat, the Brief Bar, routing work | Opus 5.5 |
| **Deep** | consider, heartbeat follow-ups, dream, learning procedures | Opus 5.5 |
| **Implementers** | doing tasks (unchanged; ADR 0020's pool) | the owner's pool |
| **Search** | embeddings and the reranker | a multilingual cloud embedding and reranker |
| **Listening** | voice-note and audio transcription | a cloud transcription model |

- Background categories (Quick, Deep, Search, Listening) use API keys, never a subscription harness (ADR 0020).
- Every trace and receipt names the model used, so the owner can compare and switch per category.

**Changes from earlier plans:**
- Quick reads eligible connector changes and settled screen segments (ADR 0025). Revisit uncertain matches when new evidence arrives, including owner replies. Sample missed items weekly within source permissions.
- **No digest cadence and no fast-path rules to tune.** Triage plus heartbeat covers both.
- **Dream gates, copied from OpenClaw because they are cheap and proven:**
  - never promote text that came from outside mail or web into `me`/`rules`;
  - reject a rewrite that drops more than 25% of a page's lines;
  - injected memory is never re-learned as new evidence.

## 6. What a chat run sees, and "never ask twice"

- **Always loaded (cached prefix):** role and tools, then `me`, `rules`, `now` and `index`.
- **Active recall:** prefetch likely evidence from the message and index. The orchestrator can search further, open sources and ignore stale suggestions. A procedure is optional experience. Its absence never blocks a new task.
- **Tools** (about 8; the Agent SDK file tools cover the notebook):
  - `recall(query)`, `open(id)` and `sql` (read-only, code mode, ADR 0022);
  - notebook read/write/edit, with path rules by run type;
  - `loop` and `watch` (create, update, close, list);
  - `site.check`;
  - `ask`;
  - `commit.request` (the gate).
- **`ask` checks memory first.** This is code, not a prompt.
  1. When any run calls `ask(question)`, the tool first runs `recall` over the notebook, the record and past turns.
  2. Return likely answers with source, scope and freshness. A fact can spare a repeat question. A prior approval cannot authorize a different job.
  3. Record answers against the exact owner turn. Apply a correction immediately to this job. Save durable instructions only at the expressed scope, superseding older instructions within that scope. Observations may inform suggestions. “This time” stays job-local.

## 7. Procedures: "this is how you do it, I can take over"

- **Sources:**
  - screen moments (app, URL, window text) over 14 days;
  - job traces (what alongra and helpers like T3 Code did);
  - the owner's edits to alongra's work;
  - explicit "Handle this next time" (ADR 0019).
- **Dream proposes a procedure** when it sees the same sequence for the same kind of thing at least twice, or once plus "next time do it like this".
- It is written in the open **Agent Skills `SKILL.md` format** (used by Anthropic, Letta and Hermes), so Claude Code, T3 Code and Crew members can load it directly.
- Its frontmatter holds the name and "when to use it". The body holds:
  - when to use it;
  - the steps;
  - pitfalls;
  - `learned from` (dates and sources).
- **Use:** the model can adapt a procedure to the current evidence and offer the outcome. A yes runs that job once.
- **Standing instructions:** only an explicit request for future behavior or acceptance of a clearly labeled recurring proposal changes the playbook or rules. Record the owner's exact turn, scope, trigger and allowed effects. Check each effect against current authority (ADR 0031).
- Watching the owner do it once ([#1](https://github.com/indkhan/alongra/issues/1)) and agents improving themselves ([#3](https://github.com/indkhan/alongra/issues/3)) are later steps on this same mechanism.

## 8. The owner's five moments, walked through

1. **Mistral.**
   - Triage on the sent mail creates loop "Travel reimbursed?" (`waiting_on: Mistral`, `why: booking`, `could_appear_in: thread + event page`).
   - Two days pass with no reply. The heartbeat finds the loop due and runs `recall`, then a site check of the event page. The page now says travel isn't covered.
   - Consider reads `me.md` ("bachelor's student [src:…]") and notices the event targets master's students.
   - Offer: "Mistral's page says travel isn't covered, and the event is for master's students. Confirm before you book?" The loop stays open on the unanswered part.
2. **Monio Voice Lab.**
   - I ask multiple people for recordings. A ten-minute audio file arrives with a vague caption or none. It might come through someone else.
   - The model checks what I asked for, replies, other plausible projects, the file and current T3 work. My later thanks can disambiguate it. Reconsider the same candidate without creating a duplicate offer.
   - If supported, link this contribution to the right request. Keep other outstanding requests open. Offer implementation in the exact project, preserving the original audio. Track receipt of the file separately from verified completion of the work.
3. **"Keep checking my webmail."**
   - This makes a standing watch: a site check every 2 days, with the model running only on change.
   - New deadline mails become loops, and `now.md` gains their dates.
   - Delivery follows ADR 0018: at the source, a tap only when sure, and the rest waits in the day-start line.
4. **Final vs Metz.**
   - `now.md` holds "13 Jan, Businessplan School final, Saarbrücken [src:…]" The final is a fixed-point row: triage made it the day the mail arrived, and code renders the next 60 days of rows into `now.md`, whatever source each came from.
   - When the owner discusses Metz on 13 January, every run already sees that line. Code also checks for overlapping dates between a new plan and fixed points.
   - So the clash comes up *in the first answer*, not as a later correction.
5. **Learning and taking over.** §7. "Gets better weekly" is measurable:
   - fewer `ask`s that had a recorded answer;
   - fewer of the owner's corrections repeated;
   - procedures accepted;
   - "you should have told me" misses (each one goes to `lessons.md` and becomes a replay case).

## 9. What code guarantees (issue #11: invariants only)

1. **Owner authority.**
   - `rules.md`, grants and trust change only in runs the owner started, through the owner's words or acceptance.
   - Background runs get those paths read-only, enforced by tool permissions and Agent SDK hooks, not by the prompt.
   - Background runs that read outside text can't write `me.md` either.
2. **True records.**
   - Only connectors, the sensor and the executor write the record.
   - Notebook lines need valid source tags.
   - Owner lines can't be overwritten by learned ones.
3. **Authorized effects.** Sends, payments and deletes go through the gate with trust and dedupe (ADR 0004/0005). Taking over a procedure is no exception.
4. **Attention.** Delivery follows ADR 0018/0006 with Windows quiet. The emergency lane is unchanged.
5. **Forget reaches everything.**
   - Immediately suppress reads, replay and reimport using a minimal keyed identifier for the selected item across revisions. Invalidate pending context, writes and stale dream merges. Check deletion state again at publication.
   - Remove affected records, indexes, extracts, raw copies, traces, receipts, loop evidence, Git history and Alongra-managed connector caches. Purge unreferenced blobs. Rebuild mixed summaries only from surviving sources. Reassess loops that lose their evidence.
   - Apply current suppressions before making a restored backup searchable. If the current suppression history cannot be verified, hold the restore for review. Track offline backup cleanup as pending. Report any copies outside Alongra's control separately, including original services.
   - Test [#9](https://github.com/indkhan/alongra/issues/9) through restart, resync, a stale writer and restore. Test the same paths for expired screen excerpts and screenshots.

Everything else is coaching and must earn its place in traces. That includes recipes, a review step after every action, and fixed investigation steps.

## 10. Dropped from v4, and why

| v4 | Now | Why |
|---|---|---|
| Claims, observations, grades and bi-temporal tables | Notebook lines with source tags and plain "was X until 3 Dec; now Y" | Model-native, readable; supersession stays explicit in the text, and git keeps history |
| 10 loop states × 9 facets, recipes, typed links | 4 statuses plus `why`, `could_appear_in` and `matters_by` | The model reasons about the kind; code only schedules |
| Per-datum taint, entailment check | Per-run write permissions plus source-tag validation | The same protection for rules and records, far less machinery. Add more only if poisoning shows up in tests |
| Digest sweep, fast-path rules, pre-ranker | Cheap triage on every item | Fewer silent misses, nothing to tune |
| 25 `memory.*` tools | About 8 tools plus ordinary file tools | Narrow tools become a ceiling (unhobbling) |
| Bi-temporal claims for every entity | Structured rows only for **fixed points** (dates); everything else is prose | Code acts on dates (clashes, `now.md`, Forget); text is enough for the rest |
| Night consolidation as a janitor | Dream that *learns*: Now page, people, procedures, lessons | This is where "gets better weekly" happens |

**Kept from v4 and earlier:**
- the full local record (every revision);
- hybrid search;
- evidence written only by code;
- loops and follow-up (the Dot test);
- people pages;
- the gate and trust;
- Forget reaching everything;
- site checks (D1), laptop always on (D2), laptop-only delivery (D3), screen only (D4), source = item plus tied places (D5);
- no spend cap; spend is shown on the Models page.

## 11. Build order (rough v1; each step is used for real before the next)

| Step | Build | Proves |
|---|---|---|
| **1** | Gmail + Calendar + Notion sync, including sent mail · record + search · notebook (`me`, `rules`, `now`, `index`, journal), seeded from the record and one onboarding talk · chat with active recall · `ask` that checks first · Forget + test #9 | "What did Weber say about the deadline?"; never asks twice |
| **2** | Read-only wacli, Listening, Wispr, loops, triage, heartbeat, watches and site checks | Mistral, webmail watch, Monio contributions |
| **3** | Dream: Now page, people/projects pages, lessons · fixed points and date-clash check | Final vs Metz; better every week |
| **4** | Procedures from existing screen and job traces, take-over offers and Crew | Repeat a handoff with less explanation |

**Update (2026-12-10):** step 2 uses the `wacli` connector (ADR 0027) instead of WhatsApp Web, and adds meetings via Wispr Flow (ADR 0028). Screen moments reach the record from M1, and Quick reads every segment from M4 (ADR 0025); step 4 keeps procedures and take-over. The merged order is spec §18.

**Memory is built together with the whole application, not as a separate project.** These steps set the order in which memory parts are tested inside the app build (spec §18). **All four steps get built, and the whole draft runs at the end, loops included.** The order only decides what is tested first. Each step is used and checked before the next one starts.

**How we check each step:**
- Start replay in M2 with the [Monio cases](../../handoff-cases.json), a corrected deadline, same-name contacts, bilingual and multi-source questions, local-only and forgotten items. Score the final answer and cited revisions, missed evidence, repeat questions and incorrect actions. Expand from actual misses at M5.
- Every run writes a trace: what was loaded, what was recalled, what it decided and why.
- The owner uses it for a week. Claude reads the traces and the misses, finds the *first* stage that failed (stored → found → loaded → used → right; issue #10's test), and fixes only that.
- A small replay set of the owner's real moments grows with every miss.

## 12. Rough cost (to check in step 1–2, not a limit)

| Item | Estimate |
|---|---|
| Triage of every email, message and Notion change (the owner gets few emails) | well under $0.10 a day on Haiku 5.5 |
| Consider, about 10 runs a day | ≈ $1–2 a day on Opus 5.5, about half that on Sonnet 5.5 |
| Heartbeat follow-ups and dream | ≈ $0.5–1 a day |
| **Total** | roughly **$1.5–3 a day**, shown on the Models page; no cap (owner decision) |

## 13. The owner's picks (2026-12-10)

1. **Notebook as Markdown pages with source tags:** yes.
2. **The Quick model reads every email, message and Notion change:** yes. Screen stays code-first.
3. **Models are settings per category** (§5.1). The default for Deep and Orchestrator is Opus 5.5; for Quick it is Haiku 5.5.
4. **WhatsApp moves to step 2.** All four steps are built, each tested before the next, until the whole draft runs.

Recorded in ADR 0023 (supersedes 0013) and ADR 0024 (amends 0020). PLAN.md v4 is now history.

## Sources

**Market:**
- [OpenClaw memory](https://docs.openclaw.ai/concepts/memory), [dreaming](https://docs.openclaw.ai/concepts/dreaming), [active memory](https://docs.openclaw.ai/concepts/active-memory)
- [Hermes memory](https://hermesagent.com/docs/user-guide/features/memory), [skills](https://hermesagent.com/docs/user-guide/features/skills)
- [Letta MemFS](https://docs.letta.com/concepts/memfs), [Letta memory](https://docs.letta.com/configuration/memory)
- [Meta Muse research](https://research.meta.ai/blog/specialized-models-for-muse-and-metaai)
- [OpenAI dots](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot)
- [Grok Bots](https://docs.grok.com/grok-bot/bots)
- [LangChain persistent agents](https://www.langchain.com/blog/building-persistent-agents)

**Research and engineering:**
- [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/)
- [Graphiti PR 2025](https://github.com/getzep/graphiti/pull/2025)
- [2603.02473](https://arxiv.org/abs/2603.02473)
- [StateMemBench](https://arxiv.org/abs/2608.19652)
- [LeanMem](https://arxiv.org/abs/2608.03463)

# alongra memory: the plan (v4, 2026-12-07)

> **History.** Replaced on 2026-12-10 by the build draft [memory-v1-draft.md](memory-v1-draft.md) and ADR [0023](../../adr/0023-memory-record-notebook-loops.md). The decisions in [v4-decisions/ANSWERS.md](v4-decisions/ANSWERS.md) still stand.

This file is the single current plan. v4 reworks v3 after Neon's adversarial review ([neon-review](v3-review/neon-review.md), [my response](v3-review/RESPONSE.md)). Earlier inputs:
- council 2 ([RESULT](council-2/RESULT.md), [BIG-PICTURE](council-2/BIG-PICTURE.md));
- the Opus v2 plan ([opus-plan](v2-plan/opus-plan.md));
- the market checks ([x-moments](v2-plan/x-moments.md), [market-context](v2-plan/market-context.md));
- Sol's review ([sol-review](v2-plan/sol-review.md)).

Explainer with diagrams: [memory-system.html](memory-system.html). Open picks: [memory-decisions.html](memory-decisions.html).

## 1. In one paragraph

alongra keeps **one local database** of everything the owner's sources say: Gmail, university mail, Calendar, Notion, WhatsApp, attachments, bank exports, watched pages and its own thread. It also keeps **claims** about every person, place and thing, with dates, and a live set of **open loops** (questions, promises, plans, deadlines, money, expiries, goals), each with its evidence, its owner and what depends on it.

Changes come in. Cheap code filters them, a fast path handles the few that are urgent, and a **digest sweep** every few hours shows a strong model everything else together. The model investigates with memory tools, decides what matters and whether to say it, and alongra delivers it within the owner's settings: at the source, as a rare tap, or in the day-start line. In chat, the model starts with a small cached core and **pulls** what it needs. Agents work in their own folders on a shared job record. Code keeps four guarantees and otherwise leaves the model free.

## 2. The principle: the model is the ceiling, code keeps four guarantees

The model decides what to read, how to investigate, what matters, what to say, which tools and models to use, when to create watches and how to word things. It can ask for wider access. Code never limits reasoning or workflow. Code keeps only four guarantees, because no model can keep them for itself.

| Guarantee | What code does | Why a smarter model doesn't remove the need |
|---|---|---|
| **1. Owner authority** | Only the owner's words, the owner's acceptance, or a grant the owner gave earlier can create rules, permissions or settings. **Taint tracking:** anything a run produces after reading outside text (mail, web, other people) is marked *derived-from-untrusted*, and the mark survives notes, summaries and loops. Tainted things can inform a decision but never authorize one. A rule proposal shows its lineage. | Memory poisoning needs one successful write, and in tests it worked about 50 % of the time (MPBench). A rule a stranger plants keeps steering every later job after the email is gone. |
| **2. True records** | **Evidence is written only by connectors and the executor** (raw bytes, hash, fetch time, revision). Models write *observations* that cite evidence. The From: line and citations come from spans actually opened, located by quote + hash. **An entailment check** confirms each claim in a tap, a send or a fact about the owner is supported by its span. Corrections and Forget spread through every derived thing along a recorded dependency graph. | A model can't prove what it read, and an opened span isn't proof it supports the claim. Without this, "never lie about sources" and "correct once" are only hopes. |
| **3. Authorized effects** | Sends, payments, bookings, deletions **and outbound requests** go through the executor (ADR 0004). It checks the agent's trust (ADR 0005), the exact recipient and effect, and freshness at dispatch. Narrow standing grants are allowed ("weekly status mail to Lena, this format"). In a tainted run, a URL must come from evidence, the owner or search results, never be built from private data. | Undo can't recall an email, and a query string can leak a bank balance. |
| **4. Owner attention and stop** | Quiet hours, calls and fullscreen, budgets, expiry, duplicates, a spend cap and "stop" are enforced at delivery and at run start. The values are the owner's settings (§11). | An explicit choice by the owner beats a model that thinks it knows better. |

When something hits a guarantee, the model gets a precise reason and a way forward: ask the owner, draft instead, or request a grant. It never fails silently.

**Boundary, said plainly:** guarantee 3 covers what goes through the executor. A Crew agent given the **host terminal** acts as the owner, outside these checks. That takes an explicit owner grant, and Crew otherwise runs in sandboxed environments.

## 3. The big picture

```
SOURCES ──sync──► ONE DATABASE ──derive──► INDEX (words + vectors)
Gmail, uni mail,   evidence (every revision,   rebuildable, filtered by
Cal, Notion, WA,   blobs by hash) · claims     tombstones at query time
attachments,       (bi-temporal) · loops ·
bank folder,       people · thread · rules ·
pages, screen      settings · runs
        │
        ▼
   CHANGE ENGINE: filters ─► fast path (urgent, linked) ─┐
                         └─► digest sweep (every 2–4 h) ─┴─► CONSIDER RUN (strong model + memory.* tools)
                                                                   │
                         OWNER ◄── DELIVERY (settings enforced) ◄──┘
                     reactions ─► history and replay
```

## 4. Substrate

- **One canonical SQLite database** (WAL, a single writer) holds evidence metadata, claims, loops, people, the thread, rules, settings, runs and the dependency graph. Foreign keys and Forget are atomic.
- **Blobs** (attachments, page snapshots, audio) are content-addressed files beside it.
- **The index is derived:** FTS5 with a German-aware tokenizer (umlaut folding ae/oe/ue/ss, compound splitting), plus vectors in `sqlite-vec`. It may lag the database. Results are filtered against tombstones at query time, and it can be rebuilt at any time.
- **Encryption:** BitLocker on the device. No app-layer encryption unless it covers *everything*, because the index holds every word. Off-device backups are always encrypted (pick D10).
- **The mirror** keeps every revision of every connector item, plus page snapshots, transcripts and 90 days of screen text. Backfill runs in its own queue and never delays live changes.
- **Attachments from day 1:** MIME parsing (`postal-mime`), PDF/DOCX/XLSX to text (`MarkItDown`, `Docling` for hard layouts), OCR for scans, transcription for voice notes.
- **Search:** two lanes, German-aware BM25 and **contextual embeddings**, fused by reciprocal rank, then a reranker. Each embedding covers the latest revision of a chunk plus a header (who, where, when), with quoted history stripped. Time, people and counting go through **read-only SQL in code mode** (ADR 0022), not extra lanes. The synthetic 97 % hit@3 (38 queries, 203 documents) is only a starting point. It has to be re-run on the owner's real data with the DE/EN suite.
- **The thread:** raw turns kept forever, one level of dated **observations** (each citing turn IDs), and **checkpoints** per job and topic. Longer summaries are computed only when asked.
- **People:** Google Contacts import, E.164 phone numbers, and role addresses (info@, noreply@) never merged. Exact keys merge automatically. Likely matches become **soft `possible_same_as` links** that search uses at once and the owner confirms with one click.

## 5. Knowledge and who may write it

| Kind | Examples | Who may write it | Takes effect |
|---|---|---|---|
| **Evidence** | items, revisions, spans, snapshots, receipts | **connectors and the executor only** | at once |
| **Observations** | "Lena said she'll send the slides" | any model, citing evidence; tainted if it read outside text | at once |
| **Claims** about any entity | the owner's degree, Lena's holiday, the landlord's address, the contract's notice period | stated by the owner or in their own writing → *stated*; seen in a source → *observed*; deduced → *inferred*. Each claim has **valid from/to** and **observed/superseded**. | at once. Inferred and tainted claims can support suggestions, never a rule or a commitment |
| **Loops** | see §8 | any model (tentative), extraction | at once; *resolved* needs evidence that meets its close rule, or the owner's word |
| **Rules and settings** | "never night buses", quiet hours, trust grants | **only the owner's words or acceptance** | at once, with "Saved · Undo" |
| **Style** | greetings, tone, sign-offs, per recipient, relationship, channel and language | learned from the owner's edits, decays when unused | at once; reversible |
| **Agent notes** | lessons, failures, reusable answers | the agent, in its own folder | at once; tidied in the background |
| **Views** | Now, person and project pages, briefs, "What alongra knows" | generated from the above | rebuilt when what they depend on changes. The owner's edits to a view go back as owner-authored corrections |

**Admission keeps notes clean, so nothing has to block later:**
- An agent writes a note only when it changes the next step, records a failure worth avoiding, or answers a reusable question.
- Durable notes need a scope and evidence.
- Notes are deduplicated by claim, entity and scope, checking meaning and not just wording.
- Notes are archived when superseded or expired, never because they're rarely read.
- A generated note can't count as evidence for another generated note.

## 6. The change engine

1. **Intake.** New or changed items, page changes, timers, silence (only with proven coverage), the screen. Each thread is debounced (mail 30 s, WhatsApp 60–120 s, Notion 120 s), so a burst becomes one change.
2. **Filters (code, free).**
   - Hard keys match a change to loops and watches: thread, sender, booking number, entity, timers.
   - Bulk, list and promotion headers, muted groups and unchanged revisions drop out.
   - Every drop keeps a short decision trace for replay.
3. **Fast path, for the few that can't wait.** A change goes straight to a consider run only if it:
   - links to an open loop with a near point of no return;
   - comes from an allow-listed person in a 1:1 chat;
   - matches an explicit watch the owner marked urgent;
   - or is a live travel or deadline change.
4. **Digest sweep, for everything else.** Every 2–4 hours (setting, D12), plus end of day, one **cached** strong-model run sees the whole batch. Seeing things together finds cross-source links that single events miss, and costs a fraction. A cheap model may pre-rank very large batches. A sample of low-ranked items always goes in, so no class of events can quietly disappear.
5. **Consider run (strong model + tools).** It investigates and returns:
   - the change;
   - what it means for the owner;
   - the supporting spans;
   - its uncertainty;
   - a **one-line offer pointer**;
   - the best surface, or "defer until …".

   No fixed formula has a veto. Drafts are written only when the owner hovers, opens or taps.
6. **Delivery.** Code applies guarantee 4 and ADR 0018. After the laptop wakes, items are reconciled per item, urgent first. A time-critical item whose source can't be checked says "offline · last checked 6 h ago" rather than going quiet.
7. **Reactions** (used, ignored, dismissed, wrong, did it myself) go into the next consider run as history. **Seen ≠ ignored:** an item counts as ignored only if the owner was present (ADR 0006); otherwise it's *unseen*.

**Unattended runs** have a default ceiling of steps and cost (a setting, not a code cap). On reaching it, the run pauses and logs where it stopped. A **monthly spend cap** (setting, D13) warns at 80 % and moves non-urgent work to the next digest when hit.

## 7. What each run sees

Context has **three zones**, so prompt caching works:
1. **Cached prefix (about 2k tokens, changes rarely):** the role, tool definitions, the core profile and the owner's global rules.
2. **Semi-static zone:** today's date, settings in effect, the open-loop index, coverage gaps.
3. **Volatile tail:** exact time, corrections from this session (they reach the next step at once without breaking the cache), pushed evidence, and the message.

| Run | Pushed into the tail | Pulled with tools |
|---|---|---|
| **Chat** (thread, Alt+Space, Brief Bar) | the message, the active exchange word for word, the topic checkpoint after compaction, anything selected. A few prefetched hits only for a lookup, a named entity or an unclear reference. | older wording, decisions, claims, calendar, sources, SQL |
| **Proactive** (fast path, digest, Crew discovery) | the trigger and why now · changed spans with before/after · the linked loop and what waits on it · relevant dated claims · what was already said and when · expiry · coverage gaps | snapshots, linked loops, conflicts, fresh copies, search elsewhere, the original chat turn |
| **At the source** (owner is working) | the exact item from the **browser extension** or UI Automation, the selection or a small visible slice, linked loops, the prepared pointer, what happened to the last offer here | the thread or entity, recent corrections. A window title can suggest a search; it never establishes identity. |
| **Long job** | objective, finish condition, last checkpoint, open blocker, next step. Shown again after compaction, a goal change or a milestone. | the plan and notes |

**Tools (`memory.*`, one API for the orchestrator, Crew and external helpers; each caller gets the subset its grants allow):**
- **Find:** `search`, `sql` (read-only), `open(ref, revision, span, window_tokens)` (batched), `outline`, `diff`, `related`, `history`, `calendar.query`, `people.search`.
- **Loops:** `loops.list`, `loop.create`, `loop.update`, `loop.merge`, `loop.split`, `loop.link`.
- **Watches:** `watch.upsert`, `watch.list`, `watch.pause`, `watch.delete`.
- **Claims and people:** `observe`, `facts.list`, `facts.correct`, `people.propose_merge`.
- **Media:** `attachment.read`, `transcribe`.
- **Status and authority:** `coverage.status`, `propose_rule`, `forget`.

Writes carry the expected revision. A conflict returns the current one.

## 8. Loops

- **Facets, not one kind.** A loop is described by any mix of: question, my promise, their promise, plan, deadline, money, expiry, goal, person event. A rent payment can be money, a deadline and my promise at once.
- **States:** *my turn · their turn · blocked · snoozed · recurring · likely resolved · resolved · dismissed · expired · superseded*.
- **Closing:**
  - The model can always propose a closure, with its evidence.
  - *Resolved* needs evidence that meets the loop's close rule, or the owner's word.
  - A loop reopens only if its own closing evidence is corrected or withdrawn.
- **Threshold:** casual remarks ("we should grab coffee") stay below it and fade unless they come up again.
- **Links:** typed (blocks, part of, same as, follows from). A deadline **back-schedules** its prerequisites by lead time: the visa appointment needs the Attest, and the Attest needs two weeks.
- **One writer per loop** at a time.
- **Absence** ("they never answered") counts only where coverage is proven.
- **Recipes:** each facet has one. It says how the facet is spotted, what closes it, and a default watch plan the model can change.

## 9. Agents (Crew)

```
crew/<id>/
  agent.toml     mission, triggers, grants (with scope and TTL), trust   (owner-controlled, git-versioned, validated)
  rules.md       the owner's rules for this agent                          (owner-controlled)
  playbook.md    approved procedures + a table of contents of examples
  notes/         agent-written lessons
  jobs/<job>/    plan, checkpoint, drafts, artifacts (views of the job record)
```

- **Policy files are canonical on disk.** **Runtime state** (job status, approvals, receipts, loops) is canonical in the database, and the job folder shows generated views of it. There is one job record per job (ADR 0019). Pill chat and @agent attach to it.
- The root loads a table of contents. Playbooks and notes are read on demand.
- **Read access:** scoped grants set when the agent is created, widened with one click (pick D11).
- **Grants and rules sit outside the agent's writable folder**, so an agent can't rewrite its own authority. Helper grants (T3, Claude Code, Codex) are short-lived and scoped.
- **Rehearsal** (ADR 0019) is kept: a new agent shows what it would have done on recent data before it acts.
- A playbook change the agent proposes becomes binding once the owner accepts it.

## 10. Learning

- **Style:** learned from each edit straight away, scoped and reversible.
- **Rules:** one clear instruction from the owner, or the owner accepting a proposal. A declined proposal has a cooldown.
- **Reactions:** passed to the consider run as history ("you ignored 2 of the last 3 Mistral-type answers"). The owner's settings always win.
- **Misses:** "you should have told me" goes into a miss log with its cause (not spotted, not watched, filtered, deferred) and becomes a replay case.
- **Night consolidation:** merges notes, refreshes views, retires expired claims, and flags real conflicts to the owner.
- **Judge:** one consider run by default. Replay compares it with "investigator + short decider" and keeps whichever scores better.

## 11. Settings (defaults the owner can change by saying so, on the Settings page, or on the moment itself)

- **Taps:** 3 discretionary a day (D2), at most one per *material change* to a loop, with a cooldown.
- **Emergency lane:** separate from the tap budget. Used for an imminent point of no return (a train cancelled in 40 minutes, a cut-off tonight).
- **Urgency** means lead time to the point of no return, not the clock.
- **Quiet:** 22:00–08:00, Do not disturb, calls and fullscreen. Weekends allow the emergency lane and travel. Focus, exam and vacation modes pause everything but the emergency lane. "Leave me alone" snoozes.
- **Day-start line:** at first unlock, 0–3 items, hidden when empty (D1).
- **Mentioning again:** only with new evidence, unless the owner asks for repeats.
- **New kinds of moment** start at the source. Kinds that have no source to reopen are calibrated through the day-start line. The owner can widen any kind at once.
- **Health logistics** (Attest, appointments, prescriptions) are on. Inferring feelings and health is off.
- **The owner's patterns:** schedule maths only ("3 exams, 4 days, 16 h booked"), shown when a dated plan is at risk.
- **Exclusions:** people, chats and labels never read or never mentioned.
- **Spend:** monthly cap with an alert (D13). Unattended run ceiling.
- **What's watched:** loop pages, standing watches and goal scouts (D4).

None of these are code limits on the model. They're the owner's choices, enforced under guarantee 4.

## 12. Evaluation

| Measure | Target |
|---|---|
| Tap precision (owner glad it came) | ≥ 80–85 % |
| At-the-source use rate | ≥ 55–65 % |
| False source claims | 0 |
| Alt+Space recall, p95 | < 300 ms |
| Chat first token | < 1.5 s |
| Monthly model cost | at or under the owner's cap (D13) |

- **Proactive replay:** real months of the owner's data with a simulated clock and connector outages. It runs closed-loop: earlier offers and reactions change later runs. Private synthetic events are injected so hindsight can't leak.
- **Benchmarks:** AgentDojo (injection), LongMemEval (long memory), and an owner-specific DE/EN suite (umlauts, compounds, mixed-language threads).
- **The cheap pre-ranker** is checked against "everything to the strong model" on a held-out sample.
- **Release gates** look at regressions on replay. They don't block runtime. A broken route falls back to source-only or states its coverage gap, and chat keeps working.
- **Monitoring:** connector outages and coverage gaps are visible on demand.

## 13. Build order (vertical slices, each proving target moments)

1. **Gmail + Calendar + attachments → one database → search + chat + loops (questions, promises, deadlines) → day-start line.** Proves: "what did Prof. Weber say about the deadline", the Attest buried in a PDF, the promise you forgot. Includes the four guarantees, the three-zone context and replay on one real month.
2. **Always-on host + phone push (ntfy) + watches and page snapshots + the digest sweep and fast path.** Proves: the Mistral page changed overnight, the appointment slot opened, the DB strike on Saturday.
3. **Browser extension + at-the-source offers + Notion + university mail.** Proves: the reminder appears when you open Lena's thread; the grant letter when you open Prof. Weber's chat.
4. **WhatsApp + voice notes + people (Contacts, soft merges) + claims about others.** Proves: "Lena's away until the 14th", the promise made in a voice note.
5. **Bank folder + money and expiry facets + back-scheduling.** Proves: the Deutschlandticket double charge, the semester fee proof, the visa chain.
6. **Crew workspaces, job records, rehearsal, goal scouts (arXiv/OpenAlex, jobs), helper grants.**

## 14. What changed from v3

- **One database** instead of three stores plus a vector file. The index is derived and lags safely.
- **Five search lanes → two lanes + SQL.** The thread pyramid became raw turns + observations + checkpoints.
- **Evidence is written only by connectors and the executor.** Taint tracking, an entailment check and outbound-request control make guarantees 1–3 real.
- **"Anything new → strong model" is replaced** by filters, a fast path and a digest sweep, with run ceilings and a spend cap.
- **Owner-only timeless facts became bi-temporal claims about any entity.** People get soft merges and Contacts.
- **Loops have facets and richer states,** typed links and back-scheduling.
- **New sources:** attachments, university mail, a bank folder, live DB status, arXiv/OpenAlex, a paper-mail scan folder.
- **The always-on host and phone push move from step 6 to step 2.** The build order is vertical slices.
- **Settings** gained an emergency lane, lead-time urgency, modes, exclusions and a spend cap. Seen ≠ ignored.
- **Crew** got scoped grants, rehearsal back, and canonical files vs canonical state.
- **ADRs to amend or supersede after the picks:**
  - 0013 (memory: superseded);
  - 0018 (day-start line, emergency lane);
  - 0008 (browser extension);
  - 0017 (taint, outbound requests);
  - 0019 (grants with scope and TTL);
  - 0020 (digest sweep and spend cap);
  - 0022 (SQL tool);
  - 0006 (seen ≠ ignored).

## 15. Open picks

D1–D13 on the decisions page. New in v4:
- **D12:** digest cadence.
- **D13:** monthly spend cap.
- **D14:** browser extension.
- **D15:** which new sources to connect.

Changed recommendations:
- **D5:** bank via a CSV/CAMT folder.
- **D10:** BitLocker instead of app-layer encryption.
- **D11:** scoped Crew grants.

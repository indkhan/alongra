# alongra memory: what we want to build, and our proposed solution

## Product
alongra is a Windows desktop AI co-worker built for **one person, its owner**. The owner is a student in Germany: a thesis, a job search, a seminar, a landlord, family on WhatsApp, Deutsche Bahn trains, and Notion as their second brain. Their main apps are Gmail, Google Calendar, Notion and WhatsApp.
- The UI is a small floating **pill**. Everything grows out of it: offers at the source, rare taps, the Brief Bar (a hand-off box), Alt+Space search and an approval card.
- An **orchestrator** model runs one never-ending thread with the owner. **Crew** members are long-running agents (for example a job scout). External coding agents (T3, Claude Code) can also be called.
- **Privacy and GDPR are not constraints**, because the product is only for its owner. Engineering size is not a constraint either. Models are cloud LLMs, chosen per task.

## What memory must do
1. **Know everything** about the owner's life across their apps, and never make them re-explain.
2. **Keep track of everything still open** (questions, promises both ways, plans, deadlines, money, expiries, goals, things people told them) and **follow up on its own**.
   - **Reference moment:** the owner emailed Mistral asking whether hackathon travel was reimbursed. Mistral never replied. Two days later the event page said it wasn't, and that the event was for master's students. The assistant told the owner unprompted, with what that meant for them.
   - **Other target moments:**
     - paying twice for the Deutschlandticket (the semester fee already includes it);
     - an unclaimed DB delay refund;
     - a residence-permit renewal that needs an enrolment certificate, which needs the semester fee paid first;
     - registered for 2 exams but studying for 3;
     - a travel grant that needs the supervisor's letter before he leaves;
     - a train strike hitting a booking;
     - cancelling a hotel before free cancellation ends;
     - a new paper beating the thesis baseline;
     - a promised introduction, at the natural moment.
3. **Find anything exactly**, years later, across apps and in German and English.
4. **Be useful without nagging**, and never claim a source it didn't use.
5. **The model's capability should be the limit, not our harness or code.**

---

# Proposed solution

## 1. In one paragraph

alongra keeps a **full local copy** of Gmail, Calendar, Notion, WhatsApp, watched pages and its own thread. On top of that copy it keeps a **live set of open loops**: questions, promises, plans, deadlines, money, expiries, goals and person events, each with its evidence and what depends on it. Cheap matching notices when something relevant changes and **pushes** that change to a strong model. The model investigates with memory tools, decides what it means and whether it's worth saying, and alongra delivers it within the owner's settings. In chat, the model starts small and **pulls** what it needs. Agents work in their own folders on a shared job record.

## 2. The principle: the model is the ceiling, code keeps four guarantees

The model decides what to read, how to investigate, what matters, what to say, which tools and models to use, when to create watches and how to word things. It can ask for wider access. Code never limits reasoning or workflow. Code keeps only four guarantees, because no model can keep them for itself.

| Guarantee | What code does | Why a smarter model doesn't remove the need |
|---|---|---|
| **1. Owner authority** | Only the owner's own words or acceptance, or a grant the owner gave earlier, can create standing rules, permissions or settings. Text from mail, web pages and other people stays evidence, even after summaries. | Memory poisoning needs one successful write, and in tests it worked about 50 % of the time. A rule planted by a stranger keeps steering every future job after the email is gone. This protects the owner's control; it doesn't cap the model. |
| **2. Evidence and state integrity** | Source IDs, spans, revisions and dependencies are stored by code. The From: line and citations are rendered from the spans actually opened. Corrections and Forget spread through every derived thing. | A model can't prove what it read. Without this, "correct once" and "never lie about sources" are only hopes. |
| **3. Authorized effects** | Sends, payments, bookings and deletions go through the executor (ADR 0004). It checks the agent's trust (ADR 0005), the exact recipient and effect, and freshness at dispatch. Narrow standing grants are allowed ("weekly status mail to Lena, this format"). A free-form send shaped by outside text shows the exact effect for approval. | Undo can't recall an email or un-miss a deadline. |
| **4. Owner attention and stop** | Quiet hours, calls and fullscreen, budgets, expiry, duplicates and "stop" are enforced at delivery. Values come from settings the owner controls (defaults below). | An explicit choice by the owner beats a model that thinks it knows better. |

When something hits one of these, the model gets a precise reason and a way forward (ask the owner, draft instead, request a grant). It never fails silently.

## 3. The big picture

```
SOURCES ─sync─► LOCAL COPY ─index─► KNOWLEDGE ◄─tools─► MODEL RUNS ─► DELIVERY ─► OWNER
Gmail, Cal,      mirror (every       loops + links       chat (pull)      settings      reactions
Notion, WA,      version) + index    facts (graded)      proactive        enforced      ──► learning
pages, thread,   (5 lanes)           rules (owner only)  (push, then
screen                               people/project      pull)
                                     views, agent
                                     workspaces
              WATCHER CASCADE: hard keys → cheap rank → strong model, on every change
```

## 4. Substrate

- **Three SQLite stores.** The core and the archive are encrypted and backed up daily. The index can be rebuilt (whether to encrypt it is open: O10).
- **The mirror** keeps every revision of every connector item, plus page snapshots, transcripts and 90 days of screen text.
- **Search** runs five lanes: exact words (FTS5), trigram, dense vectors (cloud embeddings in a USearch file), time, and people/links. Weighted fusion, then a reranker, then the citation lock. On the synthetic test this got 97 % hit@3 (38 queries, 203 documents). Answers with several parts were weaker. It has to be re-run at scale on the owner's real data.
- **The thread** is kept forever in a four-level pyramid. Nothing is deleted.
- **People** are merged only on a hard key (an exact email or phone number).

## 5. Knowledge and who may write it

| Kind | Examples | Who may write it | Takes effect |
|---|---|---|---|
| **Evidence** | items, spans, page snapshots | connectors, watchers, any model | at once |
| **Loops** | question, promises, plan, deadline, money, expiry, goal, person event | any model (tentative), extraction | at once; *resolved* needs evidence that meets the close rule, or the owner (§8) |
| **Facts about the owner** | degree, city, home station, preferences | said by the owner or in the owner's own writing → *stated* / *authored*; anything else → *noticed* / *inferred*, with an expiry | at once. Noticed and inferred facts can support suggestions and cited conclusions, never a rule or a commitment |
| **Standing rules and settings** | "never night buses", quiet hours, trust grants | **only the owner's words or acceptance** (guarantee 1) | at once, with "Saved · Undo" |
| **Style** | greetings, tone, sign-offs | learned from the owner's edits | at once; reversible |
| **Agent notes** | lessons, failures, reusable answers | the agent, in its own folder | at once; tidied in the background |
| **Views** | Now, person and project pages, briefs | computed from the above | rebuilt when what they depend on changes |

**Admission keeps notes clean, so nothing has to block later.**
- An agent writes a note only when it changes the next step, records a failure worth avoiding, or answers a reusable question.
- Durable notes need a scope and evidence.
- Notes are deduplicated by claim, entity and scope, ranked by how often they're reused, and archived when cold.
- A generated note can't count as evidence for another generated note.

## 6. The engine

1. **Signals:** a new or changed item, a page change, time, silence (only with proven coverage), the screen.
2. **Watcher cascade:**
   - Hard keys first: thread ID, sender, booking number, entity, timers, explicit watches.
   - Repeats are merged and unchanged versions skipped.
   - A cheap model ranks ambiguous candidates.
   - High stakes, a linked deadline or something new goes straight to the strong model.
   - Low-ranked items are sampled into replay and batch scouting, so no whole class of events can quietly disappear.
3. **One strong "consider" run with tools.** It replaces separate meaning-check and judge steps. The model gets the pushed evidence and investigates. It returns:
   - the change;
   - what it means for the owner;
   - the supporting spans;
   - its uncertainty;
   - the best surface, or "defer until …".

   No fixed formula has a veto.
4. **Delivery:** code applies guarantee 4 and ADR 0018 (at the source, rare taps, no duplicates). Offers are prepared ahead, so they're ready the moment the owner opens the source. After the laptop wakes, changed sources are reconciled before anything is shown.
5. **Reactions** (used, ignored, dismissed, wrong, did it myself) feed back into the next consider run as history. They aren't a hidden score.

## 7. What each run sees

**Core, always (start with about 500–1,000 tokens, then tune by evaluation):** the role, the standing owner rules that apply, and a compact map of the tools. Time, time zone, effective settings and coverage gaps travel as metadata. A correction reaches the next step at once; it doesn't wait for the cache.

| Run | Pushed in the first call | Pulled with tools |
|---|---|---|
| **Chat** (thread, Alt+Space, Brief Bar) | the message, the active exchange word for word, a short thread checkpoint after compaction, anything the owner selected. A few prefetched hits only for a lookup, a named entity or an unclear reference. A greeting gets no archive hits. | older wording, decisions, facts, calendar, sources |
| **Proactive** (watcher, night shift, Crew discovery) | what woke it and why now · the exact changed span, its revision and nearby text · the linked loop and the decision waiting on it · relevant dated facts · what was already said and when · when it expires · gaps in coverage | before/after snapshots, linked loops, conflicts, fresh copies, search elsewhere, the original chat turn if it changes the meaning |
| **At the source** (the owner is working) | the app and item, the selection or a small visible slice, the linked loop or job, what happened to the last offer here. The offer is usually already prepared. | the thread or entity, recent corrections. A window title can suggest a search; it never establishes identity. |
| **Long job** | the objective, finish condition, last checkpoint, open blocker and next step. Shown again after compaction, a goal change or a milestone. | the plan and notes, through ordinary reads |

**Tools (`memory.*`, one API for the orchestrator, Crew and external helpers):**
- `search(query, scope, as_of, filters, cursor)` with widening and paging;
- `open(ref, revision, span)`, batched;
- `related`, `history`, `loops.list`, `calendar.query`;
- `observe`, `loop.update`, `watch.upsert` (with source refs and the expected revision);
- `propose_rule` (the owner accepts it; the owner's explicit words take effect in the same turn);
- `forget` (on the owner's instruction).

## 8. Loops

- **States:** `open` → `likely resolved` → `resolved`, or `dismissed`, or `expired`. Any state can be reopened.
- **Closing:**
  - The model can always propose a closure, with its evidence.
  - `resolved` needs evidence that meets that loop's close rule, or the owner's word.
  - A correction to a source that mattered reopens the loop.
- Absence counts only where coverage is proven.
- Each loop kind keeps a recipe: how it's spotted, what closes it, and a default watch plan. The model can change the watch plan.

## 9. Agents (Crew)

```
crew/<id>/
  agent.toml     mission, triggers, grants, trust, reporting   (owner-controlled)
  rules.md       the owner's rules for this agent                (owner-controlled)
  playbook.md    approved procedures + an index of examples
  notes/         agent-written lessons and evidence
  jobs/<job>/    plan.md, checkpoint.md, drafts, artifacts
```

- Plain files the agent navigates with ordinary tools: the root loads each run, sub-folders on demand (Letta MemFS, OpenClaw, Claude memory tool).
- **One job record per job** (ADR 0019). Pill chat and @agent attach to it. Status, approvals and receipts live in the service; the files are views and a working area.
- **Read access:** the orchestrator reads everything. For Crew it's open question O11.
- **Grants and rules sit outside the agent's writable folder**, so an agent can't rewrite its own authority.
- Writes are versioned, so a checkpoint can't overwrite a correction.
- External helpers (T3, Claude Code, Codex) get short-lived grants through the same API.
- A playbook change the agent proposes becomes binding once the owner accepts it.

## 10. Learning

- **Style:** learned from each edit straight away, and reversible.
- **Rules:** one clear instruction from the owner, or the owner accepting a proposal. There's no edit count. Repeated edits can only lead to a proposal.
- **Reactions:** passed to the consider run as history ("you ignored 2 of the last 3 Mistral-type answers"). The owner's settings always win.
- **Misses:** "you should have told me" goes into a miss log with its cause (not spotted, not watched, filtered by the cheap ranker, deferred), and becomes a replay case.
- **Background consolidation** (night shift): it merges notes, refreshes views, retires stale inferred facts, and flags real conflicts to the owner.

## 11. Settings (defaults the owner can change by saying so, on the Settings page, or on the moment itself)

- **Taps:** 3 a day, at most 1 per loop.
- **Quiet:** 22:00–08:00, weekends, Do not disturb, calls and fullscreen. Urgent things (due within 2 hours) may break through.
- **Day-start line:** at first unlock, up to 3 items (O1).
- **Timing:** per kind, per item and per person.
- **Mentioning again:** only with new evidence, unless the owner asks for repeats.
- **New kinds of moment** start at the source only until they're calibrated. The owner can widen any kind at once.
- **Feelings and health:** off.
- **The owner's patterns:** shown only when a dated plan is at risk.
- **What's watched:** loop pages plus standing watches (O4).

None of these are code limits on the model. They're the owner's choices, enforced under guarantee 4.

## 12. Evaluation

- **Chat replay:** compare fixed packs, pull-only and conditional prefetch. Score full supporting evidence, latency and cost.
- **Proactive replay:** real months of the owner's data with a simulated clock and connector gaps. Score useful vs noise, things the owner wishes they'd heard sooner, lead time, wrong closures, duplicate taps, false source claims (must be 0) and cost per useful moment. Also measure what the cheap ranker misses, compared with sending everything to the strong model on a held-out sample.
- **Release gates** look at regressions on replay. They don't block runtime. A broken route falls back to source-only, or states its coverage gap, and chat keeps working.
- **Retrieval at scale:** re-run on 100k+ real items with cloud models before choosing providers.

## 13. Build order

1. Mirror of Gmail, Calendar and Notion · thread · search · loops (questions, promises, deadlines, money) · the four guarantees · chat context · proactive replay on one real month.
2. Watches and page snapshots · the proactive consider run · facts about the owner with dates · source-side delivery and prepared offers.
3. Plans, expiries, links and chains · rule cards · approval holds on drafts.
4. WhatsApp, voice notes, person events, person and project views.
5. Crew workspaces and job records, goal scouts, external helper grants.
6. An always-on host and an urgent channel to the phone (O7).


## Open decisions (not yet made)
- O1 · A day-start moment: a first-unlock line, none, or inside the first Alt+Space.
- O2 · The default tap budget: 3 a day, no cap, or 1 a day.
- O3 · What counts as "the source" for at-the-source offers: only the original item, or anything tied to the same loop.
- O4 · How widely to watch the web: only pages tied to loops; loop pages + standing watches (DB strikes, appointment slots, faculty pages) + goal scouts; or anything mentioned.
- O5 · Bank connection: none, read-only (FinTS/PSD2), or monthly CSV.
- O6 · Where the owner is: none, inferred from calendar and Wi-Fi, or phone location.
- O7 · While the laptop sleeps: nothing, a small always-on host + phone for urgent things, or phone only.
- O8 · Scouts: every watch is a visible Crew member; small watches inside memory and wide searches as Crew; or all inside memory.
- O9 · Learning about yourself: only when a dated plan is at risk; plus a weekly line; or off.
- O10 · Encrypt the search index or not.
- O11 · Crew read access: everything by default, or grants per job.

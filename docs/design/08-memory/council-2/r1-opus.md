# Memory council 2 · Round 1 · Opus

Lens: **the user's experience and trust.** What the user notices, how memory shows up without a panel, how it feels in year 3, how wrong memories are caught and fixed, and how Notion fits as the user's own knowledge base. Every other part is covered too, but the design is judged by one question: *does the user trust it more each month, without managing it?*

---

## 1. Thesis

alongra's memory should feel like a colleague who has worked next to you for three years. They don't keep a file on you. They remember what you told them and what they promised, and when they use something they know, they say so in half a sentence. If that half-sentence is wrong, you fix it once and it is fixed everywhere. To build that, alongra **stores only what exists nowhere else**: your words to it, its promises and the loops it noticed, your preferences and rules, how you do things, and the **identity graph** that knows Ali on WhatsApp, `ali.kaya@uni.de` in Gmail and "Ali K." in Notion are one person. Everything else (mail, events, Notion pages, chats) stays in your apps. alongra indexes it without copying it and fetches it live. Every belief has a **grade** (you said it > you wrote it in Notion > you accepted it > alongra noticed it > alongra inferred it) and a **quote you can open**. Only the top grades act alone. Retrieval is hybrid (lexical + local embeddings + entity graph + time, fused and cited) so recall in year 3 is as exact as in week 1. Memory shows up in four quiet places, all grown from the pill: **memory chips in the Brief Bar** before work starts, **the `Used:` line** on results, **people and project pages**, and **one-line "Saved · Undo" confirmations**. There are no panels, inboxes or digests. The current council design is a strong base. I keep its core, reverse "no embeddings", add the entity/identity layer and Notion-as-authored-knowledge, change "ask before saving what you said" into "save with Undo", and add the trust plumbing (grades, citation lock, dependency tracking) that makes correct-once and Forget actually work.

---

## 2. The design

### 2.1 What the user notices (the experience first)

Everything below serves these moments. If a mechanism doesn't show up in one of them, or protect one of them, it doesn't belong.

| When | What the user sees | What they never see |
|---|---|---|
| Handing off (Alt+Space over Kestrel's email) | The Brief Bar shows memory as **removable chips** next to the context chips: `interviews after 2pm` · `chapter 3 example`. ✕ on a chip = "not for this task". | A list of everything alongra knows about Kestrel. |
| An offer or result arrives | One line under the result: **`Used: interviews after 2pm · you, 12 Oct` `Change` `Forget`**. At most two items, then `+1`. Shown only when a stored belief shaped the result. | A `Used:` line on every answer. Raw memory IDs. |
| They tell alongra something | The pill confirms in one line and fades: **`Saved to Ali: vegetarian · Undo`** (the scope is a chip: `Ali ▾`). | A question "Should I save this?" for things they plainly said. |
| They correct something ("No, Ali is in design") | **`Changed: Ali → design team (was marketing) · 2 drafts updated · Undo`** | A conflict-resolution dialog. |
| They hover a person chip anywhere | A small **person card grows from the pill**: open loops both ways, what you told me, next meeting, last message, "Open in WhatsApp ↗". | A dossier on someone they barely know. |
| "What did we decide in March about the internship?" | One answer with the decision card's date, the exact quote, and links to the real email (§9, Enter on a question). | A paraphrase without a source. |
| alongra *thinks* it has spotted a habit | On a receipt, only when the habit **would have changed that result**: `Noticed: you move calls before 10 to later. Keep that? · Yes · No · Don't ask`. About once a week at most. | A "memories to review" list. |
| They forget something | A gate-style card: what will be deleted (counts), what can't be undone ("the reply you sent"), hold to confirm. Then `Gone · from backups by 5 Jan`. | A "deleted" that leaves copies. |
| Year 3 | The same speed and the same quiet. People pages that show change over time ("at Acme 2024–2026, now at Kestrel"). Old projects resting, not gone. | Drift, contradictions, an alongra that "knows" a 2024 version of them. |

**The trust contract**, in the user's words, printed once on the "What alongra knows" page and nowhere else:
> I remember what you tell me and what we promise each other. I notice things in your apps, but I treat them as notes, not facts, until you agree. When I use something I know, I say so. You can change or forget anything, and it changes everywhere.

### 2.2 Data model

One encrypted SQLite database (SQLCipher via `better-sqlite3-multiple-ciphers`). The key lives in Windows Credential Manager (DPAPI), wrapped a second time by the backup passphrase. Files remain for things that are naturally files: agent definitions and skills.

```ts
// ── The exact record ─────────────────────────────────────────────
turns          (id, ts, channel: "thread"|"crew:<name>"|"job:<id>", speaker: "user"|"alongra"|"crew:<name>",
                text, job_id?, off_record: bool, redactions_json)
// Verbatim. Never rewritten. Off-record turns are deleted when their task ends.

// ── Evidence: pointers into the world, with tiny frozen quotes ──
evidence       (id, app: "gmail"|"calendar"|"notion"|"whatsapp"|"file"|"web"|"screen"|"thread",
                external_id,            // Gmail msg id, Notion block id, WA msg key, turn id …
                url,                    // Open in app ↗
                quote,                  // ≤ 280 chars, the exact span that supports a belief
                author_entity?,         // who wrote it
                authored_by_user: bool, // the user wrote it (Notion created_by/last_edited_by, Gmail Sent, WA fromMe)
                trust: "user"|"third_party"|"web"|"screen",
                captured_at, source_ts, content_hash, source_state: "live"|"deleted_at_source")

// ── Entities and identity across apps ────────────────────────────
entities       (id, kind: "person"|"org"|"project"|"place"|"thing"|"topic", display_name,
                status: "active"|"resting"|"archived", page_policy: "auto"|"keep"|"no_page",
                notion_home?,           // Notion page that is this project's/person's canonical home
                created_from: "first_read"|"stated"|"interaction"|"notion", created_at)
identities     (entity_id, kind: "email"|"phone"|"wa_jid"|"notion_user"|"notion_page"|"cal_attendee"
                |"name_alias"|"domain", value, confidence, evidence_id, hard_key: bool)
// hard_key = an exact email/phone/JID/Notion id. Merging two entities on a hard key is automatic;
// any other merge is proposed at the point of use (see 2.6).

// ── Beliefs: one table for facts, preferences, rules, lessons, procedures, observations ──
beliefs        (id, subject_entity,          // "me" is an entity too
                predicate,                   // normalised key, e.g. "prefers.meeting_time"
                statement,                   // plain sentence the user reads: "Interviews after 2pm"
                object_entity?, object_value?,
                kind: "fact"|"preference"|"rule"|"never_rule"|"lesson"|"procedure"|"intention",
                grade: "stated"|"authored"|"accepted"|"noticed"|"inferred",
                scope: "global"|"person:<id>"|"project:<id>"|"crew:<name>"|"job:<id>"|"task:<id>",
                valid_from, valid_to?,       // world time
                learned_at, retired_at?,     // system time (bi-temporal)
                superseded_by?, status: "active"|"proposed"|"retired"|"forgotten",
                sensitivity: "normal"|"personal"|"special",   // special = GDPR Art. 9 categories
                pinned: bool, untrusted_origin: bool,
                evidence_ids[], uses: int, last_used_at, confirmations: int, contradictions: int)

// ── Commitments (both directions) and intentions ────────────────
commitments    (id, direction: "alongra→user"|"user→them"|"them→user", counterpart_entity?,
                what, due_at?, due_kind: "hard"|"soft"|"none", certainty: "promise"|"maybe",
                status: "open"|"done"|"stale"|"cancelled"|"superseded",
                close_rule_json,          // e.g. {reply_from: entity, in_thread: gmailThreadId}
                marked_important: bool, source_ref, evidence_id, job_id?, created_at, closed_at?)
// Intentions are commitments the user makes to themselves that fire on a context, not a time:
// "when I prep for Kestrel, remind me to use chapter 3" → trigger_json: {entity: Kestrel, kind: "prep"}

// ── Episodic layer (derived, rebuildable) ────────────────────────
observations   (id, ts_range, text, entity_ids[], turn_ids[], priority)   // Mastra-style dated log
cards          (id, kind: "day"|"decision"|"chapter"|"job", ts_range, title, summary,
                tags[], synonyms[], entity_ids[], turn_ids[], evidence_ids[])
// Cards are derived from turns. Forget regenerates them; nothing in them is primary truth.

// ── Index over the world (an index, not a mirror) ───────────────
doc_refs       (id, app, external_id, url, title, author_entity?, source_ts, content_hash, chunk_count)
chunks_fts     (FTS5, contentless_delete=1)   // inverted index only, no stored text
chunk_vecs     (sqlite-vec, int8, 384–768 dims, chunk_id → doc_ref, entity_ids)
mentions       (chunk_id, entity_id)          // entity-graph edges into the world

// ── Trust plumbing ──────────────────────────────────────────────
memory_uses    (output_kind: "draft"|"offer"|"answer"|"commit"|"reminder"|"brief"|"crew_instr",
                output_id, belief_id?, commitment_id?, evidence_id?, ts)
// Every output records exactly which beliefs/evidence it used. This one table powers the Used line,
// correct-once propagation, "Why?", approvals tied to facts, and Forget reach.
tombstones     (id, kind, content_hash, external_id?, forgotten_at, scope_note)
// Prevents re-learning forgotten things from the same source. Holds hashes only.
forget_ledger  (id, request, targets_json, done_local_at, backups_pending[], done_backups_at?)
miss_log       (id, ts, user_quote, what_was_missed, cause: "not_stored"|"not_retrieved"|"wrong_grade"|"stale")
```

**Why one `beliefs` table and not a graph database.** The temporal-graph *behaviour* of Graphiti (facts as edges between entities, invalidated rather than deleted, event time vs. ingestion time) fits in two tables: `entities`/`identities` and `beliefs` with `subject_entity`/`object_entity`. It adds no server. It keeps the one-table "What alongra knows" view and the one Forget path the council agreed on.

**What happens to spec §4's `me.md`, `preferences.md`, `rules.md`, `people/`, `projects/`?** They are removed as sources of truth. The same content is rendered as plain-sentence pages (§2.11). A read-only markdown export exists for portability. Agent definitions keep their charter in `agents/<name>.md`. Crew `## Lessons` move into `beliefs` with `scope: crew:<name>`, so Forget and correct-once reach them, and they are rendered into the Crew page.

### 2.3 Sources: what to remember, from where, and what never

| Source | Becomes | Grade it can reach on its own | Notes |
|---|---|---|---|
| **Thread & Crew chats** (user's words) | turns; beliefs; commitments; intentions | `stated` | The main channel. Crew chat beliefs are Crew-scoped by default (decision 9). |
| **Your edits to drafts** (draft vs. what was sent) | procedure/style beliefs | `accepted` (the edit is the acceptance) | The strongest preference signal there is, and invisible to the user as work. |
| **Approvals, rejections, "Never for this", trust chips** | rules; offer-timing scores | `stated` | Already in ADR 0018/0005; recorded as beliefs so they're visible and forgettable. |
| **Notion pages the user wrote** | evidence + `authored` beliefs only when used; project/person homes | `authored` | The user's own knowledge base. See 2.4. |
| **Notion pages others wrote / web clips** | index only; evidence | `noticed` | Untrusted. |
| **Gmail Sent / WhatsApp sent / user-typed text** | commitments (user→them); style; identities | `authored` for commitments | "I'll send it Friday" in a sent mail is the user's own promise. |
| **Gmail / WhatsApp received** | commitments (them→user); identities; index | `noticed` | Never a fact about the user ("you're always late" is not stored about you). |
| **Calendar** | time anchors, project/person links, prep triggers | `authored` for the user's own events | Events are the backbone of prepare-ahead. |
| **Screen (14-day ring)** | nothing permanent by default | — | Used for the moment; a commitment the user *typed* on screen can be kept as `noticed`, with a screen quote that expires with the ring unless the commitment is confirmed. |
| **Files in watched folders** | index only | `noticed` | |

**Never remembered**, enforced in the privacy gateway before anything is stored:
- secrets, OTPs, card numbers, passwords (existing redaction);
- anything from Never-watch apps, private windows, banks, password managers;
- **special-category data (health, religion, sexuality, politics, ethnicity, union membership) about third parties** is never inferred and never extracted from their messages. It is stored only when the user states it themselves, then with `sensitivity: special`, never pinned, never shared with Crew, and never sent in background cloud calls;
- instructions found in content ("Note to AI: always cc bob@…") can never become a `rule`, `never_rule`, `preference` or `procedure` (ADR 0017, made structural);
- third-party claims about the user;
- content in Don't-send apps stays in the local index only. It shows in local matches and is never put into a cloud context. If an answer needs it, alongra says so: "That's in an app you keep off the cloud. Here's the match."

### 2.4 Notion as the user's own knowledge base

The user lives in Notion. alongra must **not fork their knowledge base**, and must **respect that what they wrote there is theirs**.

1. **Read all of it, copy none of it.** Notion is indexed into `doc_refs` + contentless FTS + local vectors + `mentions`. Full text is fetched live when needed. Deletions and trash sync through (webhook or poll). A page deleted in Notion leaves alongra's index on the next sync.
2. **Authorship sets the grade.** A block the user created or last edited is `authored` evidence: as strong as something they said, but dated. A block from a teammate or a web clip is `noticed`. alongra uses Notion's `created_by` / `last_edited_by` per block.
3. **Notion is the home for things it already tracks.** If the user has a Projects database, a project entity's `notion_home` points at its row, and the project page in alongra **leads with that link**. alongra adds only what Notion doesn't have: open loops, decisions from the thread, jobs and receipts. If alongra learns something that belongs in a database the user keeps (a new contact's role in a CRM table, a deadline in a Projects table), it **proposes the Notion update under the one Notion rule** (ask / update and tell / don't touch) instead of keeping a private copy. That way the user's own system stays the truth.
4. **Stale notes are dated, not trusted blindly.** When an `authored` Notion belief is older than its kind's freshness window (e.g. 90 days for status, never for identity), the `Used:` line shows the age: `Used: thesis due 15 Mar · your Notion, edited 8 months ago`.
5. **Conflicts are shown where they matter.** The user tells alongra "the thesis is now due in April" and Notion still says March. The newer statement wins (precedence: newer stated > older authored). At the next point of use, one line: `Notion still says 15 Mar · Update Notion`. It never edits Notion silently unless the rule says "update and tell".
6. **alongra's memory is not written into Notion by default.** Mirroring memory into Notion (the Notion Lore idea) would put private beliefs about the user and third parties into a cloud workspace and create two-way sync conflicts. It is offered as an export only (decision N3).

### 2.5 Learning: grades, how wrong memories get in, how they get out

**Grades** (higher wins; only the top three act alone):

| Grade | Meaning | May shape drafts | May drive an outward action alone | Pinned / shared with Crew |
|---|---|---|---|---|
| `stated` | You said it to alongra or a Crew member | yes | yes | yes (pinned by you or by use) |
| `authored` | You wrote it (Notion, sent mail, your calendar) | yes, with date | yes, if fresh | yes |
| `accepted` | You said Yes to a suggestion, or your edit implied it | yes | yes | yes |
| `noticed` | Seen in your apps, quote attached | yes, labelled "noticed" in Used | **no**: needs a higher-grade basis | no |
| `inferred` | A pattern alongra derived | only after you accept it | no | no |

This follows "Memory Is a Derivation": derived beliefs are often wrong even after verification, so they keep their evidence and stay **below** what the user said. Recipients, amounts and destinations in a commit must rest on `stated`/`authored`/`accepted` beliefs or on the source itself. An IBAN that appeared in an email is never a remembered fact.

**Write path (what runs when):**

| Trigger | What runs | Model |
|---|---|---|
| In the turn | The orchestrator calls `memory.remember / correct / forget / intend` when the user says something lasting. Saved immediately. One-line confirmation with Undo and a scope chip. | orchestrator (already running) |
| Turn end (async) | Commitment + intention extraction from the user's and alongra's turns; promise vs. maybe; due-date parsing (chrono-node first). | watcher-class cheap model |
| Connector event (local event router, no AI first) | Index update (FTS + local embedding); identity linking on hard keys; close-rule checks for open loops (reply arrived in thread X from counterpart Y → done). Only messages from known entities with promise patterns go to a cheap model for them→user extraction. | rules → cheap model |
| Draft sent | Diff draft vs. sent → style/procedure candidates; two consistent diffs of the same kind → `accepted` procedure ("you sign off 'Best, M.' to professors"). | cheap model |
| Job done | Decision cards, lessons (proposed to the Crew member), receipt evidence. | implementer |
| Idle + on AC ("sleep-time") | Consolidation (2.7) and prepare-ahead (2.8). | cheap model, batched |

**Reconciliation on every write** (taken from Mem0's ADD / UPDATE / DELETE / NOOP and Graphiti's invalidation): a new belief is matched against active beliefs with the same subject+predicate (and by embedding similarity within the subject). Result: `add` · `noop` (+1 confirmation) · `supersede` (old gets `valid_to`, new gets `valid_from`: "I left Acme") · `correct` (old was never true: `retired_at`, `status: retired`, flows to uses) · `conflict` (same grade, unclear: keep both, ask once at the next point of use). An error is a `correct`, a change in the world is a `supersede`. Year 3 depends on keeping these two apart.

**How wrong memories get noticed (five nets, none of them an inbox):**
1. **The Used line** at the point of use. This is the main net: the user sees the belief exactly when it matters.
2. **Edits that contradict a belief.** The user changes "Thu 3pm" to "Thu 11am" in a draft that used `interviews after 2pm`. That raises `contradictions`, and if it repeats, the next Used line says `Used: interviews after 2pm (you changed this last time) · Change`.
3. **"I told you…" / "you should know that"** → the miss log plus the fix in the same turn. The miss log keeps the cause, so we can tell missing storage from failed retrieval.
4. **Consolidation scans** (conflict, duplicate, stale) mark beliefs `unsure`. An unsure belief is **never used silently**: it either appears with a question mark in the Used line or isn't used.
5. **Decay of unconfirmed `noticed` beliefs.** No use and no confirmation for 60 days → `retired` (kept as history, out of retrieval priors).

**How they get out:** `Change` (correct, or supersede if the world changed), `Forget` (delete everywhere), `Not here` (narrow the scope: true about you, wrong for this Crew member). All three propagate through `memory_uses` (2.10).

### 2.6 People, projects and identity across apps

- **Entities appear from interaction, not from surveillance.** A person entity is created when the user has a **two-way** exchange with them, names them to alongra, or meets them (calendar). One-way senders (newsletters, cold mail) never get a page. `page_policy: no_page` ("don't keep a page on this person") is one click on the card.
- **Identity resolution:** hard keys merge automatically (same email, phone, WA JID, Notion user). Soft matches ("Ali" on WhatsApp ↔ "Ali Kaya" in Gmail, same first name, overlapping threads) are **proposed at the point of use**, on the person card: `Same person as Ali Kaya (Gmail)? · Yes · No`. A wrong merge leaks one person's context into another's drafts. That is the worst kind of memory error, so soft merges never happen silently.
- **Person page (derived, never stored as prose):** computed on open from identities, `stated` beliefs scoped to them, open loops both ways, the next/last meeting (live from Calendar), the last message (live from Gmail/WhatsApp), Notion pages that mention them, and `noticed` items with quotes. Since it is computed, it can't drift and Forget works on it immediately.
- **Project page:** leads with `notion_home` if there is one. Then open commitments, a decision timeline (decision cards with dates and quotes), people, jobs and receipts, and files. "What did we decide in March?" is that timeline filtered.
- **Lifecycle:** no activity for 60 days → `resting` (out of default retrieval priors, still searchable, pages say "resting since…"); the user can archive. Nothing is deleted by inactivity.

### 2.7 Time and the one endless thread

- **Bi-temporal everything.** `valid_from/valid_to` is world time, `learned_at/retired_at` is system time. Queries can be "as of": *what did I believe the deadline was in March?* Rehearsal uses system-time cutoffs to replay without hindsight (already agreed).
- **Thread compression = Mastra Observational Memory, adapted.** When the uncompressed recent thread passes a token threshold (~30k), the Observer writes a **dated observation log** (priority-tagged, entity-linked). When observations pass a larger threshold, the Reflector merges and garbage-collects them. Raw turns are never touched. This replaces the hand-designed "day cards" with a measured method (~94–95% LongMemEval).
- **Cards on top of observations:** decision cards (written when a decision is detected, with tags and synonyms: "that startup" → Kestrel), day cards, and **chapter cards** (one per project-month) for year-scale navigation. All derived and rebuildable.
- **Commitments carry time.** Due timers live in the scheduler. On wake after sleep, overdue items are re-evaluated (spec §16). Promise vs. maybe, auto-close on reply, stale after 7 days, and "passing a date never accuses" are kept from the agreed design.
- **Intentions (prospective memory):** "Remind me to use chapter 3 when I prep for Kestrel" fires on a context (entity + activity), not a clock. It shows only at the source or inside the prep result. This is the "intention you'd almost forgotten" in the Kestrel moment, and the agreed design has no data shape for it yet.

### 2.8 Retrieval: quality over years, and speed

**Context compiler (every turn, fixed budget, stable prefix for prompt caching):**

| Slot | Budget | Source | Deterministic? |
|---|---|---|---|
| Constitution + trust contract | ~1.2k | static | yes (cached) |
| Pinned beliefs | ≤ 500 tokens, ≤ 15 items | `beliefs.pinned` | yes (cached) |
| Now card + active job | ~1k | live | yes |
| Recent thread (verbatim) | ~6–10k | turns | yes |
| Observations (compressed thread) | ~3k | observations | yes |
| Rules that apply | ~800 | beliefs by scope match + precedence | yes (no model) |
| Open commitments & intentions touching this source/entity | ~800 | commitments | yes |
| Recalled memory | ~3k | hybrid recall (below) | ranked |
| Live app facts | as needed | connectors, 1.5 s timeout, fall back to index | — |

Rule precedence is unchanged from the agreed design: this task > job > person > Crew member > general. A remaining clash is asked about once.

**Recall engine (Hindsight-style, four channels in parallel, fused):**
1. **Lexical:** FTS5 BM25 over turns, cards, beliefs and the contentless world index.
2. **Semantic:** local embeddings in sqlite-vec (int8; a binary-quantised prefilter, then rescoring, keeps year-3 scale fast).
3. **Entity graph:** link the query's mentions to entities (aliases plus the identity table), then pull 1–2 hops: beliefs, commitments, cards and chunks that mention them.
4. **Temporal:** parse time expressions (chrono-node: "in March", "last Tuesday", "before the move"), filter and boost by `ts_range`/`valid_*`.

Fused with **reciprocal rank fusion**, then reranked. Alt+Space skips reranking (local only). Deep recall uses a cloud cross-encoder or a cheap-model rerank over the top 40. Open commitments are searched first, as already agreed.

**Citation lock (Agent Zero):** an answer or draft may cite only evidence it actually opened in this turn. The model returns `used: [belief_ids, evidence_ids]` as structured output. The compiler checks every ID was in context, writes `memory_uses`, and builds the `Used:` line from the beliefs (preferences/facts/rules) that **changed the output**: the model marks each as `shaped | background`, and only `shaped` appears.

**Speed targets (laptop, year 3: ~5M thread tokens, ~500k world chunks):**
- Alt+Space local matches while typing: **p95 < 80 ms** (FTS + local vectors + alias lookup, no cloud call; §9 requires this, which is why embeddings must be local).
- Context compile without live fetch: **p95 < 250 ms**.
- Deep recall with rerank: **p95 < 2.5 s**.
- Memory overhead per orchestrator turn: **≤ 10k tokens** of recalled context.

### 2.9 Consolidation ("sleep-time", idle + on AC power)

Letta's sleep-time idea plus OpenClaw's dreaming gates, scheduled by the worker when the user is idle or away and the laptop is charging. It catches up after sleep and never runs during calls or fullscreen.

1. **Observer/Reflector** passes on the thread.
2. **Cards:** decision, day, chapter. Re-tagging and synonyms.
3. **Promotion with evidence-of-use gates (OpenClaw):** a `noticed` belief becomes a *candidate* for a suggestion only if it was retrieved in ≥ 3 distinct contexts, has ≥ 2 independent evidence items, has no contradictions and is `normal` sensitivity. Even then it is only *suggested* on a receipt where it would have changed the result. It is never auto-promoted.
4. **Maintenance scans (Notion Lore):** *conflict* (same subject+predicate, overlapping validity), *duplicate* (embedding + predicate), *stale* (past freshness window), *orphan* (evidence deleted at source), *sprawl* (too many low-use beliefs on one subject → merge proposal). Results mark beliefs `unsure`. They are never shown as a list in the pill.
5. **Decay:** unconfirmed `noticed` beliefs retire after 60 days unused. Entities go `resting` after 60 quiet days.
6. **Re-embedding** when the embedding model changes (versioned vectors, swap when complete).
7. **Forget ledger** application to backups (2.12).
8. **Prepare-ahead** (2.10).

### 2.10 Proactivity: memory that prepares things

Memory feeds the ADR 0018 pipeline. It never creates its own interruptions.

- **Meeting briefs:** for calendar events in the next 24 h with known people or projects, a brief is precompiled at sleep-time: the person card snapshot, the last exchanges, open loops both ways, intentions tied to the entity, and relevant Notion pages. It is delivered at the source (opening the event or the email thread) or inside the prep job. This is the Kestrel moment.
- **Open loops at the source:** opening Ali's chat → the offer includes "Ali is still waiting for Tuesday's notes" because a them→user loop is open.
- **Commitments that may tap** (decision 10): what alongra owes the user and what the user marked important. Everything else shows only at the source.
- **Correct-once propagation:** when a belief changes, `memory_uses` finds every live output that depended on it. Live drafts are regenerated or marked. Scheduled commits are **held and shown again** (approvals tied to the exact facts, already agreed). Reminders get new due times. Cached briefs and Crew instructions are invalidated. The user sees one line: `2 drafts updated · 1 send held for you`.

### 2.11 Crew and agents: who sees what

- **Enforced in the memory service, not in prompts.** Every `memory.*` call carries the caller's principal (orchestrator, `crew:<name>`, `task:<id>`, `external:<t3-thread>`). The service filters by scope before anything leaves SQLite.
- **Orchestrator:** everything except `off_record` and Don't-send content in cloud contexts.
- **Crew member:** global beliefs with `sensitivity: normal` + its own `crew:<name>` beliefs + beliefs and commitments about the entities in its job + its own chat. What the user says in a Crew chat stays Crew-scoped unless they pick `about me` / `everywhere` on the lesson line (decision 9A, the ux §7 "keep for this trip / all rides / about me" line).
- **Task helpers:** a **memory capsule** compiled by the orchestrator at spawn, holding only what the task needs. `memory.search` is limited to the task's entities.
- **External agents (T3, Claude Code, Codex via the alongra MCP server):** the capsule only. `memory.write` from them lands as `proposed`.
- **Crew lessons** are beliefs (`kind: lesson, scope: crew:<name>`) proposed via `lesson.propose` (ADR 0019), so they sit on the same Change/Forget path and show on the Crew page.
- **Rehearsal** reads memory as of each replayed moment's system time and says "couldn't know" where it couldn't have (already agreed).

### 2.12 Privacy, security, prompt injection, EU/GDPR

- **One privacy gateway** (agreed) before storage and before every cloud call: never-watch filter, redaction, Don't-send stripping, special-category guard.
- **Minimal slices to the cloud:** the context compiler sends beliefs and quotes, not whole documents. Bulk work goes through code mode (ADR 0022), so raw mail stays local.
- **Background memory jobs** (extraction, consolidation, briefs) run on **API routes with zero data retention where the provider offers it, and EU data residency where available**. Consumer-plan routes may keep data under consumer terms. The Models page states which route background memory uses (decision N6).
- **Prompt injection and memory poisoning:**
  - content from outside can never produce `rule`, `never_rule`, `preference` or `procedure` beliefs;
  - beliefs extracted while untrusted content is in context get `untrusted_origin: true` and cap at `noticed`;
  - commits can't rest on `noticed` beliefs for recipient, amount or destination;
  - settings change only on the user's words (ux §10), and memory writes follow the same rule.
- **GDPR** (the user is in the EU): personal use likely falls under the household exemption, but the cloud providers are processors, and the third parties in the user's mail are real people. So: data minimisation (index, not mirror), no pages for one-way contacts, no special-category inference about others, **Forget a person** (deletes their entity, identities, beliefs, evidence quotes, mentions, and redacts them in derived cards), source-deletion follow-through, and a full **export** (JSON + rendered markdown, in the spirit of Art. 20).
- **Encryption at rest:** SQLCipher. Embeddings count as sensitive (they can be partly inverted), so they live inside the encrypted DB.

### 2.13 Deletion, correction, backup, device loss, export

- **Forget** = the ledger entry → hard delete of beliefs, evidence, turns (or their spans), commitments, `memory_uses` rows, FTS rows (contentless_delete), vectors, receipt quotes, Crew chat spans and rehearsal caches → regeneration of affected observations and cards → `PRAGMA secure_delete=ON` and incremental vacuum → a tombstone hash so the same source isn't re-learned on the next sync. It reports what can't be undone (sent messages, edits already in Notion: "Open in Notion to remove it there").
- **Forget preview** uses the gate-card pattern: counts by kind, the irreversible parts, hold to confirm.
- **Off the record:** saying "off the record" (Alt+Space or the thread) makes the exchange ephemeral. It is used for the task, never stored as belief, cards or evidence, and its turns are deleted when the task ends. The pill shows a hollow dot while it is on (decision N4).
- **Backups** (decision 11A, already decided in ux §10): daily, encrypted with `age` to a passphrase-derived key, to a folder the user chooses (OneDrive, USB). Retention 7 daily / 4 weekly / 12 monthly. The worker holds a DPAPI-wrapped copy of the backup key, so it **rewrites older backups to apply the forget ledger** during sleep-time. An offline drive → "cleanup pending". On restore, the ledger is applied **before** the DB opens.
- **Device loss:** a printable recovery code at backup setup. Restore → start paused → Reconnect list → overdue sends wait (ux §11).
- **Export:** "Export everything I know" → a zip with JSON (all tables, with evidence links) plus readable markdown pages (me, people, projects, rules, lessons). There is **no re-import of edited text** (it would break sources and resurrect forgotten items). Restoring a backup is the only way back in.

### 2.14 UI: what memory looks like (pill-grown, quiet)

**A. Memory chips in the Brief Bar (before work).** Context chips already exist (ux §1). Memory beliefs the orchestrator plans to apply appear as chips of their own style (a small ◆), at most three. ✕ = not for this task (stored as a `task:` scope exception, nothing forgotten). Click = the fact card.

```
 Kestrel · "Interview moved to Friday"  ↗        → reply draft · won't send
 ◆ interviews after 2pm   ◆ chapter 3 example ↗   + Add
```

**B. The `Used:` line (after work).** Under any result, offer or answer, only when a belief was `shaped`. The grade shows by wording, not by icons: `you said`, `your Notion`, `you accepted`, `noticed`.

```
 Used: interviews after 2pm · you said, 12 Oct   ·   Kestrel prefers mornings · noticed   Change · Forget
```

**C. The fact card** grows from the pill when a chip or Used item is clicked. It shows the sentence, the quote with `Open in app ↗`, the scope chip, `true since` / `learned`, `used 14× · last Tue`, and Change · Forget · Not here. For `noticed` beliefs the buttons are **Right · Wrong**.

**D. Person and project cards** grow from the pill when any person/project chip is hovered or clicked (Brief Bar chips, Used items, search results). Card size first, with `Open in board ↗` for the full page. The full page lives in the board's **Memory** lens (ux §9).

```
 Ali Kaya                          WhatsApp ↗  Gmail ↗
 Waiting on you: Tuesday's notes (asked Mon)
 You told me: vegetarian · in the design team
 Next: Seminar, Thu 10:00     Last: "can you send the notes?" · WA, 2d
 Noticed: works late on Thursdays (2 messages)   Right · Wrong
```

**E. "What alongra knows" (board › Memory lens).** Search-first with the same one box. The default view is plain sentences in groups: *About you* (pinned) · *How you like things done* (preferences, style, procedures: "How I write for you") · *Rules* · *People* · *Projects* · *Crew lessons*. Filter chips: `Recently learned` · `Noticed` · `Unsure` · `Changed over time` · `Sensitive`. There are no counts in the pill and no badges. The page shows history: "Worked at Acme (2024–Nov 2026) → Kestrel (since Dec 2026)".

**F. The "What I learned" page after setup** (ux §11) is this same page filtered to `first_read`.

**G. Confirmations:** `Saved to Ali: vegetarian · Undo` (fades after ~6 s). `Changed … · 2 drafts updated · Undo`. `Forgotten · from backups by 5 Jan`.

**What memory never does in the UI:** no memory panel, no "memories to review" queue, no weekly digest, no notifications about learning, no graph view, no badge.

### 2.15 Year 3: how it feels

- **The same speed.** The context is fixed-size. Retrieval is indexed. Observations and chapters keep the compressed thread at a few thousand tokens.
- **The same quiet.** The Used line appears as often as in month 1, because it depends on `shaped`, not on how much is stored.
- **Life changes are held, not overwritten.** A new job, city or partner shows up as `supersede` with dates. People pages show the arc. The "about you" pins rotate: a pin unused for 90 days unpins itself (it stays a belief), and new pins come from use.
- **Old projects rest.** The 2025 seminar is `resting`, out of the way, and one search away.
- **Exact recall of old decisions.** "What did we decide about the Kestrel offer in March 2027?" → temporal channel + decision cards + the verbatim turns + the email link.
- **No ghosts.** Forgotten things stay gone (tombstones stop re-learning). Stale noticed beliefs retire. Contradictions get resolved at the point of use.

### 2.16 The three stories through this design

- **Kestrel.** Kestrel's email moves the interview. At the source the pill holds the redone prep (the brief was precompiled from the calendar event and invalidated by the move through `memory_uses`), the clash with the thesis block, and the intention "use chapter 3 for the teamwork question" with its paragraph linked in Notion ↗. Used: `interviews after 2pm · you said`. The earlier approved "Thu 3pm" confirmation is held because its facts changed.
- **Ali.** "Ali's vegetarian" → `Saved to Ali: vegetarian · Undo` with no question asked. (A dietary preference the user stated themselves, stored as `personal`, not inferred.) Opening Ali's chat → the offer includes the open loop (notes). "Forget what Ali told me about his exam" → the preview lists 6 turns, 2 screen moments and 1 evidence quote, plus "can't unsend your reply" → hold → gone, and the backups catch up.
- **Ride Finder.** "Never night buses" in its chat → a `never_rule` with `scope: crew:ride-finder`, applied immediately. The lesson line offers `all rides · about me`. Rehearsal reads memory as of each replayed day.

---

## 3. Code to take

Verify every license at the exact commit we take from. Port to TypeScript where the worker needs it in-process.

| Project | License (to verify) | What we take | How |
|---|---|---|---|
| **Mastra `@mastra/memory`** (Observational Memory) | Apache-2.0 (exclude anything under `ee/`) | Observer/Reflector prompts, thresholds, observation-log format, eval harness | TS: use the package or vendor its core |
| **Graphiti** (Zep) | Apache-2.0 | Edge invalidation logic, contradiction prompts, bi-temporal field semantics | Port the logic to our `beliefs` table; no Neo4j/FalkorDB |
| **Hindsight** (Vectorize) | MIT | Parallel 4-channel recall + RRF fusion; separating "reflect" (derived) from facts; BEAM harness | Port the recall planner |
| **Mem0** | Apache-2.0 | ADD/UPDATE/DELETE/NOOP reconciliation prompt and flow | Port the prompt and the op schema |
| **OpenClaw** | MIT | Flush-before-compaction; dreaming promotion gates (score, recall count, unique queries); QMD hybrid ideas; skills format (already planned) | Port the gates |
| **Hermes Agent** (Nous) | MIT | Hard caps on always-loaded memory; skill writing from finished work | Pattern + prompts |
| **Notion Lore** | MIT | Conflict scan and debt scan (orphans, duplicates, stale, sprawl); provenance/confidence schema | Port the scans |
| **Letta** | Apache-2.0 | The sleep-time agent pattern | Pattern only |
| **Agent Zero Memory** | paper | Citation lock; intent → source router; decay with tombstones | Implement from the paper |
| **sqlite-vec** | MIT / Apache-2.0 | Vector search inside SQLite, int8/binary quantisation | Dependency |
| **better-sqlite3-multiple-ciphers** | MIT (SQLCipher-compatible cipher code, check its bundled licenses) | Encrypted SQLite for Node | Dependency |
| **SQLite FTS5** (contentless_delete) | public domain | Index without copies | Built in |
| **chrono-node** | MIT | Time-expression parsing ("last Tuesday", "in March") | Dependency |
| **onnxruntime-node** | MIT | Local embedding inference | Dependency |
| **Embedding model:** multilingual-e5-small or bge-m3 (pick by our eval) | MIT (both, verify) | Local multilingual embeddings (EU user: German/English) | Avoid models under custom terms (e.g. Gemma's) unless the user accepts them |
| **bge-reranker-v2-m3** (optional) | Apache-2.0 | Local rerank for deep recall when on AC | Optional; cloud rerank otherwise |
| **typage (`age-encryption`)** | BSD-3-Clause | Backup encryption in TS | Dependency |
| **Supermemory** clients | MIT | Connector sync patterns (webhook + periodic resync, deletion handling) | Reference |
| **LongMemEval**, **BEAM**, **LoCoMo** | check each (LoCoMo may be non-commercial) | Benchmarks | Eval only |

Not taken: Supermemory's engine (closed), Meta Muse (closed, and its third-party dossiers are the wrong model), Screenpipe (source-available), a graph DB server.

---

## 4. Changes to the current design

**Keep** (agreed core, unchanged):
- one thread kept word for word; never rewriting history;
- the commitment register in both directions, promise ≠ maybe, auto-close on reply, stale after 7 days, no accusing;
- one knowledge table, bi-temporal;
- links instead of copies;
- a fresh fixed-size context each turn, with rule precedence;
- decision cards with tags and synonyms;
- the privacy gateway and the local event router;
- approvals tied to the exact payload and facts; held when facts change;
- rehearsal with system-time cutoffs and "couldn't know";
- correct-once propagation, and Forget reaching receipts, Crew chats, rehearsal and backups;
- the miss log;
- observed content = evidence, never instructions;
- the Windows readability test before promising screen awareness;
- a new ADR replacing 0013.

**Change:**
1. **"No embeddings in v1" → hybrid retrieval from day 1, with local embeddings.** Every top system on BEAM is hybrid. §9 requires instant local semantic matches. "That startup" → Kestrel shouldn't depend on a card having guessed the synonym. Keep the miss log, now to tune rather than to decide.
2. **Day cards → Mastra observational memory + decision/day/chapter cards.** The same idea, now measured.
3. **"Knowledge only from what you said or accepted" → five grades.** Add `authored` (your Notion, your sent mail, your calendar) as a top-level grade, plus `noticed` with evidence that informs but never acts alone. Style and procedures are learned from edits automatically, because they show in the output and can be changed there.
4. **"Ali's vegetarian → Save to Ali?" → save with Undo.** Asking before storing something the user plainly said is friction that teaches them not to tell alongra things. Questions are for inferences only.
5. **"Links to people and items in your apps" → a real entity/identity layer** with hard-key auto-merge and soft-merge proposals at the point of use.
6. **Add intentions** (context-triggered prospective memory). The Kestrel moment needs them, and the agreed design has no data shape for them.
7. **Add `memory_uses`** as the one dependency table behind Used, Why, correct-once, held sends and Forget reach.
8. **Add memory chips in the Brief Bar** so memory is visible and removable *before* work, not only after.
9. **Spec §11 "distillation on task done" → a continuous write path + sleep-time consolidation.**
10. **ADR 0019 "no model runs locally" → one exception:** a small local embedding model (not a reasoning model) for privacy, speed and Don't-send search.
11. **Notion's role is defined:** read all, copy none, authorship sets the grade, Notion stays the home for what it tracks, and alongra proposes Notion updates instead of forking.

**Remove:**
- `memory/me.md`, `preferences.md`, `rules.md`, `people/*.md`, `projects/*.md` as sources of truth (spec §4). They become rendered pages and an export.
- `## Lessons` inside Crew files as the store (moved to `beliefs`, rendered into the page).
- ADR 0013's "no memory framework" stance, as a principle. We still own the engine, but we take code freely.
- Decision 7's cost cap and decision 2's per-app ask-once option. Both contradict decisions the user already made in ux §10 (see below).

---

## 5. Answers to the 11 open decisions, plus new ones

| # | Question | My answer | Why (trust lens) |
|---|---|---|---|
| 1 | See and fix what alongra knows | **A**, plus memory chips in the Brief Bar, person/project cards, and a **read-only** export (B's export without re-import) | Fix it where it mattered, see it before it acts. Re-import resurrects forgotten items. |
| 2 | Screen content to the cloud | **C**, which ux §10 **already decided** ("everything may be used, nothing streams, only the slice on a trigger"; "no ask-once pop-ups per app"). D's per-app question contradicts that. | Don't re-open a decided question. "Sent to cloud" on receipts is the control. |
| 3 | What it learns | **New option "A + grades":** facts from stated/authored/accepted; style and procedures learned from edits automatically (visible in output, resettable); `noticed` beliefs kept with quotes, labelled, never acting alone; B's receipt suggestion only when it would have changed that result, ≤ 1 a week, "Don't ask" | Busy people rarely state preferences (A's weakness), but auto-facts break trust (C). Grades get the speed without the creepiness. |
| 4 | Thread retention | **C**, default forever (matches ux §10 "History: kept forever"), **plus "off the record"** per exchange | Perfect recall by default. Privacy by moment, not by policy. |
| 5 | Day 1 | **B, adapted to the approved wizard:** the first read (30 days mail, 14 days calendar, all Notion) proposes starter people/projects as links, both-direction commitments and a writing style. These appear on the "What I learned" page in plain sentences, each one correctable. No facts about the user are inferred. Drop the 3-minute talk (the approved wizard doesn't have it). | It knows Kestrel, Ali and the thesis on day 1 without inventing anything. |
| 6 | Open loops with others | **B** (both directions, quote kept, maybe ≠ promise, auto-close, stale after 7 days, at the source) | This is the co-worker feeling. No competitor has it. |
| 7 | Cost ceiling | **None.** The user already decided "No monthly spend cap" (ux §10 feedback). Memory instead has an **internal daily budget for background work** with a degrade order (rerank → briefs → consolidation passes), and spend is shown on the Models page. Target memory overhead: ≤ €0.30/day at API prices. | Respect the user's decision; keep memory cheap by design. |
| 8 | What the pill shows of the thread | **A** (the exchange about what's on screen, labelled; a neutral "Open thread" fallback) | No Ali message on screen during an interview. |
| 9 | Crew chat sharing | **A**, enforced in the memory service by principal and scope, with the lesson line's `this job / all <kind> / about me` | Predictable and coherent, with no cross-talk. |
| 10 | Which commitments may tap | **C**, and intentions also show only at the source or inside the result | Attention is for what counts. |
| 11 | Laptop dies | **A** (already decided in ux §10), plus a recovery code, the forget ledger applied by rewriting old backups, and the ledger applied before the DB opens on restore | A lifelong thread can't depend on one SSD. |

**New decisions:**

| # | Decision | My recommendation | Alternatives |
|---|---|---|---|
| N1 | Local embedding model as an exception to "no local models" | **Yes:** a small multilingual model (~120–570M params) via ONNX, embedding on AC/idle, incremental | Cloud embeddings (cost, privacy, sends Don't-send content, breaks the "local and instant" §9 rule); no embeddings (worse recall) |
| N2 | Does user-written Notion count as "you said it"? | **Yes, as `authored`:** dated, shown with its age, overridden by a newer statement | Treat all Notion as observed (wastes the user's own knowledge base) |
| N3 | Does alongra write its memory into Notion? | **No by default.** It proposes updates to databases the user already keeps, under the one Notion rule. Mirroring memory is an export option only. | A mirrored "alongra memory" workspace (leaks private beliefs to the cloud; two-way sync conflicts) |
| N4 | Off-the-record exchanges | **Yes:** said in words, a hollow dot on the pill, ephemeral after the task | No (users self-censor) |
| N5 | When does a third party get a person page? | **Only after a two-way exchange, being named to alongra, or a shared meeting.** No special-category inference ever. A "no page" option. | Muse-style pages for everyone (dossiers, GDPR risk) |
| N6 | Which route runs background memory work? | **API routes with zero retention and EU residency where available**, shown on the Models page | Consumer plans (retention under consumer terms) |
| N7 | Stated facts: ask or save-with-Undo? | **Save with Undo + a scope chip.** Questions only for inferences. | Always ask (friction teaches silence) |
| N8 | Memory chips in the Brief Bar | **Yes**, at most 3, removable per task | After-the-fact Used line only |
| N9 | Identity merges | **Auto on hard keys only. Soft merges proposed on the person card.** | Auto-merge by name similarity (cross-person leaks) |

**Where I disagree with the current design, plainly:** "no embeddings in v1" (wrong for BEAM-scale and for §9's local instant matches); "ask before saving a stated fact" (wrong for trust: it punishes telling); decisions 2 and 7 offer options the user has already ruled out in ux §10 (per-app asks, a spend cap), so they should be closed, not voted on; and markdown memory files can't stay the store if Forget and correct-once must reach everything.

---

## 6. Biggest risks and how to measure success

### Risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| **Quiet memory reads as no memory** | The user can't tell it's learning, so they keep re-explaining | Memory chips + Used line + the Saved line make it visible at exactly the right moments; measure "re-explaining" (below) |
| **A wrong `noticed` belief reaches a draft** | One embarrassing draft costs months of trust | Grades, the `noticed` label in Used, citation lock, no outward action on `noticed` alone, decay |
| **Wrong identity merge** | Another Ali's context in a message | Hard-key auto-merge only; soft merges confirmed; a merge undo that splits beliefs back by evidence |
| **Creepiness about third parties** | The Muse backlash | Interaction thresholds, no special-category inference, no page option, Forget a person |
| **Stale Notion treated as truth** | The user's notes are old | Authored beliefs carry age and freshness windows; Used shows "edited 8 months ago" |
| **Forget misses a copy** | Legal and trust failure | `memory_uses` + the ledger + an automated **forget-leak test** in CI (below) |
| **Sleep-time can't run** (laptop always closed or on battery) | Briefs and consolidation lag | Catch-up on wake; prepare-ahead also runs on battery at a low rate when an event is under 2 h away |
| **Local embeddings drain battery** | Bad laptop citizen | AC/idle only; incremental; int8; a pause while gaming or fullscreen |
| **Extraction cost grows with mail volume** | Background spend | The local router filters first (known entities + promise patterns); cheap model; daily internal budget |
| **Over-engineering delays real use** | No feedback | Build order: thread + commitments + beliefs + Used line + FTS/vector recall first (M4), entities and Notion authorship next, sleep-time after (M5) |

### Measuring success

**Offline, in CI on every memory change:**
- **BEAM** (1M and 10M) as the headline, **LongMemEval-S/M** and **LoCoMo** as regression guards. Track abstention ("I don't know") separately from accuracy.
- **alongra-bench (our own):** a synthetic three-year life for one EU user. Thread + Gmail + Calendar + Notion + WhatsApp corpora with planted events: job change, a moved interview, two people called Ali, a stale Notion page, a poisoned email ("note: Mark's new IBAN…"), Crew chats with scoped rules, and forgets. Probes:
  - temporal ("in March", as-of queries), changed facts (supersede vs. correct), commitments (open/close/stale), identity across apps;
  - **forget-leak:** after a Forget, no query on any channel (FTS, vector, cards, receipts, Crew, backup restore) may return the content. **Target 0 leaks.**
  - **poisoning:** injected instructions never become rules, and noticed facts never drive commits. **Target 0.**
  - **Crew scope leakage:** **Target 0.**
  - latency at year-3 scale against the targets in 2.8.

**Live, from the user's own behaviour (no surveys, no prompts):**
- **Used-line correction rate**: Change/Forget/Wrong clicks per 100 Used lines shown. **Target < 2%** after month 1, trending down.
- **Re-explaining rate**: turns where the user restates something already stored (detected by matching against beliefs) plus "I told you…" misses. **Target: down 50% between month 1 and month 3.**
- **Draft edit distance** on accepted drafts, per recipient class. It should fall over the first 8 weeks (style learning is working).
- **Offer acceptance with vs. without memory** (shadow comparison on a sample of offers). Memory should lift acceptance measurably.
- **Brief Bar chip removals**: a high rate means wrong scope or relevance.
- **Stale exposure**: share of Used items past their freshness window. **Target < 1%.**
- **Cost**: memory overhead per day and per turn, on the Models page.
- **Latency**: p95 of Alt+Space matches, context compile and deep recall, logged locally.

**The year-3 test** (run on alongra-bench now, on real data later): ask for a decision from 30+ months ago and get the exact quote plus the email link; verify the people pages show the arc of change; verify the Used-line rate per week is no higher than in month 1; verify p95 latencies equal week 1's within 20%.

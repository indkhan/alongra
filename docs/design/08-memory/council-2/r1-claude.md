# Round 1 · Claude (chair)

## 1. Thesis

The best personal memory is not a profile and not a search box. It is **three layers with different truth levels**, kept apart: what happened (evidence, word for word, from the thread and the user's apps), what is known (facts and commitments, each pinned to its evidence and its time), and what is worked out (observations, people pages, playbooks, briefs), which is always marked as derived and never outranks the first two. Everything competitors do well (OpenClaw's promotion by use, Muse's people pages, Supermemory's connectors, Mastra's observation log, Graphiti's temporal facts, Hindsight's hybrid recall) fits into one of those layers. What none of them has, and we keep, is the commitment register and approvals tied to the exact facts used.

## 2. The design

### Layer 1: Evidence (what happened)
- **The thread**: every turn word for word, encrypted. Crew chats the same, scoped to the Crew member.
- **App index** (new): Gmail, Calendar, Notion, WhatsApp, Drive/files, browser history the user allows. Stored as chunks + metadata + embeddings + extracted entities and events, each with a stable link back (message ID, page ID + block ID, event ID). It is an index, not a mirror: the app stays the truth, a deletion in the app deletes the chunk, and opening always goes to the app.
- **Screen moments**: 14-day text ring (as agreed).
- **Receipts**: frozen copies of what a job used and produced.

### Layer 2: Knowledge (what is known)
- **Facts**: subject–predicate–object, bi-temporal (valid from/to, learned at), scope (global / person / project / Crew member / job), source pointer to Layer 1, and a **tier**:
  - *Stated*: the user said it or accepted it.
  - *Written*: the user wrote it in their own Notion/Docs (their own context base).
  - *Observed*: extracted from mail/chats/screen, with the exact quote, verified by a second model pass.
  Precedence: this task's instruction > Stated > Written > Observed. Observed facts may inform a draft (and show in "Used:"), but never pin, never tap, and never be the only basis for an outward action.
- **Commitments**: as agreed (owed by alongra / by you / by them; promise vs maybe; auto-close; stale after 7 days).
- **Entities**: people, orgs, projects, places, with identity resolution across apps (WhatsApp number ↔ Gmail address ↔ Notion mention ↔ Calendar attendee). Merge proposals below a confidence threshold ask once.

### Layer 3: Derived (what is worked out)
- **Observation log** of the thread (Mastra-style observer/reflector) replaces hand-written day cards.
- **People and project pages**: rendered from facts + commitments + recent evidence, never stored as free prose. Mentioned-only third parties get a stub with no profile.
- **Playbooks** (procedural): how the user does recurring work, learned from approved jobs; shown and editable; used by Crew.
- **Briefs**: prepared context for upcoming calendar events and open commitments.

### Pipelines
- **On ingest** (continuous, webhook or poll): privacy gateway → chunk → local embeddings → entity linking → event extraction → Observed-fact candidates with quotes → verifier → store. Prompt-injected text stays evidence, never instructions.
- **On each turn**: intent gate → source router → parallel recall (BM25 + vectors + entity graph + time filter) → reciprocal-rank fusion → rerank → fixed-size context (constitution, pinned Stated facts, recent thread, commitments, retrieved evidence). **Citation lock**: anything in "Used:" must have been opened this turn.
- **Nightly / idle ("sleep")**: conflict scan, duplicate merge, supersede, decay of unused Observed facts (tombstones, not deletes), promotion of Observed → suggested Stated when reused across different questions (OpenClaw gates), page refresh, briefs for tomorrow, eval run.

### Crew
Crew see Stated + Written facts in their scope, the relevant pages and playbooks, never other Crew chats unless shared.

### Privacy
Local encrypted store. Embeddings local. Extraction may use a cloud model, only on gateway-filtered chunks, zero-retention terms; or a local model for the bulk pass and cloud only for hard cases. EU: no profiling of third parties beyond what the user's own work needs; full export and Forget per person.

### UI
No memory screen in the way. "Used:" line on results (with the tier shown as a small mark), a person/project page reachable from any chip, "What alongra knows" on the board for browsing, conflicts and merge questions arrive as one-line asks at the source.

## 3. Code to take
Graphiti (Apache-2.0) fact extraction + invalidation; Hindsight (MIT) parallel recall + RRF; Mastra memory (Apache-2.0, confirm not `ee/`) observer/reflector; OpenClaw (MIT) promotion gates + flush-before-compaction; Lore (MIT) conflict/debt scans; Hermes (MIT) playbooks + FTS5 session search; Supermemory (MIT clients) connector code + graph view.

## 4. Keep / change / remove
- Keep: one thread, commitments, bi-temporal facts, correct-once, Forget everywhere, gate tied to facts, rehearsal without hindsight, privacy gateway.
- Change: links-only → app index; text-only search → hybrid; facts-only-when-said → Stated/Written/Observed tiers; day cards → observation log.
- Remove: "no embeddings in v1"; "never writes a profile" becomes "never a hidden profile".

## 5. The 11 decisions
1 A + pages and tier marks · 2 D · 3 new: tiers · 4 C · 5 new: index 12 months on day 1 + 3-minute talk · 6 B · 7 A · 8 A · 9 A · 10 C · 11 A.
New: 12 where extraction runs (local bulk + cloud hard cases, recommended) · 13 how far back the index goes.

## 6. Risks and measures
Risks: Observed facts that are wrong (measure precision on a labelled sample weekly; target ≥ 97% before showing in "Used:"); index cost and battery; identity merges that are wrong. Measures: LongMemEval, LoCoMo, BEAM; our scenario suite; miss log; "Used:" corrections per week.

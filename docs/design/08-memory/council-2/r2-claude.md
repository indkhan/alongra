# Round 2 · Claude (chair)

Rule 5 is new: alongra is for one user, the owner, and privacy is not a constraint. That removes a lot of complexity from all three plans and changes several answers. Below: what I adopt, where I disagree, and the questions the council must settle.

## 1. What I adopt

**From Opus**
- The five-grade ladder with `authored` as its own grade: the user's own Notion pages, sent mail and calendar count almost as much as what they said, but carry their date and show their age.
- `memory_uses` as the one dependency table behind Used, Why, correct-once, held sends and Forget.
- **Intentions**: context-triggered reminders ("when I prep for Kestrel, use chapter 3"). Nobody else has a data shape for the Kestrel moment.
- Memory chips in the Brief Bar before work, removable per task.
- Save-with-Undo for things the user plainly said, instead of asking.
- Person and project cards that grow from the pill and are computed on open, never stored as prose.
- Notion stays the home for what it already tracks. alongra proposes Notion updates under the one Notion rule instead of keeping a private copy.
- Learning style and procedures from the user's edits to drafts.

**From Sol**
- Both time axes on every query: `valid_at` and `known_at`, plus source-authored time. "What did you know on 10 March" and "what was true on 10 March" are different questions.
- Field-by-field source authority (organizer mail vs. calendar vs. Notion vs. the user's words), and the five change kinds: corroboration, narrower scope, supersession, retrospective correction, unresolved contradiction.
- **Recall frequency never makes a claim true.** Promotion gates decide when to *ask*, not what to admit.
- Stricter commitments: forecast ≠ request ≠ promise; closing a loop needs evidence of the promised thing, not just any reply; fixed and event-relative deadlines are stored differently; **alongra writes its own promise to the register before saying it**.
- The material read set on every gate intent, revalidation just before dispatch, and `outcome_unknown` reconciliation.
- Skills validated against tool schemas and disabled on drift.

**From Neon**
- Two encrypted SQLite files: a canonical core (backed up) and a rebuildable index.
- The five-lane retriever (direct structured lookup, dual FTS5 words + trigram, vectors, time, graph link expansion) with RRF and rerank.
- The four-tier thread pyramid (verbatim tail → dated observations → reflections → entity/project chapters) with batch eviction for prompt-cache stability and a pre-compaction flush. Nothing below the live prefix is ever deleted.
- The four-stage entity resolution with a reversible merge ledger.
- Mem0/Graphiti write operations: ADD, REINFORCE, SUPERSEDE, CORRECT, CONFLICT, NOOP.
- Structured Notion database rows so code mode can filter them exactly.
- Concrete latency, disk and cost budgets (memory engine ≈ $2–4/month).

## 2. Where I disagree

| With | Point | My pick and why |
|---|---|---|
| **Sol, Opus, Neon** | "An index, not a mirror": contentless FTS (Opus), 400-char snippets (Neon), minimal evidence (Sol) | **A full local mirror, with revisions.** Store the full text of every mail, Notion block, event and chat locally, with each revision kept. The reasons were privacy and minimisation, which no longer apply. A mirror gives offline recall, exact quotes of old decisions even after a Notion page changes (Sol's "never reconstruct old versions from today's page" is solved, not worked around), much better reranking and extraction, and no live-fetch latency. The app still stays the place to *open* things. |
| **Opus** | Local embeddings for privacy and speed | **Best-quality cloud embeddings for the index, plus a small local model only for keystroke-time query embedding** if our eval shows it helps. Quality wins over locality now. |
| **Sol** | No automatic person pages; durable facts only from user speech | **Pages for everyone the user deals with**, computed from evidence and graded. Sol's strictness is right for *admission to the top grades*; it is wrong for *knowing things*. `noticed` facts with quotes, clearly labelled, are what make alongra feel like it knows Ali. |
| **Sol** | 12k-token turn context | **Neon's fixed ~48k cached prefix.** Bigger context with stable caching is better and cheap. |
| **Opus, Neon** | Promotion of observed facts by recall count | Sol is right: use count only decides *when to ask*. Promotion happens only by the user's acceptance or by the user's own behaviour (edits). |
| **All** | Forget that rewrites old backups, special-category guards, "Don't send" lanes, third-party minimisation, off-the-record | **Drop them.** Forget stays (it fixes wrong memories) and deletes locally; on restore the forget ledger is applied first. No backup rewriting. |
| **Sol** | Gate hardening (capability broker, browser mutation boundary, single-use executor tokens) | Correct and valuable, but it is a **gate/environment redesign**, not memory. Take it to a separate ADR. Memory keeps only the material read set and revalidation. |

## 3. Revised design, one page

- **Store**: `core.sqlite` (turns, beliefs, commitments, intentions, entities + identities + merge ledger, cards, skills metadata, memory_uses, miss log, forget ledger) and `index.sqlite` (full mirror of app content with revisions, chunks, dual FTS5, vectors, links, 14-day screen ring). Both encrypted.
- **Grades**: stated > authored > accepted > noticed > inferred. Top three act alone; `noticed` informs drafts with its label; `inferred` only after acceptance.
- **Write path**: in-turn remember/correct/forget/intend; turn-end commitment and intention extraction; connector events → mirror, embeddings, identity, close-rule checks, `noticed` extraction with verbatim quote lock; draft-vs-sent diffs → style and procedures; job done → decision cards and skills.
- **Retrieval**: five lanes, RRF, rerank, citation lock, context ~48k with cached prefix.
- **Thread**: four-tier pyramid; nothing deleted.
- **Sleep-time**: observer/reflector, chapters, conflict/duplicate/stale scans, decay, **briefs for tomorrow's events and open intentions**, eval run.
- **Proactivity**: event router + commitments + intentions + briefs feed ADR 0018.
- **Crew**: scoped by principal in the memory service; Crew chats stay with the Crew member unless shared.
- **UI**: Brief Bar memory chips, Used line, fact card, person/project cards from the pill, "What alongra knows" in the board.
- **Eval**: BEAM 10M, LongMemEval, LoCoMo, alongra-bench (three synthetic years across Gmail, Calendar, Notion, WhatsApp, thread), live correction and re-explaining rates.

## 4. Open questions and my votes

1. Mirror vs. index: **full mirror with revisions**.
2. How far back on day 1: **everything the APIs return**, newest first, backfill while idle.
3. Embeddings: **cloud, best quality**; local only if it measurably helps keystroke recall.
4. Person pages: **for everyone with a two-way exchange or a meeting**; mentioned-only people get an entity, no page.
5. Promotion of `noticed`: **only by acceptance or by the user's own edits**; use count decides when to ask.
6. Turn context size: **~48k fixed, cached**.
7. Save stated facts: **save with Undo**.
8. Does alongra write into Notion? **Proposes updates to the user's own databases; never mirrors its memory there.**
9. Gate hardening from Sol: **separate ADR**, not part of memory.
10. Decisions 2 and 7: **close them**, already decided in §10 (no per-app asks, no spend cap).

# Memory council 2 · Round 2 · Opus (critique and revise)

Lens unchanged: **the user's trust and experience**. Rule 5 is new: alongra is built for one user, the owner. Privacy, GDPR and third-party data rules are not constraints. What stays is **action safety**: secrets never go into model calls, injected content is evidence and never instructions, and nothing outward happens without the approval gate. I re-read all four round-1 plans with that rule. Many parts of every plan, mine included, existed only for privacy. They go.

---

## 1. What I now adopt from each member

### From Claude (chair)
1. **Three layers with different truth levels**: *Evidence* (what happened), *Knowledge* (what is known), *Derived* (what is worked out). This is the best framing on the table and I use it for my revised design. Derived never outranks Evidence or Knowledge, and **derived is never used as a witness for other derived content** (combined with Sol, below).
2. **A real app index, not links-only.** Mine was a contentless index. Claude's was "index, not mirror". Under rule 5 I go further (see §2, "full mirror").
3. **Index everything available on day 1** (Claude's new decision 12). Not 30 days. All Gmail, all Calendar, all Notion, WhatsApp as far back as scrollback allows, browser history, watched folders. The first useful result comes from the last 30 days within minutes. The rest backfills on AC and idle.
4. **Precision gate for Observed facts**: measure precision on a labelled weekly sample, ≥ 97% before an Observed fact may appear in `Used:`. Mine had grades but no number. A number is better.
5. **Briefs** for upcoming calendar events and open commitments, as a named Derived product. My plan had meeting briefs. Claude's makes them a first-class output with their own invalidation.
6. **"Never a hidden profile" instead of "never writes a profile".** A visible, correctable profile is fine and useful. I had banned stored person prose. I keep pages computed, but I drop the stance that a profile is bad in itself.
7. **Use the best cloud models for extraction, verification and embeddings wherever they beat local ones.** This reverses my N1 (local embedding model). See the Neon points below.

### From Sol
1. **Disposable projections checked at read time.** Indexes, briefs and cached contexts carry the revisions they were built from. The worker checks them when they are read, so a lagging index can never surface a corrected or forgotten belief. This fixes a race my `memory_uses` design did not cover.
2. **Write the promise before making it.** If alongra says "I'll have the prep ready Wednesday 18:00", the commitment, the timer and the capability check commit atomically before those words reach the user. Streamed answers buffer a promise sentence until the write succeeds. This is the best single idea in round 1 for trust.
3. **Stricter commitment lifecycle**: `candidate | conditional → open → fulfilled | cancelled | superseded`. `due`/`overdue` are computed, and `stale` is a freshness label, not a state. A loop closes only on **evidence of the promised thing** (the attachment, the booking, an explicit cancel), not on "any reply". A user-marked or alongra-owned commitment needs an explicit resolution. I had "auto-close on reply". Sol is right that a "thanks!" reply does not deliver the notes.
4. **Due specs**: the original phrase, the anchor message, precision (exact/day/week/fuzzy), zone, all-day, and **fixed vs. calendar-relative** ("prep by 18:00 the day before" moves with the event; "Wednesday 18:00" does not).
5. **Three clocks, not two.** `valid_*` (world), `known_*` (when alongra learned it) **and** `authored_at` (when the source was written). "What did we decide in March?" asks about authored time even if alongra imported it in April.
6. **Per-predicate source authority.** "Which source wins?" is not one global ladder. The verified organizer's calendar revision wins over a date copied into an email. The project's Notion database field wins for the internal deadline, and an email promise is a separate external commitment. My blanket "newer stated > older authored" stays as the default, and the authority map overrides it per predicate.
7. **Classification of new material** adds **narrower scope** to my add / noop / supersede / correct / conflict set.
8. **A model cannot grant a grade.** Code checks the evidence ID, the exact span, the author, the account, the dates, the scope and the entity link. A model may only reject or narrow a claim. This answers *Memory Is a Derivation* better than "a second model checks the first".
9. **Record the full read set** of every model call for invalidation. Keep my `shaped | background` mark only for what the `Used:` line shows. Invalidation must be conservative, while display must be quiet.
10. **Skills as validated, versioned procedures**: typed inputs, stripped of concrete people and payloads, replayed on fixtures, revalidated on tool or permission drift, and that version disabled on a mismatch.
11. **The full commit-intent design**: canonical bytes, attachment digests, the resolved destination and account, material predicates with freshness requirements, a recheck at preview, at arming and before dispatch, `held` with an exact diff, idempotency keys, and `outcome_unknown` reconciliation instead of a blind retry. **Absence predicates** ("if Thomas hasn't replied") need proven connector coverage up to the check time. All of this is action safety, so rule 5 keeps it in full.
12. **Per-predicate freshness**: a scheduling answer needs a live fetch of the event this turn, and the cached time is labelled when offline.
13. **Brokered credentials.** Connector write credentials live in the worker. The browser, code mode and external agents cannot reach an unbrokered write path. Where a site offers no enforceable mutation boundary, the last step is the user's.

### From Neon
1. **Two files: `core.sqlite` (canonical, backed up) and `index.sqlite` (derived, rebuildable).** One correction: some content cannot be re-fetched (WhatsApp beyond scrollback, screen moments, evidence deleted at the source). That content lives in **core**, not the index.
2. **Dual FTS5** (`unicode61` + `trigram`) for German compounds, partial IDs and email addresses.
3. **sqlite-vec binary prefilter + int8 rescore**, and USearch in RAM as the scale-out path.
4. **Cloud asymmetric embeddings** (Voyage-4 large for documents, lite for queries, one shared space) and a **cloud cross-encoder rerank**. The final pick comes from our German/English eval against Gemini and OpenAI embeddings. I drop my local ONNX model. Its main reasons were privacy and Don't-send search, and both are gone. The keystroke path stays local by using lexical, alias, entity and time lanes only. Semantic results join after the typing pause (about 100 ms for the query embedding).
5. **Lane 0, direct structured lookup** (open commitments on this thread or entity, applicable rules, Notion database rows) ahead of the fuzzy lanes.
6. **Grade multipliers inside reciprocal-rank fusion**, so a stated belief outranks an observed one at equal rank.
7. **The four-tier lossless pyramid**: turns → observations → reflections → chapters. Observations are never deleted when reflected, and every tier stays indexed. Add **batch eviction** of the recent tail to keep prompt caches warm, and a **flush before compaction** that extracts commitments and stated beliefs before turns leave the live prefix. This replaces my vaguer "Mastra, adapted".
8. **A ~48K cached live prefix** instead of my ~25K. With prompt caching, more compressed thread in the prefix is better recall for nearly no extra latency.
9. **Entity resolution in four stages** with scoring and a **reversible merge ledger** (`split()` restores by evidence). Combined with Sol: a soft-linked identity helps recall but **can never be a gate target**. Only a hard key or a verified thread may be a recipient.
10. **Notion database rows as structured JSON**, so code mode can filter exactly.
11. **Gmail/Calendar REST for bulk background sync, MCP for interactive calls** (his D17), ahead of MCP metering.
12. **WhatsApp passive sidebar observer** that sends no read receipts.
13. **Injection defences**: `<untrusted_evidence>` fencing, the write firewall (untrusted content can never write rules, lessons, settings, skills, stated or accepted beliefs), **taint propagation to the gate**, and stripping of invisible HTML and zero-width characters.
14. **A runaway circuit breaker** on background spend instead of a cap.
15. **The ingest-time check `ingested_at <= replay_ts`** on every table, for rehearsal without hindsight.

---

## 2. Where I still disagree, and what I'd pick

### With Claude
| Point | Claude | Me | Pick |
|---|---|---|---|
| Grades | Stated / Written / Observed, with derived content in Layer 3 | Same, plus an explicit **`inferred`** grade on beliefs and `via: said \| accepted \| corrected` on stated | **Four grades: stated · authored · observed · inferred.** "Accepted" is how a belief became stated, not a separate rank. An inferred habit must be visible as a belief so the user can say Yes or No to it. |
| Verification | A second model pass verifies Observed facts | The verifier admits unsupported claims too often (*Derivation*) | **Deterministic admission checks first (Sol), then the verifier, then the weekly precision audit.** The 97% gate is measured, never assumed. |
| Mentioned-only third parties get a stub without a profile | Privacy-motivated | Rule 5 removes the reason | **Anyone salient gets a computed page.** Salience (interactions, mentions, meetings, open loops) decides what shows, not a privacy threshold. |
| "A deletion in the app deletes the chunk" | Yes | Yes for the index. No for frozen evidence behind a stated belief, a commitment or a receipt | **The index follows the source. Frozen proofs stay, marked `deleted at source`.** |
| 3-minute talk on day 1 | Yes | Not in the approved wizard | **Optional.** The first thread message offers "Tell me what matters right now", and nothing forces it. |

### With Sol
| Point | Sol | Pick and why |
|---|---|---|
| Minimal evidence, no mirror, task scratch with TTL | Privacy and minimisation | **Drop (rule 5).** Keep a full encrypted local mirror of re-fetchable content that follows source state. Quality reasons: full-text rerank, re-extraction when prompts improve, offline answers, fewer connector round-trips, exact quotes. |
| Ask before saving third-party information ("Ali's vegetarian") | Ask | **Save with Undo.** The user said it plainly. Asking teaches them to stop telling. |
| Edits and repeated behaviour never count as acceptance | Strict | **Partly agree.** Content facts need a Yes. **Style** (greeting, sign-off, length, register per recipient class) is learned from draft-vs-sent diffs automatically. It is limited to the form of drafts, shows in every draft, and can be reset. It never decides content, recipients or amounts. |
| Embed only "policy-eligible" spans already going through a task | Privacy | **Embed everything indexed.** |
| No automatic person pages, no profiles from incidental traffic | Privacy | **Drop.** Pages are computed views, so they can't drift and Forget reaches them. |
| Candidates expire after 7 days | Short | **Inferred hypotheses: 14 days unless they pass the reuse gates. Observed beliefs with quotes: retire after 60 days unused.** A quoted observation is cheap to keep and often useful later. |
| Erase manifests, key rotation, provider-deletion records, lineage privacy labels | Compliance | **Drop (rule 5).** Keep logical Forget plus tombstones (§3). |
| Hand the final step to the user where browser mutations can't be brokered | Strict | **Agree.** It is action safety. It needs a separate ADR because it changes ADR 0004's capability scope. |

### With Neon
| Point | Neon | Pick and why |
|---|---|---|
| No `authored` tier; Notion = `evidenced` | Treats the user's own Notion like a stranger's email | **Keep `authored`.** The user's Notion is their knowledge base. What they wrote there is as strong as what they said, dated and shown with its age (`your Notion, edited 8 months ago`). Notion blocks by others stay `observed`. |
| Snippets capped at 400 characters | Partly privacy, partly size | **Full content.** Disk is cheap and quality wins. |
| "Save to Ali? (shared)" confirmation | Ask | **Save with Undo** and a scope chip. |
| "Pending suggestions" strip on What alongra knows | A soft queue | **No strip.** Suggestions appear only on a receipt where they would have changed the result. The Memory lens has a `Suggested` filter chip, never a counter. |
| `is_third_party` limits, sensitive-category classifier, auto-archive after 180 days, Forget person for third-party requests | GDPR | **Drop (rule 5).** Quiet entities go `resting` for relevance only, and nothing is stripped. |
| "Don't send" lexical-only lane, ZDR/EU endpoints, weekly VACUUM for forget residue | Privacy | **Drop (rule 5).** |
| Voice notes as stubs, transcribed only on request | Cost/privacy | **Transcribe voice notes from known contacts in the background** (cheap, big recall gain). Unknown senders' notes are transcribed on demand. |
| Chapters (Tier 3) as stored prose | Derived and citation-locked | **Agree, as retrieval aids only.** People and project *pages* stay computed views built from beliefs, commitments and live sources. A chapter is never shown as "what alongra knows". |

---

## 3. What I drop from my own plan

**Privacy-driven (rule 5):**
- `sensitivity: special` and the special-category guard about third parties. Grades govern all facts alike.
- The Don't-send local-only lane in memory, "minimal slices to the cloud", and keeping raw mail local through code mode *for privacy*. Code mode stays, now as a cost and size tool.
- **N1** (local embedding model as an exception to "no local models"). Replaced by cloud embeddings.
- **N4** off-the-record mode. Forget with Undo covers the need.
- **N5** person pages only after a two-way exchange, and `page_policy: no_page` as a privacy switch. A `hide` option stays, but as a noise control.
- **N6** zero-retention and EU-residency routing for background work.
- The GDPR paragraph: "Forget a person" as a legal duty, an export framed as Article 20, a forget-leak CI test with a zero-bytes target, and `PRAGMA secure_delete` + VACUUM as a guarantee.
- **Rewriting old backups to apply the forget ledger**, the forget ledger itself, "from backups by 5 Jan", and the hold-to-confirm Forget preview.
- The 14-day screen ring as a privacy limit (now a retention question, Q8).
- Never-watch apps as a privacy feature. They stay only where they protect **secrets**: password managers, banking, auth dialogs.
- "Mirroring memory into Notion leaks private beliefs" as the reason for N3. N3 stays No, but now because of **one truth and no two-way sync conflicts**.

**Superseded by better ideas from others:**
- Local ONNX embeddings and a local reranker (→ Neon's cloud embeddings and rerank).
- "Auto-close on reply" (→ Sol's close-on-evidence-of-deliverable).
- Global precedence "newer stated > older authored" as the only rule (→ the per-predicate authority map, with my rule as the default).
- `kind: procedure` beliefs for multi-step work (→ versioned, validated skills; small style and how-to preferences stay as beliefs).
- The ~25K context (→ the ~48K cached prefix and pyramid).
- Hard-key-only merges (→ scored soft auto-link with a reversible ledger, never usable as a gate target).
- `accepted` as a separate grade (→ `via` on `stated`).
- 30 days of mail on day 1 (→ everything available).

**What Forget becomes:** a **correctness** feature, not compliance. It removes the item from every live store and from retrieval, regenerates derived content, revokes dependent drafts and pending sends, and writes a hash tombstone so the same source isn't re-learned. A **7-day Undo** comes before the hard delete. Backups are not rewritten. A restore replays tombstones before the DB opens, so nothing comes back.

---

## 4. Revised design (one page)

**Layers.**
1. **Evidence**: the verbatim thread and Crew chats · the full app mirror (Gmail, Calendar, Notion, WhatsApp incl. transcribed voice notes, files, browser history) · screen moments · frozen proofs · receipts.
2. **Knowledge**: beliefs (bi-temporal, three clocks, graded) · commitments · intentions · entities and identities.
3. **Derived**: observations → reflections → chapters · decision and day cards · computed people and project pages · briefs · skills · style. Derived content is never a witness and is always rebuildable.

**Data model.**
`core.sqlite` (encrypted, daily backup) holds:
- `turns`; `evidence(app, external_id, url, quote, author, authored_by_user, trust, authored_at, known_at, source_state)`; `content_core` (non-re-fetchable bodies).
- `entities`, `identities(kind, value, hard|soft, confidence, send_verified)`, `merge_log`.
- `beliefs(subject, predicate, statement, object, kind{fact|preference|rule|never_rule|style|lesson}, grade{stated|authored|observed|inferred}, via, scope, valid_from/to, known_from/to, authority_key, supersedes|corrects, status{active|unsure|retired|forgotten}, pinned, untrusted_origin, evidence_ids, uses/confirmations/contradictions, rev)`.
- `commitments` + `commitment_events(direction, promisor, beneficiary, certainty{promise|maybe|conditional}, due_spec, close_rule, owner, marked_important)`; `intentions(trigger{entity, activity})`.
- `observations(tier 1–3, turn range, immutable)`, `cards`, `skills` + versions.
- `uses(output, read_set[], shaped[], revs)`, `commit_intents`, `receipts`, `offer_policy`, `tombstones`, `miss_log`.

`index.sqlite` (encrypted, rebuildable) holds `source_items` (full bodies of re-fetchable items, structured Notion rows), `chunks`, `fts_words`, `fts_trigram`, `vec_bq`, `vec_int8`, `links`, `screen_ring`.

**Pipelines.**
- **Ingest** (deltas: Gmail history, Calendar syncToken, Notion poll and webhook, WhatsApp sidebar observer, file watcher, browser history, screen sensor) → secret redaction → injection strip and flag → mirror → chunk → batch cloud embedding → entity link (hard keys, then scored soft) → local event router (close rules, offers, held intents) → cheap-model extraction of observed beliefs and commitments → **code admission checks** → verifier → stored as `observed`.
- **Turn**: the orchestrator calls `remember / correct / forget / intend` → saved at once, with `Saved · Undo` and a scope chip. **Promise before words.** Turn-end async extraction.
- **Draft sent**: diff → style beliefs.
- **Job done**: decision cards, lesson proposals, skill proposals.
- **Tail ≥ threshold**: flush (commitments, stated beliefs) → Observer → Reflector, in a batch eviction.

**Retrieval.** Lane 0 structured → dual FTS → semantic (cloud query embedding) → entity expansion over 1–2 hops → temporal (chrono-node, valid/known/authored clocks), in parallel → RRF with grade multipliers → cloud rerank of the top 40 → packer → **citation lock** → abstention or live widening (`Searched: Gmail ✓ Notion ✓`). Projections are revision-checked at read time, and freshness is checked per predicate (scheduling needs a live fetch this turn). Targets: keystroke p95 < 50 ms (local lanes only), turn recall p95 < 350 ms, deep recall < 2.5 s.
**Context**: a ~48K cached prefix (constitution · ≤15 pins · reflections · observations · recent tail) plus a volatile pack (rules after precedence and authority · commitments and intentions touching this source or entity · fenced evidence · matching skills · Now card).

**Consolidation** (idle + AC, resumable, circuit breaker):
- Observer/Reflector, chapters, cards and synonyms.
- Scans: conflict, duplicate, stale, orphan, sprawl, plus the precision audit sample.
- Reuse gates: ≥ 3 contexts, ≥ 2 independent sources, no contradiction → only a *suggestion* on a receipt where it would have changed the result.
- Decay: observed 60 days unused → retired; inferred 14 days.
- Entities go `resting` after 60 quiet days. Pins unused for 90 days unpin.
- Briefs for the next 24 h, re-embedding on a model change, and a nightly eval run.

**Proactivity** feeds ADR 0018 and never interrupts on its own:
- Precompiled meeting briefs, delivered at the source or inside the prep job.
- Open loops in both directions, shown at the source.
- Intentions fire on their context.
- **Correct-once propagation** through `uses`: drafts regenerate, sends are **held with a diff**, reminders retime, briefs are invalidated, and the user sees one line: `2 drafts updated · 1 send held`.
- Taps only for alongra-owned or user-marked commitments.

**Crew.** Scope is enforced in the memory service by principal. Scopes exist for **relevance and blast radius**, not privacy.
- A Crew member sees stated and authored global beliefs, its own scope, the beliefs about its job's entities, its own chat, and observed items labelled as such.
- Crew-chat facts are **scoped by content**: rules for that Crew member stay Crew-scoped, facts about the user go global. The scope chip and Undo are shown.
- Helpers and external agents get a capsule. Their writes land as `inferred`.
- Rehearsal uses `known_at ≤ t`.

**Action safety.**
- Secrets are redacted at ingest and again at egress.
- Untrusted content is fenced, cannot write rules, lessons, settings, skills or stated beliefs, and taints the gate.
- Observed beliefs are never the sole basis for a recipient, amount, destination or date.
- Soft identities can't be gate targets.
- Commit intents are pinned to read-set revisions, rechecked before dispatch, use idempotency keys, and reconcile `outcome_unknown`.
- Credentials are brokered.

**UI** (all grown from the pill, quiet):
- **Brief Bar memory chips** (≤ 3, ✕ = not for this task).
- **`Used:`** with the grade in words (`you said`, `your Notion`, `noticed`) and Change · Forget.
- `Saved · Undo` and `Changed … · 2 drafts updated · Undo`.
- The fact card (quote, Open in app, scope, true since, used N×).
- Person and project cards (open loops both ways, what you told me, next meeting, last message, soft-merge question).
- **What alongra knows** in the Board's Memory lens, as plain sentences with history (`Acme 2024–26 → Kestrel`) and filters (`Noticed · Unsure · Suggested · Changed over time`).
- Receipt `Why`.
- No panels, queues, digests, badges or graph view.

**Measure.**
- BEAM 10M (beat Hindsight), LongMemEval and LoCoMo as guards.
- alongra-bench: a synthetic 3-year German/English life with two Alis, a stale Notion page, a poisoned email and a moved interview. Targets: 0 poisoned writes, 0 hindsight leaks, 0 Crew scope leaks, 0 unapproved or duplicate sends, and identity precision ≥ 99%.
- Live: `Used:` corrections < 2%, re-explaining down 50% from month 1 to month 3, falling draft edit distance, observed precision ≥ 97%.

---

## 5. Open questions the council still has to settle (with my vote)

| # | Question | My vote |
|---|---|---|
| Q1 | Grade ladder | **stated · authored · observed · inferred**, with `via` on stated. Authored = the user's own Notion blocks, sent mail and own calendar events, shown with their age. |
| Q2 | Content storage | **Full encrypted mirror of re-fetchable sources (index file) following source state. Non-re-fetchable content in core. Frozen proofs survive a deletion at the source.** |
| Q3 | Embeddings and rerank | **Cloud asymmetric embeddings + cloud rerank. The provider is picked by eval on German/English alongra-bench. No local model. Keystroke = local lanes only.** |
| Q4 | Identity merges | **Hard keys auto. Soft matches auto-link at a high score with no competing candidate and a reversible ledger. Otherwise ask on the person card. Soft links are never gate targets.** |
| Q5 | Facts the user states about others | **Save with Undo + a scope chip.** No question. |
| Q6 | Style from edits | **Automatic, limited to draft form, visible and resettable.** Content preferences need a Yes. |
| Q7 | Observed beliefs in outward actions | **Never the sole basis for recipient, amount, destination or date.** They may shape drafts, labelled `noticed`. |
| Q8 | Screen text retention | **90 days of full text. Forever for salient moments** (linked to an object or job, long dwell, or retrieved). Screenshots stay ephemeral. |
| Q9 | Day-1 backfill depth | **Everything available**, with the last 30 days first. |
| Q10 | Does alongra mirror its memory into Notion? | **No.** It proposes updates to the user's own databases under the one Notion rule. Reason: one truth, no sync conflicts. |
| Q11 | Commitment closure | **On evidence of the deliverable or an explicit cancel (Sol).** Alongra-owned and marked commitments need explicit resolution. |
| Q12 | Promise-before-words for alongra's own promises | **Yes, atomic and buffered.** |
| Q13 | Context budget | **~48K cached prefix with batch eviction and the lossless pyramid.** |
| Q14 | Storage split and backup | **core.sqlite (incl. non-re-fetchable content) daily. The index is rebuildable, with an optional weekly backup to speed up restore.** |
| Q15 | Forget after rule 5 | **Logical forget everywhere live + derived regeneration + dependent revocation + tombstones, with a 7-day Undo. No backup rewriting. Tombstones replayed on restore.** |
| Q16 | Off-the-record mode | **Drop.** |
| Q17 | Encryption at rest (DB + backups) | **Keep.** It protects the owner against device theft at near-zero quality cost. Measure the no-mmap cost, and fall back to BitLocker only if latency targets fail. |
| Q18 | Crew-chat facts | **Scoped by content** (Crew rules stay with the Crew member, facts about the user go global), with the chip and Undo. |
| Q19 | Who gets a person page | **Anyone salient.** Pages are computed views. `hide` exists as a noise control. |
| Q20 | Reuse-based promotion | **Suggestion only, on a receipt where it would have changed the result, ≤ 1/week, "Don't ask".** Never automatic. |
| Q21 | Source authority | **Per-predicate authority map (Sol), with the grade ladder and recency as the default.** An unresolved, material conflict holds dependent sends. |
| Q22 | Voice notes | **Background transcription for known contacts.** On demand for others. |
| Q23 | Brokered credentials and manual last step where unenforceable | **Yes.** Needs its own ADR, since it changes the ADR 0004 scope. |
| Q24 | Memory chips in the Brief Bar and intentions as a data shape | **Yes to both.** |
| Q25 | Optional "tell me what matters" talk on day 1 | **Optional, offered once in the thread, never forced.** |
| Q26 | Pill thread glimpse (decision 8) | **Keep A.** It is about discretion in front of others (interviews, screen-shares), the owner's own interest, not privacy law. |

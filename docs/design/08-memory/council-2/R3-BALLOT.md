# Round 3 ballot

Built by the chair from r2-claude, r2-opus, r2-sol and r2-neon. Rule 5 applies: privacy is not a constraint.

## Already agreed (no vote)

- Three truth layers: evidence (what happened), knowledge (what is known), derived (what is worked out).
- Two stores: canonical core (backed up) + rebuildable index. Full local copy of app content, all available history, newest first, backfilled while idle.
- Hybrid retrieval: direct structured lookup, dual FTS5 (words + trigram), cloud embeddings (provider picked by our bilingual eval), time, graph link expansion; RRF; cloud rerank; keystroke mode is local lanes only. Citation lock.
- Thread: four-tier lossless pyramid (verbatim tail → dated observations → reflections → chapters), cache-pinned ~32–48k prefix with batch eviction, pre-compaction flush. Nothing deleted.
- Write ops: ADD, REINFORCE, SUPERSEDE, CORRECT, CONFLICT, NOOP. Bi-temporal (`valid`, `known`) plus source-authored time.
- Per-predicate source authority; unresolved material conflicts hold dependent sends.
- `memory_uses` dependency table behind Used, Why, correct-once, held sends, Forget.
- Commitments: forecast ≠ request ≠ promise; closure needs evidence of the deliverable or explicit cancel; fixed vs event-relative deadlines; alongra writes its own promise before saying it.
- Intentions (context-triggered) and Brief Bar memory chips (≤ 3, removable).
- Save stated facts with Undo + scope chip; ask only on ambiguity or inference.
- Observed facts never the sole basis for recipient, amount, destination or date.
- Use count never makes a fact true; promotion of observed facts is a suggestion on a receipt where it would have changed the result, ≤ 1/week, "Don't ask".
- Sleep-time: observer/reflector, chapters, conflict/duplicate/stale scans, briefs for upcoming events, eval run.
- Notion: alongra never mirrors its memory into Notion; it proposes updates to the user's own databases under the one Notion rule.
- Forget: local delete everywhere + derived regeneration + dependent revocation + tombstones; replayed on restore; no backup rewriting.
- Gate hardening (worker-held credentials, material read set, `outcome_unknown` reconciliation, manual last step where unenforceable): yes, in its own ADR.
- Off-the-record mode, Don't-send lanes, special-category rules, ZDR/EU routing: dropped.
- Decisions closed: 1 = A + chips + cards + read-only export · 2 = C (closed by §10) · 6 = B with evidence-based closure · 7 = no cap + runaway circuit breaker (closed by §10) · 8 = A · 10 = C.

## Vote on these (pick one, one-line reason)

| # | Question | Options |
|---|---|---|
| B1 | Grade ladder | (a) 5 grades: stated · authored · accepted · observed · inferred (b) 4 grades: stated (with `via`, incl. accepted) · authored · observed · inferred |
| B2 | Keep every revision of mirrored content? | (a) yes, all revisions (exact as-of quotes forever) (b) current version + frozen proofs only for evidence that backed a decision, promise or receipt |
| B3 | Encrypt the index file? | (a) yes, both files encrypted (b) core encrypted, index unencrypted with mmap for speed |
| B4 | Soft identity matches | (a) hard keys auto; soft matches auto-link only at high score with no competitor, reversible ledger; else ask on the card (b) hard keys only auto; soft matches are recall hints + one-click confirm |
| B5 | Who gets a person page | (a) anyone with a two-way exchange or meeting (b) anyone salient (interaction, repeated mention, or the user names them) (c) any real human encountered or mentioned |
| B6 | Learning from draft edits | (a) style/register automatic, visible, resettable; procedures and rules need ≥ 3 consistent diffs + a one-click Yes (b) style automatic; two consistent diffs make an accepted procedure |
| B7 | Screen text retention | (a) 14-day ring + keep moments tied to a job/decision (b) 30-day ring (c) 90 days full text + forever for salient moments |
| B8 | WhatsApp voice notes | (a) on demand only (b) background transcription for known contacts (c) background for every active chat |
| B9 | Decay of unconfirmed observed facts | (a) 7-day candidate expiry (b) 60 days unused → retired (kept as history) (c) never decay; rank by recency |
| B10 | Thread retention setting (decision 4) | (a) forever, no setting (b) setting, default forever |
| B11 | Facts said in a Crew chat | (a) stay with that Crew member unless the user picks "about me / everywhere" (b) scoped by content: Crew rules stay with the Crew member, facts about the user go global automatically, with chip + Undo |
| B12 | Direct Google REST adapters alongside MCP | (a) yes, build them for background delta sync (b) MCP only until metering or limits force it |
| B13 | Day-1 "tell me what matters" talk | (a) none (b) optional, offered once in the thread |
| B14 | Anything the agreed list gets wrong? | free text: name the item and the fix |

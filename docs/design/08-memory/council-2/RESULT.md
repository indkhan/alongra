# Memory council 2: result

Members: Claude (chair), Opus 5.5, GPT-6.2 Sol, Gemini 4 Neon. Three rounds: independent plans (r1), critique (r2), final vote (r3). Rule 5 applied from round 2: built for one user, privacy is not a constraint.

## Final votes

| # | Question | Claude | Opus | Sol | Neon | Result |
|---|---|---|---|---|---|---|
| B1 | Grade ladder | a | b | b | b | **4 grades**: stated (with `via`: said / accepted / edited) · authored · observed · inferred |
| B2 | Keep every revision | a | a | a | a | **Yes, all revisions** |
| B3 | Encrypt the index | a | a | b | b | **Tie → chair: core and the archive encrypted, index unencrypted with mmap.** The index is rebuildable and holds no secrets; BitLocker covers device theft. Revisit if the owner wants it. |
| B4 | Soft identity matches | b | b | b | b | **Hard keys auto; soft matches are recall hints + one-click "Same person?"** |
| B5 | Person pages | b | c | b | b | **Anyone salient** (interaction, repeated mention, or named by the user) |
| B6 | Learning from edits | a | a | a | a | **Style automatic and resettable; rules/procedures need ≥ 3 consistent edits + one-click Yes** |
| B7 | Screen text | c | c | c | c | **90 days full text; forever for salient moments** |
| B8 | WhatsApp voice notes | b | c | c | c | **Background transcription for every active chat**, with no "played" receipts (fall back to on-playback if it can't be done silently) |
| B9 | Observed-fact decay | b | b | b | b | **60 days unused → retired, kept as history** |
| B10 | Thread retention | a | a | a | a | **Forever, no setting** |
| B11 | Facts in a Crew chat | b | b | a | b | **Scoped by content**: Crew rules stay with the Crew member; facts about the user go global with chip + Undo |
| B12 | Direct Google REST | a | a | a | a | **Yes**, for background delta sync |
| B13 | Day-1 talk | b | b | b | b | **Optional, offered once** |

## Fixes to the agreed list (B14, all accepted)

1. **Stores**: three parts, not two. `core` (canonical knowledge, thread, commitments) + `archive` (non-re-fetchable evidence: superseded revisions, WhatsApp beyond scrollback, retained screen moments, proofs deleted at source) are backed up; `index` is derived and rebuildable from archive + connectors. Coverage gaps are recorded.
2. **"Nothing deleted"** means compaction, eviction and decay never delete. **Forget** deletes, with a **7-day Undo** first; observations and cards rebuild from surviving turns; the tombstone journal is applied on restore **before** search or sync.
3. **Write firewall**: untrusted content is fenced as evidence; it can never write rules, lessons, skills, settings or stated beliefs, and it taints any gate intent it shaped. A model cannot grant a grade. Admission runs code checks first (evidence ID, span, author, account, scope, entity), then a verifier, then a weekly ≥ 97 % precision audit **per predicate and per source**; a source's extraction is switched on only once it passes.
4. **Derived never witnesses**: reflections, chapters and cards are rebuilt only from turns and observations, and are never evidence for new knowledge.
5. **Composed claims**: the citation lock also checks speaker, referent, modality and scope, and that the opened sources support the *relationship* claimed. Forwarded copies are grouped by origin.
6. **New write op `NARROW_SCOPE`** ("no calls before 10, except Kestrel"). `known` time is a monotonic worker sequence, not the wall clock.
7. **`memory_uses` splits three ways**: full read set (for invalidation), `shaped | background` (for the Used line), `material` (for gate holds, kept narrow to avoid hold fatigue).
8. **Revision-checked projections**: indexes, briefs and cached contexts carry source revisions and are checked when read; in-flight model results that started before a correction are discarded (compare-and-swap).
9. **Absence predicates** ("if Thomas hasn't replied") fire only with proven connector coverage up to the check time.
10. **Recipients** must be a hard key or a verified native thread, never a soft link.
11. **Material read set and revalidation stay in memory**; the separate gate ADR covers credentials, the executor and the manual last step, and **ships with memory v1**.
12. **Context size**: ~48k is a ceiling; each route's budget is set by eval (12k–48k).
13. **Decision 11 closed = A**: daily passphrase-encrypted backup of core + archive to a folder the owner chooses; paused restore; JSONL/Markdown export.
14. **Eval gates every memory change**: BEAM 10M, LongMemEval, LoCoMo, alongra-bench (three synthetic bilingual years across Gmail, Calendar, Notion, WhatsApp, thread), plus forget-leak, poisoning, crash/fault-injection and needless-hold tests.
15. **Feasibility spikes before promising**: WhatsApp Web full history and silent voice-note fetch; Windows UIA text in the four story flows.

## The 11 original decisions, final

1 A + Brief Bar chips + person/project cards + read-only export · 2 C (closed by §10) · 3 replaced by the grade ladder + B6 · 4 forever, no setting (B10) · 5 optional talk + fast first read + full backfill (B13) · 6 B with evidence-based closure · 7 no cap + runaway circuit breaker (closed by §10) · 8 A · 9 replaced by B11 · 10 C · 11 A.

## Remaining worries the council agreed on

1. **Too many wrong observed facts** from a full mirror, everyone's pages, voice notes and screen text. Per-source precision gates, staged roll-out, age shown on every Used item.
2. **Correct-once is the hardest part.** Cross-store dependencies, revisions, CAS and held sends on a laptop that sleeps mid-transaction. Fault-injection and crash tests from day one.
3. **Plausible but wrong**: two Alis, forwarded copies, stale Notion fields giving fluent answers with real quotes. Test evidence support and current-state accuracy, not just recall.
4. **Fragile sources**: WhatsApp Web and Windows UIA can break silently. Log coverage gaps; spike first.
5. **Outward actions**: wrong or duplicate sends when facts change between approval and dispatch. The gate ADR ships with memory v1.

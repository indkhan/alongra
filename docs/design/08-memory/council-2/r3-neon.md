# Memory council 2 · Round 3 · Neon

`B1b B2a B3b B4b B5b B6a B7c B8c B9b B10a B11b B12a B13b`

## Ballot (B1–B13)

- **B1b** *(changed)* — In (a), a fact you accepted yesterday ranks below an old Notion note (`authored > accepted`); 4 grades with `via: said|accepted|corrected` fixes that inversion while preserving provenance for `Used:` and audit.
- **B2a** *(changed)* — Deduplicated, zstd-compressed revisions are cheap for one owner (Rules 4–5) and give exact as-of quotes even for pages without receipts; index only current revisions by default.
- **B3b** — Page-level SQLite encryption disables `PRAGMA mmap_size` and memory-mapped `USearch` HNSW; an unencrypted index keeps Alt+Space `<25 ms` with low RAM, while `core`, `.albak` backups, BitLocker, and Credential Manager protect canonical data and secrets.
- **B4b** — Even off the gate, auto-linked soft matches bleed Ali A's facts into Ali B's drafts ("no competitor" fails before Ali B syncs); keep soft matches as recall hints with one-click confirm.
- **B5b** *(changed)* — Full Gmail and browser backfill pulls thousands of once-CC'd strangers and article authors; gating person pages on salience keeps People clean while covering advisors, authors, and pre-meeting interviewers.
- **B6a** — Style cues stay visible and resettable in drafts; auto-accepting a procedure after two situational edits breaks our explicit-acceptance bar for standing rules.
- **B7c** *(changed)* — 90 days of deduplicated screen text (~100 MB compressed; ephemeral screenshots, auth apps excluded) plus permanent salient moments recovers two-month-old tabs cheaply if retrieval down-weights unlinked screen text.
- **B8c** — Known-contacts-only misses unsaved landlords, recruiters, and group teammates; transcribe active unmuted chats in the background (fenced as untrusted evidence, spend-breaker bounded) without emitting `played` receipts.
- **B9b** — Seven days kills monthly patterns; never retiring clogs active beliefs and conflict scans. Retiring after 60 unused days keeps priors sharp while keeping history and evidence intact.
- **B10a** *(changed)* — Global expiry existed only for privacy; zstd thread text is tiny, per-item `Forget` handles unwanted exchanges, and an expiry setting contradicts "nothing deleted."
- **B11b** *(changed)* — Crew rules (`"never night buses"`) stay scoped so instructions never bleed; clear user facts (`"I moved to Munich"`) go global with chip + Undo to prevent re-explaining (ambiguous lines default Crew-scoped).
- **B12a** — Under Rule 4, REST delta sync (`historyId`/`syncToken`) beats MCP for multi-year backfill and insulates background sync from April 2027 Google MCP metering; keep MCP for interactive calls.
- **B13b** *(changed)* — Unlike a blocking wizard step, one optional thread prompt captures unwritten goals and deadlines with zero friction if ignored.

## B14 · Fixes to "Already agreed"

1. **Two stores (line 8):** Non-re-fetchable items (WhatsApp beyond scrollback, retained screen moments, deleted-at-source proofs, superseded upstream revisions under B2a) cannot live only in an unbacked-up index. **Fix:** store them in `core` or a backed-up blob pack; keep `index` strictly derived.
2. **Derived-as-witness (line 7):** Missing invariant. **Fix:** state that Derived content never witnesses new Knowledge or other Derived tiers (rebuild reflections/chapters solely from Tier 0/1 leaves).
3. **Prefix & "Nothing deleted" (line 10):** Sol objected to fixing 48K without testing 12K. **Fix:** benchmark prefix size (32–48K cached vs. 12K on BEAM/alongra-bench), and clarify "nothing deleted *by compaction*" (`Forget` still deletes targeted items).
4. **Write ops & `known` clock (line 11):** Missing `NARROW_SCOPE` (`"no calls before 10, except Kestrel"`), causing false conflicts/supersession; wall-clock `known` breaks replay under clock skew. **Fix:** add `NARROW_SCOPE` and monotonic commit sequence `known_seq`.
5. **`memory_uses` & races (lines 9, 13, 21):** One flat edge conflates display, invalidation, and holds. **Fix:** separate full read set (invalidation), `shaped|background` (`Used:`), and `is_material_gate_dep` (prevents needless holds). Add read-time projection revision checks and CAS on in-flight cloud calls.
6. **Admission & dedup (lines 9, 12, 17–18):** Citation lock checks atoms, not composed relations or forwards. **Fix:** add code-first admission checks (author, span, account, scope), `origin_group_id` dedup, composition verification, and the weekly `≥97%` precision gate before `Used:`.
7. **Missing Decision 11 (line 24):** Device loss vanished from both agreed list and ballot. **Fix:** close **D11 = A** (daily passphrase-encrypted backup of `core` + non-re-fetchable blobs to a user-chosen destination, paused restore pending action recheck, JSONL/Markdown export).

## Three biggest remaining worries

1. **WhatsApp & Windows UIA fragility.** Passive WhatsApp capture (zero read/`played` receipts) and Win32 UIA/OCR on shifting Electron apps can silently break or emit accidental acks on audio fetch. Gate shipping on a Windows spike, log coverage gaps, and fall back to on-playback transcription if passive fetch triggers `played`.
2. **Backfill noise & prompt injection.** Years of mail, browser history, 90-day screen text, and voice notes expand false extractions and injection surface. Combine code-first admission with strong retrieval down-weighting of raw screen/browser text, gate taint propagation, and `alongra-bench` red-team suites.
3. **Consistency complexity & hold fatigue.** Dual SQLite, outbox, revision checks, CAS, promise-before-words buffering, `<350 ms` cloud embed/rerank, and a separate-ADR gate create tight seams. Shipping memory before the gate ADR leaves ambient credentials bypassing approval; overly wide `is_material_gate_dep` causes chronic holds. Ship the gate contract with memory v1 and track needless-hold rates from day one.

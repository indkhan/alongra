# Round 3 · Sol

- **B1b** — Acceptance has the authority of an owner statement. `via` records how it was established, and field authority governs conflicts.
- **B2a** — Deduplicated exact revisions let us recover wording and context for questions we could never predict at ingest time.
- **B3b** — Memory-mapping the rebuildable index improves startup and recall on the laptop, with irreplaceable evidence backed up separately.
- **B4b** — Verified IDs establish identity, and soft matches help find evidence while leaving the final binding to the owner.
- **B5b** — A computed page serves people who matter to an actual question or job, including an interviewer mentioned before first contact.
- **B6a** — Resettable style cues improve drafts quickly, and consistent edits plus an explicit Yes give standing procedures a clear basis.
- **B7c** — Ninety days covers longer look-backs and rehearsal, with durable work-linked evidence and explicit screen recall keeping routine search focused.
- **B8c** — Background transcription makes first-time contacts' active-chat notes searchable whenever the audio is available without a read receipt or other outward effect.
- **B9b** — Retiring unused observations after 60 days keeps current answers clean while preserving dated evidence for historical questions.
- **B10a** — One lifelong thread preserves exact decisions and wording, with targeted Forget available when the owner wants an exchange removed.
- **B11a** — Explicit promotion makes a Crew instruction's reach predictable and keeps situational preferences from leaking into other jobs.
- **B12a** — Direct delta sync gives the background worker durable cursors and coverage checks while MCP serves interactive calls.
- **B13b** — One optional prompt after the first real result can capture a current goal absent from the apps without delaying setup.

## B14 · Changes to the agreed list

- **Core and index.** Put frozen historical revisions and other irreplaceable evidence in a backed-up archive with the core. Make the index rebuildable from that archive and the connectors. Mark coverage gaps explicitly, including revisions that predate sync.
- **Thread and prompt budget.** Keep the four tiers as search aids and preserve verbatim history subject to explicit Forget. Choose route-specific prompt sizes by measuring evidence recall, latency and cache hit rates across 12K to 48K.
- **Write operations.** Add a narrower-scope write so a job-specific exception leaves the general rule in force elsewhere. Use monotonic worker sequence numbers for known-at cutoffs in rehearsal.
- **Citation lock.** Check speaker, referent, modality and scope, and verify that the opened sources support the relationship asserted in a composed claim. Use source evidence for these checks.
- **Dependencies.** Record the full revisioned read set, including uncited context. Check revisions when reading projections and publishing results. Hold a pending action when a material premise changes or can no longer be verified.
- **Promises.** Commit the promise, job dispatch and timer together after checking capability and before streaming the promise. Keep conditional plans conditional when capability is missing.
- **Forget on restore.** Keep a current tombstone journal alongside snapshots and apply it before search or connector sync, so a pre-Forget snapshot cannot revive the material during an ordinary device-loss restore.
- **Gate hardening.** Make the separate ADR a prerequisite for outward execution. Require verified authority and freshness for every material action premise, including claims about absence.

## Three remaining worries

1. **Wrong or duplicate outward actions.** Exercise account and recipient mismatches, changing facts between approval and dispatch, connector gaps and crashes after provider acceptance. Require reconciliation before any retry with an unknown outcome.
2. **Plausible but wrong recall.** Two Alis, forwarded copies and a stale Notion field can produce a fluent answer with real quotes. Test evidence support and current-state accuracy on bilingual multi-year cases alongside BEAM recall.
3. **Unreliable promises and taps.** Windows sleep, partial connector coverage and missed source detection can cost a deadline or surface an obsolete offer. Replay late arrivals and wakeups in Kestrel and Ride Finder, and measure missed deadlines, false closures and useful taps.

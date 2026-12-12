# Alongra v1 design review

12 December 2026 · Historical findings before [ADR 0031](adr/0031-handoffs-and-memory.md). The design changes are incorporated in the [current spec](spec.md#18-build-plan). The [Monio audio cases](handoff-cases.json) replace the checkout example below as the primary test. Implementation and live verification remain open.

## What I would build first

Keep the single orchestrator, general tools, separate work environments and three-part memory. The most useful early demonstration is **a second handoff that takes less effort than the first**. Today the [build plan](spec.md#18-build-plan) can pass several milestones without demonstrating that.

Use the [memo's recording](product-memo.md) as a test across milestones. Start with saved examples so that WhatsApp pairing, live screen capture and coding sessions can be proven independently. Give the model the sources, tools, relevant history and desired result. Judge the result without requiring a particular sequence of tool calls.

1. **M1–M2, recognize the work.** Replay two recordings in one group, about different projects. Include an older message pointing at checkout and a newer message about sign-in. Ask “Where would you take this?” Expect the right project, supporting message and existing thread, or one short question if the evidence is genuinely ambiguous. Switch windows before answering. The original recording must stay attached to the request.
2. **M3, finish a handoff.** Use a local test recording and a disposable project. Continue the intended thread, collect the change and test result, then restart Alongra midway and reconnect to the same job. A sent prompt, a failed test and an unavailable result must each look different from a verified fix.
3. **M4, replace the fixture with WhatsApp.** First replay in shadow mode. Check time from viewing the message to a useful offer, wrong-project guesses, duplicate offers, and whether work disturbed the active window. Backfilled messages should supply context without creating a flood of fresh offers.
4. **M5–M6, repeat with a correction.** “New thread this time” affects one job. “Always use a new thread for this client” survives a restart and applies only to that client. Repeat with another client and check that the old default still works.

## Decisions to settle before the relevant code lands

### 1. What does Yes authorize?

The [procedure draft](design/08-memory/memory-v1-draft.md#7-procedures-this-is-how-you-do-it-i-can-take-over) promotes a procedure after one acceptance. [Crew](spec.md#85-crew-adr-0014-0019) separately proposes saving lessons. [ADR 0005](adr/0005-trust-per-agent.md) lets the orchestrator choose new agents' trust, while [ADR 0023](adr/0023-memory-record-notebook-loops.md) reserves authority changes for owner-started runs. [ADR 0017](adr/0017-prompt-injection-minimal.md) says untrusted inputs cannot silently skip approval, but the [commit flow](spec.md#10-commit-gate-trust-scheduling-adr-0004-0005) records that flag without specifying how it changes the decision.

**Recommendation.** Keep three things separate. An accepted offer authorizes the stated job. Observed behavior can improve a suggestion. An explicit standing instruction authorizes future jobs within its terms. A helper can choose how to work within the authority it received. Creating a helper cannot expand that authority. Define what happens when outside content changes the intended recipient, destination or scope, including for scheduled jobs. Apply the same decision to direct tools and code mode. Document where browser and delegated actions still rely on instructions.

**Test.** Approve a fix and test. Allow a helper to choose tools and write the fix. A request to publish in the incoming message cannot turn that approval into permission to push. Repeating the same offer tomorrow still requires a yes unless the owner explicitly delegated future runs.

### 2. Carry privacy and retention through every copy

[Settings](ux.md#10-settings--privacy) promises local search for “Don't send” and cleanup of offline backups. [Search and Listening](spec.md#14-models-adr-0012-0020) can send data to cloud providers. [Storage](spec.md#4-data-layout) includes blobs, traces, a separate WhatsApp store and Git. The [Forget procedure](design/08-memory/memory-v1-draft.md#9-what-code-guarantees-issue-11-invariants-only) removes direct references but makes Git cleanup optional. Neither a capture filter nor deleting the first row covers all these paths.

**Recommendation.** Attach source identity, revision, allowed destinations and expiry at ingest. Carry those properties into derived material. Keep local-only items searchable via local text search. Apply destination checks before embedding, reranking, transcription, screenshots, context assembly and external delegation. Define whether a screen restriction also covers a separately connected account. Treat that as a user-visible choice.

For Forget, immediately exclude the item from reads and future imports using a minimal suppression record. Invalidate in-flight writes, rebuild affected summaries from remaining sources and clean indexes, attachments, traces, Git history and backups. Track pending cleanup and distinguish Alongra's copies from the original in another service. Apply the same inventory to 14-day screen expiry, including copies of screen text in receipts.

**Test.** Put a unique phrase in a local-only window. Find it locally and verify zero occurrences in outbound model inputs. Forget it while a nightly update is running. Reconnect, replay the import and restore an older backup. The phrase must stay absent even after the update merges.

### 3. Define completion and recovery before background execution

[Agent messages and adapters](spec.md#83-messages-to-the-log) carry summaries and artifacts. The adapter can start a session and send text to a known ID. It leaves discovery of existing threads, attaching a new recording to one, and reconnecting after restart unspecified. [UC2](spec.md#17-use-cases-acceptance-tests) starts a new thread for audio that is already transcribed. That misses visual evidence, thread reuse and the outcome of the fix.

**Recommendation.** Preserve the original source revision, agreed outcome, chosen target, external run reference and evidence on the job. Give the model ways to find and resume work, inspect artifacts and report unresolved claims. Prove that a silent video with the bug visible only on screen can reach an executor that understands it. A transcript alone cannot pass this case.

The [reliability plan](spec.md#16-reliability) checkpoints after calls. A process can die after a site accepts a submission and before the checkpoint. Persist intent before the effect, then reconcile against a destination receipt or other durable evidence on resume. If the destination cannot confirm the outcome, surface “submission unconfirmed” and avoid a blind retry.

**Test.** Interrupt a CMS upload after the site accepts it. Resume with one submission, the correct course and assignment, the editable source, a readable PDF and confirmation. Repeat with no accessible confirmation. The second run must report uncertainty.

## Memory for the first version

Keep [ADR 0023](adr/0023-memory-record-notebook-loops.md). The first version needs a small amount of reliable structure around the model's judgment.

| Layer | What belongs there | First proof |
|---|---|---|
| SQLite record | Source account, stable item and revision IDs, event and ingest times, content or attachment references, source links | Replaying an import creates no duplicate events or work. A correction can be traced to its predecessor. |
| Markdown notebook | Current preferences, project context, lessons and procedures. Link each owner correction to the exact turn, scope and instruction it replaces. | Two changes on the same day resolve correctly. A one-off exception stays with its job. |
| Loops and watches | Outstanding obligations, evidence, next check, due date and expiry where applicable | A missed promise becomes overdue. A closed application window expires. A reminder date alone closes neither. |

Keep job progress and submission receipts in the existing job tables. The agent should be able to check whether it already applied for a job without relying on semantic recall. The [draft's automatic drop rule](design/08-memory/memory-v1-draft.md#4-loops-and-watches-structured-because-code-schedules-them) would otherwise lose unfinished work as soon as its date passes.

**One context builder.** [Spec §7.2](spec.md#72-context-compilation-every-turn) loads `preferences.md`, while [§11](spec.md#11-memory-adr-0023-0024) and ADR 0023 specify `me`, `rules`, `now` and `index`. Use the latter set. Keep the live Now card, weekly notebook and original task source distinct. Let the model open related messages, projects and revisions when the first results are incomplete. Search before asking for a fact, but never let a remembered answer satisfy a request for fresh approval.

**Measure answers from M2.** In the [local experiment](design/08-memory/experiments/retrieval/results-e5-large.txt), weighted hybrid search with reranking found at least one relevant document in the top three for 97% of 38 synthetic queries. It found all required documents in the top five for 89%. These measure retrieval on 203 documents. They do not establish answer accuracy or validate the proposed cloud provider. Keep hybrid retrieval as the baseline. Defer a graph or additional memory framework until a repeated failure justifies it.

Start with a small replay set alongside the first connector. Include a revised deadline, two people with the same name, a bilingual question, a two-source answer, a client-specific exception and a forgotten item. Score the final answer, cited revision, unnecessary questions and incorrect actions. Record where a miss first occurred — storage, retrieval, context selection or use. Expand the suite from actual misses before the broader M5 evaluation.

## Other decisions and documentation drift

| Evidence | Recommended resolution |
|---|---|
| [Memo](product-memo.md) promises one completion notification. [ADR 0018](adr/0018-offer-timing-coworker.md) explicitly suppresses it. | Give accepted work one quiet completion notice after focus restrictions clear. Leave unsolicited drafts at the source and respect quiet Crew settings. This would amend ADR 0018. |
| [ADR 0003](adr/0003-draft-by-cost.md) permits speculative local drafts. [Connectors](spec.md#12-connectors) treats Gmail drafts as free. | Distinguish preparing text locally from creating a draft in a connected account. Make the intended behavior explicit before testing UC5. |
| [Onboarding](ux.md#11-onboarding) describes a rules-first watcher, links-only Notion and day-one offers. [ADR 0025](adr/0025-screen-to-offer.md) reads every eligible segment and shadows new kinds. [Spec §11](spec.md#11-memory-adr-0023-0024) stores Notion revisions. | Rewrite active onboarding copy to match actual storage and model use. Distinguish immediate source matches from new screen offers still being evaluated. |
| [M2](spec.md#18-build-plan) requires a finished UC4 handoff before the M3 runtime. M3 tests UC1's follow-up offer before M4 loops and M6 Crew. | Give M2 a read-only handoff. Test execution and scheduled send at M3, follow-up detection at M4 and repeat automation at M6. |
| [Crew rehearsal](spec.md#85-crew-adr-0014-0019) disables triggers with little history. [Reliability](spec.md#16-reliability) covers overdue commits but leaves missed routine starts open. | Distinguish an explicit daily schedule from an inferred trigger. Test a new account, sleep through the scheduled time, wake twice, duplicate listings, a changed instruction and cancellation before submission. |
| [README](../README.md#status) still lists six spikes as next. [Spec §18](spec.md#18-build-plan) labels them done while listing incomplete checks. | Use one status list. Keep real sleep/resume, phone-side WhatsApp checks, a real Wispr transcript and the recording comparison open until verified. |

## Scope of this review

This is a documentation review against the product memo. It uses the current spec, UX decisions, ADRs, design history, experiments and spike reports. Earlier alternatives and mockups are context. The proposed tests have not been run against an integrated app. No accepted decision changes through this review.

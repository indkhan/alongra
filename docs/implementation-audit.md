# Alongra implementation audit

19 December 2026 · Windows · [Product memo](product-memo.md) · [Current spec](spec.md)

The desktop can answer grounded questions, propose work, run approved steps and keep receipts. The largest open gap is the journey from an incoming attachment to a verified result in another project. Treat that journey as the next acceptance test.

## What was checked

| Area | Evidence | Limit |
| --- | --- | --- |
| [Model selection](models.md) | The Electron replay changed a setting, reloaded it, answered with a one-question override and returned to the default. Live Codex tests with Astra and Luna answered from synthetic evidence and cited it. Antigravity returned a structured result. | Claude Code produced a plan earlier, then hit a subscription limit. OpenCode listed models and Ember Free returned HTTP 429. Catalog access alone does not establish inference access. Separate paid APIs were not exercised. |
| [Connected accounts](m2.md) | Read-only checks in an in-memory database covered Gmail, Sent, primary Calendar, Notion, GitHub issues, pull requests and notifications. The sample contained 60 distinct records after deduplication. | This verifies sample reads. Backfill, every account, every calendar and sustained freshness remain unverified. GitHub notifications use the GitHub CLI. |
| [Incoming work](m4.md) | The linked WhatsApp cache supplied recent and older rows. A repeat scan added no duplicates. Wispr supplied one meeting and one transcript was missing. A synthetic audio test checked participant audio and offline transcription. | No live message was sent. Cache reads do not verify continuous phone delivery. Privacy and volume controls need field testing. |
| [Memory and grounding](m5.md) | Replay covered corrections, citations, conflict handling and scoped preferences after a restart. Six fresh retrieval questions found supporting evidence in the top three. | Owner notes and saved journal entries stay local. Cloud planning with a local-only lesson is blocked. A missing cloud answer can mean the evidence is private. |
| [Work execution](m3.md) | Disposable tests covered Windows accessibility and OCR, Chrome, a Windows agent session, file verification and undo, a read-only MCP report, changed permissions and cancellation. | T3 dispatch and recovery use simulated responses with real Git checks. No external project was modified to prove a handoff. |
| [Recurring work](m6.md) | Crew replay exercised seven simulated dates, restarts, changing inputs, approval and correction. A load test ingested 80,000 historical items and coalesced 100 deliveries of one item into one offer. | The load test uses a deterministic judge. It does not measure subscription throughput or cost. A real seven-day unattended run is still outstanding. |

The local model used by the repeatable integration fixtures is isolated from the owner's model settings. [ADR 0033](adr/0033-subscription-models.md) records the change to subscription connections and explicitly selected background roles. New profiles need no local chat model. Keyword search and offline transcription are independent of the model used for Ask.

## Findings addressed in this change

- A model can be chosen for one question, one task or saved per role. Existing approvals keep their model. A rate limit does not silently change providers or billing.
- Reports and revised plans check tool results against local-only restrictions, including older MCP receipts. Replanning sends evidence and verification status without receipt paths or undo data.
- Background readers follow pagination across bursts and show partial failures. Their progress is session-local. A restart takes a fresh recent snapshot.
- Pause suspends follow-up readers, triage and idle review until resumed, preserving reader preferences. Scheduled tasks, Crew routines, explicit site checks and reminders have separate controls.

## Follow-up implementation

The [Windows app](windows-app.md) now supports registered T3 projects, original WhatsApp media, approved project checks and automatic reconciliation. A disposable Git project verified byte-for-byte staging, changed and revoked sources, real passing and failing tests, and duplicate prevention with simulated T3 dispatch. A subsequent live test used one new T3 thread in an empty disposable project. Claude planned the task from a synthetic WhatsApp cache entry. T3 wrote a buffer inspector and a receipt for the WAV. After a worker restart Alongra matched the run, verified the output and Git state, ran the independent Node test and removed the staged audio. The packaged app then continued the same conversation with a second approved task. It verified a distinct run, two passing tests, the matching digest and a duration of 5,719 ms. Both copies were cleaned up.

A separate quiet sync refreshed the owner's linked WhatsApp cache. Local checks verified 97 eligible attachments including 39 audio files. No personal media entered the test project. A separate simulated arrival exercised transcription, Quick and Deep review, and planning up to approval. Two controls produced silence for an unrelated recording and a clarification for an ambiguous destination. This does not measure continuous delivery or suggestion accuracy across chats. The [approved planner pool](models.md#automatic-task-delegation) was also exercised with live Codex and Claude connections.

## Original acceptance backlog

1. Preserve a retrievable reference to the original attachment, its source, revision, permissions and expiry. The first audit found only derived information and required inputs already inside the repository. Exercise the path with a consented test recording, including a withdrawn or changed input.
2. Let the orchestrator identify the right project and relevant tests. Collect test results and link them to the resulting revision. The original output text and Git whitespace checks established only a narrow result. Keep an ambiguous or failed run open for review.
3. Exercise a full week with one low-risk routine. Measure missed items, duplicate effects, model calls, throttling and time to recovery after sleep or lost connectivity. Extend polling with durable per-account checkpoints where connectors offer stable cursors.
4. Add an owner-approved pool of implementers for delegated work. Let the orchestrator choose among eligible models and record the choice. Keep direct user overrides authoritative.
5. Make it easier to inspect the exact evidence each cloud request used. Keep local-only notes private. Verify that changing models, editing a record and forgetting it update eligibility before the next request.

Use the commands in the linked milestone guides to reproduce the checks. Provider checks consume quota. Live account checks read the linked accounts. Use synthetic evidence for model tests.

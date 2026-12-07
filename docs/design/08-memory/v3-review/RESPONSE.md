# Claude's response to Neon's review (2026-12-07)

Neon reviewed the clean [BRIEF](BRIEF.md) without the history ([review](neon-review.md)). Most of its points are right, and the plan moves to v4 ([../PLAN.md](../PLAN.md)). Where I push back, the reason is given.

## Accepted (changes the plan)
| # | Neon's point | What changes |
|---|---|---|
| 1 | "Anything new → strong model" costs $140–450 a month | **Batch-first engine:** deterministic filters (bulk and list headers, promotions, muted groups), then a fast path only for linked or urgent changes, then a cached **digest sweep every 2–4 h** that also catches cross-source links better. A cost target is set (an open question for the owner). |
| 2 | Any model can write Evidence | **Evidence only from connectors and the executor** (raw bytes, hash, fetch time). Models write observations that cite evidence. |
| 3 | Guarantee 1 has four open garage doors | **Taint tracking (CaMeL-style):** anything produced in a run that read outside text is tagged *derived from untrusted*, and the tag survives summaries. Tainted items can inform decisions but never authorize anything. Rule proposals show their lineage. |
| 4 | Opened span ≠ supported claim | **An entailment check** on every claim in a tap, a send or a fact about the owner. The citation still comes from opened spans. |
| 5 | Exfiltration through `watch.upsert` and `web.fetch` | **Outbound requests count as effects.** In tainted runs, URLs must come from evidence, the owner or search results, never built from private data. The pill blocks remote content loads. |
| 6 | `host-terminal` bypasses guarantee 3 | Said plainly: guarantee 3 covers what goes through the executor. Crew runs in sandboxed environments. Giving an agent the host terminal is an explicit owner grant meaning "acts as me". |
| 7 | 7 of 10 target moments lack their sources | **Attachments and PDFs from day 1.** Added: university mail, a bank CSV/CAMT watch folder, live DB status (`db-vendo-client`, ISC), arXiv/OpenAlex feeds, a paper-mail scan folder, Google Contacts. Owner questions decide which. |
| 8 | Laptop sleep kills night work, live trains and cut-offs | **An always-on host moves to step 2**, with phone push (ntfy). Until then the night shift runs on idle + AC power. |
| 9 | Four stores aren't atomic | **One canonical SQLite DB** (facts, loops, evidence metadata, thread). Blobs go in content-addressed files. The vector and lexical index is *derived*: it lags the canonical DB, is filtered by tombstones at query time, and can be rebuilt. |
| 10 | German search failures | A German-aware tokenizer (umlaut folding ae/oe/ue/ss, compound splitting), plus a bilingual test suite. **Contextual embeddings:** only the latest revision plus the new text plus a header, with quotes stripped. |
| 11 | Multi-part questions, counting | **Read-only SQL in code mode** (ADR 0022). Time and people become structured filters there instead of separate lanes. |
| 12 | Four-level thread pyramid loses detail | **Raw turns + one level of dated observations (each citing turn IDs) + job and topic checkpoints.** Monthly summaries and chapters are computed only when asked. |
| 13 | Hard-key-only people splits real contacts | Google Contacts import, E.164 phone normalisation, role addresses excluded, **soft `possible_same_as` links** used for search, merges confirmed with one click. |
| 14 | Facts are only about the owner and never expire | **Claims about any entity** (people, organisations, places, contracts), each with valid-from/to and observed/superseded times. Stated facts have validity too. |
| 15 | Cold archive by access count | Archive by superseded or expired, never by how often something is read. Dedup checks that two claims mean the same thing, not just that they look alike. |
| 16 | Loops: single kind, zombies, no "whose turn" | **Facets instead of one kind.** States: *my turn · their turn · blocked · snoozed · recurring · likely resolved · resolved · dismissed · expired · superseded*. Casual remarks fall under a threshold and decay. Typed links with **lead-time back-scheduling**. A loop reopens only if its own closing evidence is invalidated. |
| 17 | Bursts and races | Per-thread debounce (mail 30 s, WhatsApp 60–120 s, Notion 120 s). One writer per loop. |
| 18 | Unattended runs can spiral | Unattended runs get a default ceiling (a setting): pause and log when reached. |
| 19 | Pre-drafting wastes tokens | Offers are prepared as a one-line pointer + evidence. Drafts are generated lazily on hover, open or tap. |
| 20 | Wake-from-sleep herd, offline silence | Reconcile per item, urgent first. Time-critical items show "offline · last checked 6 h ago" instead of nothing. |
| 21 | At the source needs exact identity | **A tiny read-only Chrome extension** that talks only to localhost (amends ADR 0008). Owner decision. |
| 22 | 12 s flash counts as "ignored" | **Seen ≠ ignored.** Ignored only with presence; otherwise *unseen*. Agrees with ADR 0006. |
| 23 | The 500–1,000 token core is below the cache minimum | **Three zones:** a cached prefix (role, tools, core profile, global rules, about 2k); a semi-static zone (date, loop index); a volatile tail (exact time, corrections, pushed evidence, message). Hot corrections go in the tail, so they don't break the cache. |
| 24 | Tool gaps | Added: `loop.create/merge/split/link`, `watch.list/pause/delete`, `diff`, `outline`, `open(window_tokens)`, `sql` (read-only), `people.search/propose_merge`, `attachment.read`, `transcribe`, `coverage.status`, `facts.list/correct`. Per-caller tool lists. Conflicts return the current revision. |
| 25 | Crew split-brain and fake isolation | Policy files are canonical on disk, git-versioned and validated. Runtime state is canonical in SQLite, and files are generated views. Root context loads a table of contents, not whole playbooks. **Rehearsal (ADR 0019) restored.** Helper grants get a TTL and a scope. |
| 26 | Learning overfits | Style is scoped by recipient, relationship, channel and language, with decay. A declined proposal gets a cooldown. Every dropped event keeps a decision trace. |
| 27 | Settings traps | **Emergency lane** separate from discretionary taps. One tap per *material change* with a cooldown. Urgency = lead time to the point of no return. Weekend quiet relaxed. Health *logistics* (Attest, appointments) on; emotional inference off. Patterns limited to schedule maths. Sourceless kinds are calibrated through the day-start line. Added: exclusions, focus/exam/vacation pause, spend alert, "leave me alone" = snooze. |
| 28 | No numbers in evaluation | Targets: tap precision ≥ 80–85 %, source ≥ 55–65 %, Alt+Space p95 < 300 ms, chat first token < 1.5 s, a monthly cost target. Closed-loop replay, private synthetic injections (against hindsight leaks), AgentDojo, LongMemEval, a DE/EN suite, outage monitoring. |
| 29 | Horizontal build order | **Vertical slices**, each proving target moments (PLAN §13). |

## Pushed back
| Neon's point | My answer |
|---|---|
| "Privacy/GDPR not a constraint is false" | It's the owner's explicit decision for a single-user tool. Secret redaction (passwords, TANs, IDs) stays under ADR 0017 for safety, not compliance. |
| "Engineering size is a constraint" | The owner set it aside. Simplifications are taken only where they improve reliability (one DB, a two-level thread), not to save work. |
| "Weighted fusion of raw scores is a bug" | It was already weighted reciprocal-rank fusion. No change. |
| ADR 0013's editable markdown self-model | The owner sees and edits knowledge through generated views ("What alongra knows"). Edits go back as owner-authored corrections. One canonical store, not two. |
| A separate judge to avoid prosecutor bias | Not adopted by default. Replay compares "one run" against "investigator + short decider" and keeps whichever scores better. |
| ADR 0002 bans step limits | The unattended ceiling is a default setting the owner can lift, not a code cap. |

## Changed recommendations
- **Bank (O5/D5):** from FinTS to a **CSV/CAMT watch folder first**. FinTS doesn't work with neobanks, and PSD2 needs licensing.
- **Index encryption (O10/D10):** **no app-layer encryption**. It's all or nothing, because FTS text and vectors expose content. Rely on BitLocker, and always encrypt off-device backups.
- **Crew read access (O11/D11):** from "everything" to **scoped grants set when the agent is created, widened with one click**. Both reviewers argued for it, and egress checks reduce but don't remove the risk of a web-reading scout leaking bank or family data.

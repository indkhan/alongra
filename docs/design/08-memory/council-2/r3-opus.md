# Round 3 · Opus (final vote)

Lens: the user's trust and experience. Rule 5 applies. Four votes changed after reading the others (*changed*).

## Votes

| # | Pick | Reason |
|---|---|---|
| B1 | **b** | Accepted is how a belief became the user's word, not a different trust level. `via: accepted` still shows "you accepted". A fifth rank only adds precedence edge cases. |
| B2 | **a** *(changed)* | Content-addressed, deduplicated revisions. Exact as-of quotes after a Notion page changes are worth the disk, and frozen proofs come free. |
| B3 | **a** | The mirror holds the whole mailbox, including reset and 2FA mails. A plaintext file at a known path is an infostealer target. That is owner account safety, not privacy. Measure the no-mmap cost and keep HNSW in RAM. |
| B4 | **b** *(changed)* | Sol is right. A wrong merge quietly puts the other Ali's facts in a draft, while a missed merge costs one "Same person? Yes" on the card. |
| B5 | **c** *(changed)* | Pages are computed on open, so they cost nothing until used. The interviewer you haven't emailed yet is the page you need most. Salience ranks the lists. Bots and bulk mail are filtered out. |
| B6 | **a** | Two formal emails are not a standing procedure. I dropped my 2-diff rule in round 2. |
| B7 | **c** | Disk is cheap. "What I saw on screen last month" is a real need that 14 or 30 days misses. Ranking handles OCR noise. |
| B8 | **c** *(changed)* | Transcription is cheap. Group voice notes from non-contacts (school, project groups) are often what gets searched later. They stay fenced as evidence. |
| B9 | **b** | A 7-day expiry kills monthly habits, and never decaying piles up noise. 60 days unused, then retired and kept as history. |
| B10 | **a** | One owner, one endless thread. A retention knob can only cause accidental loss. Forget handles the specific cases. |
| B11 | **b** | This matches the agreed rule: save with Undo and a chip, ask only on ambiguity. "I move to Munich in March", told to Ride Finder, must not have to be repeated to everyone. Rules for the Crew member's job stay scoped. |
| B12 | **a** | historyId/syncToken deltas are more complete and cheaper than MCP polling, and metering arrives April 2027. Rule 4 says build now. |
| B13 | **b** | Offered once and never forced. Skipping it costs nothing. |

## B14 · Fixes to "Already agreed"

1. **"Nothing deleted" contradicts Forget.** Fix: "Compaction, eviction and decay never delete. Forget does: turns, every stored revision (B2), the index, and observations, which are rebuilt from the surviving turns." Also add the missing **7-day Undo** before the hard delete.
2. **The write firewall is missing.** Add: "Untrusted content is fenced as evidence. It can never write rules, lessons, skills, settings, or stated or accepted beliefs, and it taints any gate intent it shaped. A model cannot grant a grade. Code admission checks run first (evidence ID, span, author, account, scope, entity), then the verifier, then the weekly ≥97% audit."
3. **Soft links as recipients.** Add: "Only a hard key or a verified native thread may be a recipient."
4. **The material read set was moved to the gate ADR.** Keep the read set and revalidation before dispatch in memory (`memory_uses`), because memory is what knows a premise changed. The ADR keeps the credentials, the executor and the manual last step.
5. **Revision-checked projections are missing.** Add: "Indexes, briefs and cached contexts carry their source revisions and are checked when read. In-flight model results that started before a correction are discarded (CAS)." Without this, correct-once leaks.
6. **Absence predicates are missing.** Add: "'If X hasn't replied' fires only with proven connector coverage up to the check time."
7. **Context size.** "~48k is a ceiling. Each route's budget is set by eval."

## Three biggest remaining worries

1. **Too many wrong `noticed` facts.** A full mirror, pages for everyone, all voice notes and a 90-day screen ring add up to a huge number of extraction candidates. At 97% precision, years of data still yield hundreds of wrong facts on cards and in drafts. Measure precision **per predicate and per source**, and switch extraction on for one source at a time as each passes.
2. **Correct-once is the trust backbone and the hardest part to build.** `memory_uses` across two stores, revisions, CAS, held sends and regenerated drafts, on a laptop that sleeps mid-transaction, is a consistency problem. One miss ("I told you it moved, and you sent the old time") undoes months of trust. It needs fault-injection and crash tests in alongra-bench from day one.
3. **Confidently wrong through stale authored content and fragmented people.** An 8-month-old Notion page outranks a fresh email. With hard-key-only merges, Ali exists in three pieces. Per-predicate freshness windows, the age shown on every `Used:` item, and few, fast "Same person?" questions must ship in the first release, not later as polish.

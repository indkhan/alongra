# Memory: big-picture review (chair, after council 2)

The council answered *how to store, find and trust* memories. This review steps back: is it the best memory layer **for alongra**, and what is still missing?

## What "best for us" means

alongra is not a chatbot with memory. It is a co-worker that **acts at the source** across Gmail, Calendar, Notion and WhatsApp. So memory is judged by three things, in order:
1. **Nothing taken on is lost** (promises, intentions, open loops), and nothing outward happens on a wrong premise.
2. **It never makes the user re-explain**: people, projects, preferences and past decisions are there when the work needs them.
3. **It finds anything, exactly**, years later, across apps and languages.

Competitors each win one of these: OpenClaw and Hermes (2, by files the agent curates), Muse (2, by people pages), Supermemory (3, by connectors), Mastra and Hindsight (3, by benchmarks). None does 1. The council design does all three, and 1 is where alongra is unlike anything on the market.

## What the experiment changed

The retrieval test ([experiments/retrieval](../experiments/retrieval/README.md)) settles the search question and adds three rules the council did not state:
- **The reranker is mandatory**, not an optional deep-recall step. Without it, combining text and vector search made results worse than vectors alone.
- **Fusion is weighted and tuned on alongra-bench**, not equal-weight RRF.
- **The entity lane must resolve kinship and role words** ("mum", "my supervisor", "the landlord") through the identity table; that was the only miss left.

## What is still missing at the big-picture level

1. **A situation model ("Now").** The design remembers facts, events and promises, but alongra also needs a live picture of *the user's current situation*: active projects and their state, this week's priorities, what is waiting on whom, what is coming up. Every offer, brief and Brief Bar default reads from it. Keep it as a derived, always-fresh page per day (rebuilt by sleep-time and updated on events), cited like everything else. This is the piece that makes alongra feel like it *knows what you're doing*, not just what you said.
2. **Goals above projects.** "Get a research job by spring", "finish the thesis by April". Goals rank what matters: which offers are worth a tap, which loops to surface, what the brief leads with. Store them as stated beliefs of kind `goal`, with the projects that serve them.
3. **Memory of alongra's own work.** Which drafts the user rewrote, which offers they ignored, which Crew runs failed and why. The design has pieces (edit diffs, offer timing, receipts); make it one queryable record so alongra can answer "why do you keep getting this wrong?" and fix itself.
4. **Search moves local, §9 must follow.** With a full local copy of every app, Alt+Space can search all of Gmail, Notion, WhatsApp and Calendar instantly. §9's "Enter widens to the apps" and "Left out: a local mirror of mail and files" need updating.
5. **One memory API for every agent.** Crew, task helpers and external coding agents (T3, Claude Code, Codex) should all read memory through the same scoped `memory.*` service the council defined. Then an external agent gets a capsule, and anything it learns comes back as a proposal.

## What to simplify

- **Grades in the UI**: the user sees only words ("you said", "your Notion", "noticed"), never grade names.
- **One store engine**: core, archive and index are all SQLite with one access layer; the split is about backup and rebuild, not three technologies.
- **No memory-specific settings page.** Everything is changed where it shows (Used line, cards, chips), plus words in Alt+Space (§10).

## Build order (each step is usable on its own)

1. **Thread, commitments, intentions, beliefs with grades, the Used line, Save · Undo.** Plus the gate ADR. This alone gives the Kestrel and Ali stories.
2. **Full local copy of Gmail, Calendar and Notion, hybrid search with rerank, entity table (hard keys), Alt+Space over everything.**
3. **Thread pyramid, decision cards, sleep-time scans, briefs for tomorrow, the Now page.**
4. **Person and project cards, Brief Bar memory chips, learning from edits.**
5. **WhatsApp (after the spike), voice notes, screen text, Crew scopes, rehearsal.**
6. **Observed-fact extraction per source, each switched on only after it passes ≥ 97 % precision on alongra-bench.**

alongra-bench and the fault-injection tests are built in step 1 and gate every later step.

## Experiments to run next

| Experiment | Question | Needs |
|---|---|---|
| Retrieval at scale | Do the rankings hold at 100k+ items and with cloud embeddings and rerankers? | alongra-bench corpus, API keys |
| Extraction precision | Which model and prompt reach ≥ 97 % on observed facts and commitments, per source? | labelled sample of the owner's real mail and chats |
| Thread compression | Does the four-tier pyramid beat plain retrieval over the thread on BEAM 1M/10M? | BEAM, Mastra's OM code |
| WhatsApp spike | Can WhatsApp Web give full text history and silent voice-note download? | the agents' Chrome profile |
| Windows UIA spike | Can we read text in the Kestrel, WhatsApp, Notion and Ride Finder flows? | the sensor prototype |

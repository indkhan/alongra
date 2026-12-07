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

6. **Following up on its own (the Dot test, added 2026-12-07).** The owner's example: they emailed Mistral asking whether hackathon travel is covered; Mistral never replied; two days later Dot saw on the event page that it isn't, and said so on its own, adding that the event targets master's students, so a bachelor's student should confirm before booking. The council design would track "waiting on Mistral" and close it on a reply, but it never looks anywhere else, so it fails this test. Four additions fix it:
   - **Open questions** as their own memory kind, next to promises: the question, who could answer, where else the answer could appear, the plan or decision it blocks, and a deadline. Created from sent mail, chat and the thread when the owner asks something, and from plans that are blocked on an unknown.
   - **Watches**: for each open question, a plan of places to re-check (the reply thread on every new mail, the relevant web page daily, announcements every few days, more often as the deadline nears). Pages are fetched by the agent browser and compared with the last copy; a cheap model reads only the changed part and asks "does this answer an open question?". Run by the event router and the night shift.
   - **Consequence check**: when an answer arrives, compare it with facts about the owner (stated or authored facts only) and their plans, and write a short cited conclusion ("you're a bachelor's student; the event is for master's students, so confirm before booking").
   - **Delivery**: an answer that changes a plan or decision may tap once (it meets ADR 0018's "sure I'd act on this" rule); anything else waits for the source. The question stays open if a part remains unanswered.
   - **Goal scouting**: a stated goal that needs ongoing search ("paid HiWi in AI") is offered as a Crew member that scouts weekly.
   - **Limits**: watch only questions tied to a plan, a date or a goal; one tap per answer; watches end when the question is answered, dropped, or its date passes.

## What to simplify

- **Grades in the UI**: the user sees only words ("you said", "your Notion", "noticed"), never grade names.
- **One store engine**: core, archive and index are all SQLite with one access layer; the split is about backup and rebuild, not three technologies.
- **No memory-specific settings page.** Everything is changed where it shows (Used line, cards, chips), plus words in Alt+Space (§10).

## Build order (each step is usable on its own)

1. **Thread, commitments, intentions, beliefs with grades, the Used line, Save · Undo.** Plus the gate ADR. This alone gives the Kestrel and Ali stories.
2. **Full local copy of Gmail, Calendar and Notion, hybrid search with rerank, entity table (hard keys), Alt+Space over everything.**
3. **Thread pyramid, decision cards, sleep-time scans, briefs for tomorrow, the Now page, open questions with reply watches and web-page watches, the consequence check.**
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

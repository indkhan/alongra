# Memory: market research (2026-12-07)

The question: what do the best personal-agent memory systems do, what code can we take, and what should change in the §8 design? The user lives in Notion, Gmail, Calendar and WhatsApp. The size of the work is not a constraint; the better design wins.

## What each one does

| System | How memory works | What to learn | Code |
|---|---|---|---|
| **OpenClaw** (formerly Clawdbot) | `MEMORY.md` (curated, durable) + `memory/YYYY-MM-DD.md` daily notes. SQLite index; `memory_search` / `memory_get` on demand. A memory flush before compaction saves unwritten context. **Dreaming**: light → REM → deep sweeps; only deep promotes, and only grounded snippets that pass score, recall-count and unique-query gates. Pluggable backends (QMD = BM25 + vectors + rerank; LanceDB; Supermemory). | Promotion by evidence of use, not by guess. Flush before compaction. A plugin slot for the engine. | MIT |
| **Hermes Agent** (Nous) | Small capped `MEMORY.md` / `USER.md` always in context; every session in SQLite FTS5; writes `SKILL.md` playbooks from work it did. | **Procedural memory**: learned how-to, reusable. Hard caps on always-loaded memory. | MIT |
| **Meta Muse** (Sept 2026) | Plain-markdown memory plus an hourly job that builds a **page for every person** in your life from chats, messages and email, checking each claim against the source message and recording quote + message ID; nightly pattern review. Criticised (TIME, WIRED) for dossiers on non-users and incomplete deletion. | People pages are the feature users love; evidence-locked claims. Avoid: hidden dossiers on third parties, deletion that misses copies. | Closed |
| **Dot** (New Computer) | Long-term memory routed into every query, learned what is "said and unsaid". **Shut down Sept 2025.** | Companion memory without app context wasn't enough. | Closed |
| **Supermemory** | Hosted engine (closed) with connectors (Gmail, Drive, Notion, OneDrive, GitHub, Granola) via webhooks + 4-hourly sync; user profile split into **static** (long-term) and **dynamic** (recent); "infers, updates and forgets"; graph view. | Connectors that keep an index fresh; static/dynamic profile split. | Clients, MCP server, memory-graph view: MIT. Engine: closed (a local binary exists). |
| **Mastra Observational Memory** | Observer agent compresses the conversation into a **dated observation log** at a token threshold; Reflector garbage-collects at a larger one. ~94–95% LongMemEval (gpt-5-mini). | The best-measured way to keep **one endless thread** small: this is our "day cards", proven. | Apache-2.0 (`@mastra/memory`; check `ee/`) |
| **Zep / Graphiti** | Temporal knowledge graph: facts are edges with validity windows; new facts **invalidate** old edges instead of deleting; event time + ingestion time; BM25 + vectors + graph traversal. | Our bi-temporal knowledge table, but as a graph with automatic contradiction handling. | Apache-2.0 |
| **Hindsight** (Vectorize) | Retain / recall / reflect. Four networks (world, experience, opinion, observation). Recall runs semantic + BM25 + graph + temporal in parallel and fuses with RRF. #1 on BEAM 10M (64.1%, vendor-reported). | 4-way retrieval + fusion; "reflect" writes derived observations separately from facts. | MIT |
| **Mem0** | Extract → update (add/update/delete/noop) over vector + graph + KV. 92.5 LoCoMo / ~94 LongMemEval (vendor). | Explicit update ops on each write. | Apache-2.0 |
| **Letta** | Memory blocks in context, edited by a **sleep-time agent**; 2026 moved to git-backed memory files (MemFS). | Do the expensive thinking while idle. | Apache-2.0 |
| **Notion Lore** | Memory as Notion pages: projects → topics → memories → entities → facts; facts are subject–predicate–object with **provenance, confidence, validity window**. **Conflict scan** (incl. "supersedes") and **debt scan** (orphans, duplicates, stale, sprawl). | Maintenance scans; Notion as a human-readable home. | MIT |
| **Agent Zero Memory** (paper, Aug 2026) | Conversations, files and connected sources distilled into an events timeline, an entity–event graph, and citation-locked documents. Intent gate → source router → parallel agentic searches. **Citation lock**: an answer may cite only evidence it opened. Stale items decay, with tombstones. 95.6% LongMemEval (reported). | Citation lock; route by source; decay ≠ delete. | Paper |
| **ChatGPT / Claude / Gemini** | Saved memories + reference to past chats (ChatGPT); per-project memory, import/export (Claude); Google-account context, live Gmail/Calendar (Gemini). | Baseline users expect; editable list. | Closed |

## Research that matters for the design

- **"Memory Is a Derivation"** (NYU, Sept 2026): 59–89% of unsupported memories still get admitted, even with verification. Auto-learned facts are often wrong, so derived facts need their evidence attached and must stay below what the user said.
- **Benchmarks**: LongMemEval and LoCoMo are saturating (92–96%, mostly vendor-reported). BEAM (ICLR 2026, up to 10M tokens) is the one that matches "one thread for years"; the best there is hybrid retrieval (Hindsight). Every top system uses **hybrid retrieval** (lexical + embeddings + graph + time, fused, often reranked). None relies on text search alone.

## What our design already does better than all of them

- A **commitment register** (owed by alongra, by you, by others; promise vs maybe; auto-close). No competitor has this.
- **Bi-temporal facts**, correct-once propagation, Forget that reaches receipts, Crew and backups.
- **Approvals tied to the exact facts** used; rehearsal without hindsight.
- **Local and encrypted**, privacy gateway, no hidden dossier.

## Sources

[OpenClaw memory](https://docs.openclaw.ai/concepts/memory) · [OpenClaw dreaming](https://docs.openclaw.ai/concepts/dreaming) · [OpenClaw memory plugins](https://www.betterclaw.io/blog/openclaw-memory-plugins-compared) · [Hermes Agent](https://hermes-agent.nousresearch.com/docs) · [TIME on Muse](https://time.com/article/2026/10/06/meta-muse-ai-agent-privacy/) · [Muse memory files](https://daily.dev/posts/i-asked-meta-s-muse-for-its-filesystem-and-it-sent-me-6-8-gb-vdevyqj0t) · [Dot (Fast Company)](https://fastcompany.com/91142350/dot-an-ai-companion-app-designed-by-an-apple-alum-launches-in-the-app-store) · [Supermemory connectors](https://supermemory.ai/docs/connectors) · [Supermemory research report](https://lin-guanguo.github.io/llm-memory-research/supermemory.research/) · [Mastra Observational Memory](https://mastra.ai/research/observational-memory) · [Graphiti](https://github.com/getzep/graphiti) · [Hindsight](https://github.com/vectorize-io/hindsight) · [Hindsight on BEAM](https://hindsight.vectorize.io/blog/2026/04/02/beam-sota) · [Letta sleep-time](https://letta.com/blog/sleep-time-compute) · [Notion Lore](https://notion.com/blog/building-shared-memory-for-ai-agents-in-notion) · [Agent Zero Memory](https://arxiv.org/pdf/2608.29606) · [Memory Is a Derivation](https://arxiv.org/pdf/2609.36130) · [Benchmarks 2026](https://mem0.ai/blog/state-of-ai-agent-memory-2026) · [BEAM](https://arxiv.org/abs/2510.27246)

# Memory: honest review and what the owner wants (2026-12-10)

Inputs: issues [#9](https://github.com/indkhan/alongra/issues/9), [#10](https://github.com/indkhan/alongra/issues/10) (with all comments), [#11](https://github.com/indkhan/alongra/issues/11), plans v1–v4, and 2026 market and research sources (listed at the end).

## 1. Review in short

- **Right and backed by evidence:** a raw local mirror plus hybrid search with rerank. Retrieval quality moves accuracy far more than clever writing ([2603.02473](https://arxiv.org/abs/2603.02473)). Also right: evidence written only by code, the executor gate on outward effects, and loops/open questions/follow-up as the core. No competitor has a commitment register.
- **Fair part of the "2023 RAG" critique:** the memory path is still sync → chunk → embed → BM25 + vectors → rerank → the model pulls. The 2026 market added four things we barely have:
  1. memory that forms and consolidates itself (OpenClaw, Letta dreaming);
  2. learning procedures from outcomes (Hermes, Letta, LangChain);
  3. knowing *when* to recall (Muse Active Memory);
  4. plain pages the model edits (Letta, Claude Code, OpenClaw, Hermes, LangChain).
- **Over-built:** v4 *says* "the model is the ceiling" but specifies coaching everywhere: 25 `memory.*` tools, 10 loop states × 9 facets, per-facet recipes, a digest cadence, fast-path rules, three context zones, taint plus entailment on everything. Every review added mechanisms and none removed any. Issue #10 adds about 70 more.
- **Under-built:** the part that makes memory smart is one line, "a strong model decides." That covers what is worth remembering, the current state as things change (best published current-state accuracy is 0.36, [StateMemBench](https://arxiv.org/abs/2608.19652)), recall of what the model doesn't know to ask for, and learning from its own work.
- **Lost between versions:** the *Now* situation page, goals as the ranking signal, and memory of alongra's own work (BIG-PICTURE, council 2).
- **No product code exists.** The only evidence is 203 synthetic documents and the screen probes.

Keepers from the issues:
- **#11:** split everything into *invariants* (code), *context* (what the model needs) and *coaching* (must prove itself). Apply this to the plan itself.
- **#9 and Graphiti PR 2025:** every derived layer is a place where Forget can silently fail, so fewer derived layers are better.
- **#10:** trace a fact through stored → found → packed → used → correct, and fix the first failing stage before adding anything bigger.
- **LangChain:** memory is files; the hard part is pruning. It names four learning signals: a seed, feedback, outcomes and discovery. Proactivity is a heartbeat plus schedules the agent creates itself. Guardrails go in code.

## 2. What the owner wants (2026-12-10)

**Three feelings, in one sentence:** it never asks me twice, it notices before I do, and so it gets better at my stuff every week.

**What it knows and how it says so:**
- Anything the owner said is *sure*.
- Anything it learned by itself (habits, procedures, what to watch) says where it learned it: from the owner's behaviour, from a source, or from its own reasoning.
- A view of "what it knows about me" is fine but secondary. It should be clear from the answers.

**Moments that define success:**
1. **Mistral follow-up.** The owner asked by email whether travel is reimbursed and got no reply. alongra knows this matters to the owner, re-checks on its own (mail, event page), finds the answer elsewhere, and says what it means.
2. **User-study recording.** The owner asked someone for a recording. A *different* person sends a 10-minute audio saying "here's my recording". alongra connects it to the open ask and offers to run the owner's usual procedure (for example, the T3 Code session).
3. **Standing watch on request.** "Keep checking my webmail": it checks every few days and tells the owner about deadlines, nicely.
4. **Connecting things from different places.** It knows a fact that lives in only one place (an exam, or the Businessplan School final on 13 January) and flags the clash with a plan elsewhere (the Metz event). Example: the owner's screenshot, where an assistant corrected its own Metz recommendation because the final is that evening.
5. **Learning how the owner does things.** "You did this; this is how you do it; I can take over and do it your way." It becomes standing only when the owner accepts.

**Bar:** do what Dot, Muse and Grok Bot do, but better.

## 3. How we proceed (agreed 2026-12-10)

Stop iterating on paper. Build a **rough v1**, then run this loop:
1. The owner uses it on real data.
2. Claude reads the traces and misses.
3. We fix the first failing stage, and real data decides the schema.

The five moments above are v1's acceptance tests. No new plan version until v1 runs.

## Sources

- [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/)
- [LangChain: Building Persistent Agents](https://www.langchain.com/blog/building-persistent-agents)
- [Graphiti PR 2025](https://github.com/getzep/graphiti/pull/2025)
- [2603.02473](https://arxiv.org/abs/2603.02473)
- [StateMemBench](https://arxiv.org/abs/2608.19652)
- [LeanMem](https://arxiv.org/abs/2608.03463)
- [MemCompile](https://arxiv.org/abs/2610.23313)
- [Always-On Agents survey](https://arxiv.org/abs/2606.30306)

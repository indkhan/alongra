# Memory council 2: brief

You are on a council designing **memory for alongra**, a Windows desktop co-worker. Read these files first, in this order:

1. `README.md` (what alongra is)
2. `docs/spec.md` (architecture, use cases UC1–UC3)
3. `docs/ux.md` (all decided UX; §8 Memory and §9 Search & history matter most)
4. `docs/adr/0013-memory.md`, `docs/adr/0015-local-execution-cloud-models.md`, `docs/adr/0018-offer-timing-coworker.md`, `docs/adr/0019-crew-model.md`, `docs/adr/0022-tools-direct-and-code-mode.md`
5. `docs/design/08-memory/memory-decisions.html` (the current memory design: agreed core, 11 open decisions, earlier council record)
6. `docs/design/08-memory/market-research-2026-12.md` (competitors: OpenClaw, Hermes, Meta Muse, Supermemory, Mastra Observational Memory, Graphiti, Hindsight, Mem0, Letta, Notion Lore, Agent Zero Memory; and the "Memory Is a Derivation" finding)

## The user's rules for this design

1. **It must be the best** personal-agent memory available, better than OpenClaw, Muse, Dot, Supermemory and the rest, for alongra's use case.
2. **We may take code** from open-source projects (check the license; MIT/Apache are fine).
3. **It must fit our use case**: one person, one endless thread with alongra, a Windows laptop, models in the cloud, execution local. The user lives in **Notion** (as their own context/knowledge base), **Gmail**, **Google Calendar** and **WhatsApp**, plus the browser and files. alongra makes proactive offers at the source (the pill), runs jobs with agents and Crew members, and nothing outward happens without the approval gate.
4. **Size of work is not a constraint.** There are unlimited engineers. If one option is small but worse and another is very big but better, choose the better one.
5. **Built for one user: the owner.** Privacy, GDPR and third-party data rules are **not** design constraints (user, 2026-12-07). Do not trade quality away for privacy. Keep only what serves quality and safety of actions: secrets out of model calls, prompt-injected content treated as evidence not instructions, the approval gate.

## The perspectives to cover

Think about memory from every angle, not just storage:
- the user's day (what they notice, feel, trust; Kestrel, Ali, Ride Finder stories in the brief)
- what to remember, from which sources, and what never to remember
- learning: stated vs. observed vs. inferred; how wrong memories get in and how they get out
- retrieval quality over years (one thread, BEAM-scale), and speed
- people, projects and identity across apps
- time: facts that change, commitments, deadlines, "what did we decide in March"
- procedural memory (how the user does things)
- proactivity: memory that prepares things before they are asked for
- Crew and agents: who sees what
- security of actions: prompt injection through remembered content, secrets
- cost and latency with cloud models
- deletion, correction, backup, device loss, export
- how we measure that it works (benchmarks + our own evals)
- what the user sees of memory in the UI (the user rejects panels, modals, inboxes, overlays; likes things that grow from the pill, real results with "Open in app", quiet by default)

## Ground rules

- Write only your own file in `docs/design/08-memory/council-2/`. Do not edit any other file. Do not commit.
- Be concrete: data model, pipelines, what runs when, what code to take from where (with license), what the user sees.
- Say plainly where you disagree with the current design or with other members.

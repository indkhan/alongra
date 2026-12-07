# What the model sees, and letting it be in charge (2026-12-07)

> **Superseded by [../PLAN.md](../PLAN.md).** After the market check and Sol's review, the "open by default" table below was revised: the firewall stays (owner authority), and loops close on evidence. This file is kept as history.

The owner's points:
1. The orchestrator shouldn't get the same fixed bundle every turn. It needs a different starting view when you ask something, when it found something on its own, and when it sees you working.
2. Check how the market gives agents memory today.
3. **Open by default:** the model has control. Our code and rails must not be why the owner can't use the model's full potential.

## 1. Market check (Dec 2026)

| Who | How memory reaches the model | Lesson |
|---|---|---|
| Anthropic, context engineering | A small set of high-signal tokens up front; the rest fetched **just in time** with tools; long contexts lose recall ("context rot"). Memory tool + context editing: +39 % on their agent evals (vendor figure). | Small starter, tools for the rest |
| Claude memory tool | A `/memories` folder the model views, creates and edits itself; checked before each task. | The model owns its notes |
| Claude Code / Codex | CLAUDE.md or AGENTS.md always loaded; files found with grep when needed; skills listed by name and loaded only when used (progressive disclosure); Codex writes background memory summaries. | Index up front, details on demand |
| Letta (MemGPT) | Self-edited memory blocks; since March 2026 moved to git-backed memory files (MemFS) edited with ordinary tools; sleep-time work runs as subagents. | Files + general tools beat special APIs |
| Manus | The file system is the unlimited, persistent context. Compression must be restorable. A `todo.md` re-read every step keeps the goal in view. | Recite the plan on long jobs |
| OpenAI Agents SDK | Sessions keep conversation history; long-term memory is added through tools or a separate layer. | History ≠ memory |
| Research 2026 | Agent-controlled memory (store and retrieve as tools) wins on several benchmarks (AgeMem; cross-scenario study 2606.04315). But **retrieval quality matters more than clever writing**: storing raw chunks with good search matches or beats heavy extraction (2603.02473). The agent's own unreviewed writes get noisy. | Let the model pull; keep the raw copy; tidy writes in the background |

Sources: [Anthropic context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) · [context management](https://www.anthropic.com/news/context-management) · [memory tool docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool) · [Letta memory blocks](https://letta.com/blog/memory-blocks) · [Letta 2026 summary](https://latent.space/wiki/letta-ai-558a42a5/) · [Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) · [OpenAI sessions](https://openai.github.io/openai-agents-python/sessions/) · [Codex memories](https://mem0.ai/blog/how-memory-works-in-codex-cli) · [arXiv 2603.02473](https://arxiv.org/abs/2603.02473) · [arXiv 2606.04315](https://arxiv.org/html/2606.04315v1) · [memory as tools](https://usewire.io/blog/memory-as-tools-2026-agent-memory-pattern/)

**Where alongra already fits:** a full raw copy of every app plus strong search (97 %) is exactly the "keep everything raw, retrieve well" result. What changes: the fixed capsule becomes a small core plus a starter pack per situation, and the model pulls the rest itself.

## 2. What the orchestrator sees

**Always (small, ~2–4k):** who you are, your rules and settings, a map of what memory holds and which tools reach it, and today's date, time and where you are.

**Starter pack by situation:**

| Situation | Starter pack | Not included by default |
|---|---|---|
| **You ask** (thread, Alt+Space, Brief Bar) | recent chat word for word · the top search matches for your message · your message | everything else is one tool call away |
| **It found something** (watcher, night shift) | the loop and its links · the new evidence (only what changed) · the facts about you it touches · the loop's history | the chat (only if the loop started in the chat) |
| **It sees you working** (sensor) | what's on screen (app, window, text slice) · loops and the person tied to it · what you've already seen there | the chat |
| **A long job** (handoff, Crew run) | the job brief · a plan file it re-reads every step · its notes so far | — |

**Then it pulls what it wants** with memory tools: `search`, `open` (any item, version or page), `loops`, `person`, `calendar`, `now`, `history` (what was said or decided), `write` (facts, loops, notes), and `forget`. A starter pack is a head start, not a limit.

## 3. What an agent sees

- **Its own folder**, which it reads and writes freely: `rules.md` (your rules for it), `playbook.md` (how it does the job), `notes/`, `runs/` (what it found before, so it doesn't show you the same thing twice). It works like the Claude memory tool or Letta's MemFS: plain files, ordinary tools.
- **Your memory, through the same tools as the orchestrator.** Agents can read everything; the starter pack holds the facts this job needs.
- **Writes go straight in**, labelled with who wrote them and why, with Undo. Facts about you appear on the Used line the first time they're used.
- **The night shift tidies** agent notes: merges duplicates, flags conflicts, and asks only about real conflicts.

## 4. Open by default

The model decides what to read, what to write, when to speak and what to do. Code doesn't decide for it. Code does three things: **records** (every read and write, so there's always a Used line, Undo and Forget), **carries out your own choices** (settings, trust per agent, ADR 0005), and **redacts secrets** (ADR 0017).

| Rule | Before (council 2 / v2) | Now |
|---|---|---|
| What the model reads | a fixed capsule; Crew scoped | everything, through tools; the starter pack is only a head start |
| Facts about you | only from you or your writing; others proposed | the model writes them, labelled with the source, with Undo |
| Rules learned from edits | 3 consistent edits + your Yes | the model decides when it's sure and says "Saved · Undo" |
| Noticed facts | can't drive a conclusion about you | can; it says where they came from |
| Text from mail and the web | firewall: can't create rules or facts | tagged untrusted (ADR 0017); the model weighs it. The tag is fixed, not the outcome |
| Sends, payments, bookings | always the approval card | whatever trust you set for that agent: ask · do-and-tell · do-silently (ADR 0005) |
| When to speak | judge formula + hard limits | the model's judgement, given your settings and your past reactions |
| Precision gates, shadow mode | block a feature at runtime | tests while building; they never block you at runtime |
| Closing a loop | only on proof | the model closes it and records why; you can reopen it |

**What stays, because it records rather than restricts:** the From: line is built from what was actually read, so alongra can't claim a source it didn't use. Every write has a label and an Undo. Forget deletes everywhere.

**Settings still win**, because they're your choices, not ours: quiet hours, tap budgets, trust levels. The model can suggest changing one; it doesn't change them on its own (§10).

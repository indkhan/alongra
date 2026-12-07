# How agents get context and memory today (Claude's check, 2026-12-07)

| Product | Always loaded | Fetched on demand | Who writes memory | Background work |
|---|---|---|---|---|
| **OpenClaw** | AGENTS.md, SOUL.md, USER.md each session (USER.md capped at 4k characters; all bootstrap files 60k); MEMORY.md only in the private main session; today's and yesterday's daily log | `memory_search` (semantic chunks of about 400 tokens) and `memory_get` over all memory files | the agent edits the files | "dreaming" promotes notes to MEMORY.md |
| **Hermes Agent** | MEMORY.md (~2,200 chars) + USER.md (~1,375 chars) as a **frozen snapshot** at session start | `session_search`: FTS5 over every past session in SQLite | the agent, through a `memory` tool (add, replace, remove) | a background fork after turns saves memories and skills without blocking the reply. Procedures go into **skills**, not memory |
| **Claude Code / memory tool** | CLAUDE.md + the MEMORY.md index | grep and glob; memory files; skills loaded by name only when used | the user (CLAUDE.md) and the model (auto memory) | — |
| **Codex** | AGENTS.md, layered by folder | files | the model | background summaries of past sessions into `~/.codex/memories` |
| **Letta** | memory blocks | archival search | the agent; since March 2026 through git-backed files and ordinary tools (MemFS) | sleep-time subagents |
| **Manus** | the task and the todo.md, re-read every step | the file system as unlimited context | the agent | — |
| **Meta Muse** | not public | memory files the user can inspect | the agent; **person pages rebuilt hourly** (facts, history, shared context, open threads) | hourly page builder; a separate permission checker ("Sentinel") decides on actions |

## What they agree on
1. **A small, stable core in every session**, a few thousand characters. It's frozen at session start so prompt caching works.
2. **Everything else through search tools** the model calls itself.
3. **The model edits its own memory with a tool**, and a background pass tidies it.
4. **Procedures live apart from facts** (skills, playbooks).
5. **Something pushes, not just pulls:** OpenClaw loads today's and yesterday's log, Muse refreshes person pages hourly, and Manus re-reads the plan. A model only searches for what it already knows to ask about.

## The risk the market learned the hard way
Memory poisoning: one malicious write persists and returns in later sessions. MPBench measured about 50 % attack success. Agents that write memory more aggressively are more exploitable. Single-session injection defences don't cover it. Plain-text workspace files (the OpenClaw pattern) are a named target. Sources: [arXiv 2606.04329](https://arxiv.org/abs/2606.04329) · [Bad Memory, arXiv 2607.14611](https://arxiv.org/abs/2607.14611) · [Forcepoint](https://www.forcepoint.com/blog/x-labs/persistent-memory-poisoning-ai-agents).

Sources: [OpenClaw workspace](https://docs.openclaw.ai/concepts/agent-workspace) · [Hermes memory](https://hermes-agent.nousresearch.com/docs/user-guide/features/memory) · [Muse person pages (Tom's Guide)](https://www.tomsguide.com/ai/meta-muse-can-keep-files-on-people-who-have-never-used-it-heres-what-i-found) · [Muse memory](https://www.aiagentslibrary.com/blog/meta-muse-memory/) · [Anthropic context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) · [Claude memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool) · [Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) · [Codex memories](https://mem0.ai/blog/how-memory-works-in-codex-cli) · [Letta 2026](https://latent.space/wiki/letta-ai-558a42a5/)

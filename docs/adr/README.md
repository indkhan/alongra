# Architecture Decision Records

One file per decision. Format: Context → Decision → Consequences. To change a decision, add a new ADR that supersedes the old one; don't rewrite history.

| # | Decision | Status |
|---|---|---|
| [0001](0001-one-orchestrator-no-chats.md) | One orchestrator, no chats — task cards over one log | Accepted |
| [0002](0002-breathing-room.md) | Breathing room: capabilities, not scripted workflows | Accepted |
| [0003](0003-draft-by-cost.md) | Draft by cost, with context prefetch | Accepted (amended by 0031) |
| [0004](0004-commit-gate.md) | Commit gate: hard for APIs, soft for browser, schedulable | Accepted (amended by 0031) |
| [0005](0005-trust-per-agent.md) | Trust lives in each agent's definition | Accepted (amended by 0031) |
| [0006](0006-pill-and-handoff.md) | The pill is both proactive surface and command bar; handoff is a verb | Accepted |
| [0007](0007-return-to-source-delivery.md) | Initiative results are delivered when I return to the source | Accepted (one row superseded by 0018) |
| [0008](0008-sensing.md) | Four sensors, UI Automation first, screenshots on demand | Accepted (amended by 0025, 0028) |
| [0009](0009-stack.md) | TypeScript worker + Electron UI + Rust sensor + SQLite | Accepted |
| [0010](0010-environments.md) | WSL for terminal, native Chrome on virtual desktop 2 for browser | Accepted (amended by 0021, 0026) |
| [0011](0011-coding-delegation.md) | Coding is delegated to T3 Code / Claude Code / Codex | Accepted (amended by 0031) |
| [0012](0012-model-agnostic-brains.md) | Provider-agnostic models ("brains") | Accepted (amended by 0020) |
| [0013](0013-memory.md) | Markdown self-model + SQLite logs, distilled on completion | Superseded by 0023 |
| [0014](0014-crew.md) | Crew: user-owned persistent agents as markdown files | Accepted (amended by 0019) |
| [0015](0015-local-execution-cloud-models.md) | Local execution, cloud models, no data restrictions by default | Accepted |
| [0016](0016-whatsapp-web.md) | WhatsApp via WhatsApp Web in the agent browser | Superseded by 0027 |
| [0017](0017-prompt-injection-minimal.md) | Prompt injection: minimal mitigation in v1 | Accepted (amended by 0031) |
| [0018](0018-offer-timing-coworker.md) | Offer timing: at the source, plus confident taps; one reminder, then retire | Accepted (amended by 0025, 0031) |
| [0019](0019-crew-model.md) | Crew model: alongra owns the relationship, Crew owns the work; direct talk, quiet Crew, rehearsal | Accepted (amended by 0028, 0031) |
| [0020](0020-brains-and-routing.md) | Brains via official harnesses or APIs; strong orchestrator, implementer pool, mostly deterministic watcher | Accepted (amended by 0024, 0025, 0028) |
| [0021](0021-environments-on-demand.md) | Environments on demand; agents may use the laptop terminal under trust and the gate | Accepted (amended by 0026) |
| [0022](0022-tools-direct-and-code-mode.md) | Tools: direct calls for single actions, code mode for bulk; orchestrator chooses | Accepted (amended by 0029, 0031) |
| [0023](0023-memory-record-notebook-loops.md) | Memory: record (code writes), notebook pages (model writes, sourced lines), loops/watches/fixed points; triage, consider, heartbeat, dream | Accepted (amended by 0031) |
| [0024](0024-ai-call-categories.md) | AI calls by category (Quick, Orchestrator, Deep, Search, Listening) as settings; Quick reads every incoming item | Accepted (amended by 0025, 0028) |
| [0025](0025-screen-to-offer.md) | Screen to offer: Quick reads every screen segment; screenshots when useful; five v1 help kinds incl. "about to do it, so I did it"; learned offer gate | Accepted (amended by 0031) |
| [0026](0026-agent-computers-and-grants.md) | Agent computers and grants: headless Chrome, own Windows session (MXC), PowerShell; Windows only; orchestrator grants freely | Accepted |
| [0027](0027-whatsapp-wacli-read-only.md) | WhatsApp through wacli, read-only; never marks read; replies open prefilled for the owner to send | Accepted |
| [0028](0028-meetings.md) | Meetings and calls: owner's notetaker (Wispr Flow) first, own capture of every real call as fallback | Accepted |
| [0029](0029-any-mcp-and-github.md) | Connect anything with an MCP server; GitHub in v1 | Accepted |
| [0030](0030-alongra-browser-and-passwords.md) | alongra's own always-signed-in browser and a Passwords page (Credential Manager, TOTP, Chrome import) | Accepted |
| [0031](0031-handoffs-and-memory.md) | Handoffs, scoped authority, sourced memory, recovery and delivery | Accepted |
| [0032](0032-general-capabilities.md) | General capabilities, minimal prompts and evaluation on unfamiliar work | Accepted |
| [0033](0033-subscription-models.md) | Subscription connections and model choices | Accepted |

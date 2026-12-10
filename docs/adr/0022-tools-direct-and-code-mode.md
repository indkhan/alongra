# 0022 — Tools: direct calls and code mode, chosen per task

- Status: Accepted (amended by [0029](0029-any-mcp-and-github.md))
- Date: 2026-12-07

## Context
Loading every connector tool into the model, and pushing every result through it, is slow and costly on big inboxes and workspaces. That matters even more with cheap implementer models (ADR 0020). Anthropic ("code execution with MCP") and Cloudflare ("Code Mode") show that letting the agent write a small script which calls the tools cuts tokens by about 98% on bulk work.

## Decision
- **alongra exposes one MCP server** to every brain (SDK, app-server, agy, API models). It has a small core that is always loaded:
  - `ask`, `commit.request`, `memory.read`/`write`, `task.post`;
  - `tools.search` and `tools.run_code`.
- **Direct calls for single actions:** reply to one email, read one thread, add one event, update one Notion page.
- **Code mode for search, filter and bulk work:**
  - Gmail, Calendar, Notion, WhatsApp and files are generated as a typed code library.
  - The agent finds functions with `tools.search` and writes a short script.
  - The script runs in a local sandbox with limited permissions. The data is filtered on the laptop, and only the result goes to the model.
- **The orchestrator chooses** direct or code mode for each step.
- **The gate still applies.** Outward calls inside a script (send, post, update) become pending commits, so they never fire straight from code.
- **Skills:** scripts that worked are saved and reused, especially by Crew members, so cheap models write less new code.

## Consequences
- It is more private: raw mail and pages stay on the laptop on bulk tasks.
- It needs a local sandbox runtime and a generator for the typed library.
- A job's steps show each script in plain words ("listed 212 projects, kept 3 untouched for 2+ weeks").

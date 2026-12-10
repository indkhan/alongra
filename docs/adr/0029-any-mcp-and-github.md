# 0029 — Connect anything with an MCP server; GitHub in v1

- Status: Accepted
- Date: 2026-12-10
- Amends: spec §12 (connectors), [0022](0022-tools-direct-and-code-mode.md)

## Context
The owner wants v1 to connect to all their things. A connector built by hand for each service doesn't scale, and most services now ship an MCP server.

## Decision
- **Settings › Accounts has "Add MCP server".** The owner pastes a URL (remote, with OAuth sign-in in alongra's browser) or a command (local stdio), names it, and it's done. Saying it works too ("connect my Linear").
- **An added server's tools join the typed code library** (ADR 0022). Agents find them through `tools.search` and call them directly or from code mode.
- **Writes follow trust** (ADR 0005). Every new server starts at "ask" for anything that changes something outside.
- **Keeping up to date:** an added server is a tool, not a feed. alongra keeps up with it through watches (ADR 0023). The orchestrator can make a watch that calls a list or search tool on a schedule; code diffs the result, and only changes reach triage.
- **GitHub in v1** through GitHub's official MCP server. A standing watch on notifications, issues and PRs feeds the record, so they become loops like mail does.
- The fixed connectors (Gmail, Calendar, Notion, WhatsApp, meeting sources) stay built in, because memory needs their full history and change feeds.

## Consequences
- The setup wizard's Apps step and Settings › Accounts list added servers with their status. A broken or logged-out server becomes a calm Needs you card only when a job needs it.
- Receipts name the server and tool used.

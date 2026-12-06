# 0003 — Draft by cost, with context prefetch

- Status: Accepted
- Date: 2026-12-06

## Context
Asking before every piece of work means two interruptions per task (approve the pitch, then approve the result). Doing everything speculatively wastes effort on work I'd toss.

## Decision
When alongra takes **initiative** (not when I hand something off):
1. **Always prefetch relevant context first** — cheap, read-only lookups (Notion, mail thread, calendar, files, the source itself) so any offer is specific.
2. **Small work** (quick, cheap, nothing leaves the machine — e.g. a reply draft, a calendar slot): **do it, then offer the result** ("Reply ready — send?").
3. **Big or slow work** (long transcription, researching many people, a coding session): **ask first**, with a concrete, context-informed offer ("Get Ali's 15-min audio, transcribe it and run it through the case repo?").
- No budgets. The model judges small vs big. I can override per task type ("always just do X").

## Consequences
- Offers are concrete because prefetch already happened.
- Small drafts are created without approval → they must be reversible and local (drafts, staged changes).

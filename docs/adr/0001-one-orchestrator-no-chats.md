# 0001 — One orchestrator, no chats

- Status: Accepted
- Date: 2026-12-06

## Context
Chat apps force a new conversation per topic and re-briefing every time. Separate "intent" threads would recreate a chat list. But a single interleaved feed becomes unreadable when several tasks run at once.

## Decision
- I talk to **one orchestrator**, in **one continuous relationship**. No chat list; I never open or switch chats.
- Running work appears as a small set of **task cards** (Needs you · Running · Ready). A card is a temporary view with its own scoped context, artifacts and reply box; replying there just scopes my message for the orchestrator.
- Everything is stored in **one event log**. Workstreams/tasks are labels over that log.
- Each orchestrator turn **compiles** its context (Now card + relevant memory + active task summaries + recent log), so the endless relationship stays coherent.
- Finished cards are distilled into memory and leave the board; their logs stay searchable.

## Consequences
- Need a good context compiler and task routing ("about the launch…" → right task).
- No "old chats" UI; history is reached through search and memory.
- I can still address an agent directly (`@name`) or open a card's live view.

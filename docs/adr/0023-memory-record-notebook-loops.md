# 0023 — Memory: record, notebook, loops and watches

- Status: Accepted
- Date: 2026-12-10
- Supersedes: [0013](0013-memory.md)
- Details: [memory-v1-draft.md](../design/08-memory/memory-v1-draft.md) · review: [2026-12-10-review-and-wants.md](../design/08-memory/2026-12-10-review-and-wants.md)

## Context
Four plan versions (v1–v4) grew into a hand-built schema (claims, grades, 10 loop states × 9 facets, 25 tools, taint, entailment) with no code and no tests on real data. Research and the market point another way:
- raw storage plus good retrieval matches heavy fact extraction;
- the leading agents keep what they know as pages the model edits itself (Letta, OpenClaw, Hermes, Claude Code, LangChain), with nightly consolidation and a quick recall step before answering.

The owner wants three things: it never asks twice, it notices before the owner does, and it gets better every week.

## Decision
- **Three memories:**
  - **Record:** every item from every source, kept exactly. Code writes it, and only code. SQLite with words + meaning search and a reranker.
  - **Notebook:** Markdown pages the model writes, under git.
    - `me`, `rules`, `now` and `index` are always loaded.
    - people, projects, procedures (`SKILL.md`), lessons and the journal load on demand.
    - Every line carries a source tag: `[you:date]`, `[src:id]` or `[learned:…]`. Owner lines can't be overwritten by learned ones.
  - **Loops, watches and fixed points:** structured rows, because code schedules and checks them. Fixed points (dated commitments) record what replaced what.
- **Four runs:**
  - **triage:** reads every email, message and Notion change;
  - **consider:** works out what an item means for the owner;
  - **heartbeat:** every ~30 min: due watches, and follow-up on open loops;
  - **dream:** nightly: updates the notebook, learns procedures, prunes.
- **`ask` checks memory before asking the owner.** The owner's answer is saved with `[you:date]`.
- **Code guarantees only:**
  - owner authority (rules, grants and trust change only in runs the owner started);
  - true records (only code writes the record; notebook lines need valid tags);
  - authorized effects (ADR 0004/0005);
  - attention (ADR 0018);
  - Forget reaching everything.
- **Built in four steps, each used and checked before the next,** until the whole design runs:
  1. Gmail/Calendar/Notion, notebook, chat, `ask`, Forget;
  2. WhatsApp, triage, loops, heartbeat, watches, site checks;
  3. dream and fixed points;
  4. screen moments and procedures.

## Consequences
- PLAN.md v4 becomes history. D1–D5 and the owner's corrections (no spend cap, Windows quiet, 14-day screen text, no extension, site checks) still stand.
- Every run writes a trace. Fixes go to the first stage that failed: stored → found → loaded → used → right.
- The owner can read and undo anything alongra knows. There is no separate memory screen; "what it knows" is clear from answers (ux §8).
- Risks:
  - pages drifting or bloating (size caps, dream gates);
  - concurrent writers (one writer per page, dream on its own branch);
  - learning procedures from the screen is unproven, so it is last in the order.

# 0019 — Crew model: alongra owns the relationship, Crew owns the work

- Status: Accepted (amended by [0028](0028-meetings.md): local transcription allowed)
- Date: 2026-12-06
- Amends: [0014](0014-crew.md) (creation, reporting, talking directly)

## Context
ADR 0014 defined Crew as persistent markdown agents that report through the orchestrator. Designing UX §7 raised more needs:
- talking to a Crew member directly, not only through alongra;
- Crew members that stay quiet until I check on them (e.g. a ride finder);
- creating one from scratch, not only from finished work;
- keeping direct and orchestrator conversations consistent.

We looked at Grok Bot, OpenAI Dots, Meta Muse, Gemini Spark, OpenClaw, Hermes Agent and OpenDots. The goal was the best fit for one person with a co-worker next to them, not a mix of their features. GPT-6.2 Sol gave an independent second opinion twice.

## Decision

**Roles**
- **alongra (orchestrator)** owns the relationship. It is the main way I talk. It notices things, offers, routes work and hands back results.
- **Crew members** own the work. Each is a named owner of one standing job with a clear finish line.
- Only Crew members have an identity (name, look, status). Short-lived task agents stay invisible inside their task card.

**Jobs are the shared record**
- Every piece of work is a **job** with one record: what was asked, status, result, pending approval or ask.
- **Every job has exactly one owner.** If I ask alongra for something a Crew member is already doing, alongra opens that job instead of starting another.
- Overlap: alongra names one owner. If I redirect it, alongra offers "always use <name> for this".

**Two ways to talk, both into the same work**
- Through alongra, from the pill. This is the main way. Requests are routed, and the card says who took the work.
- Directly: `@name` in the pill, or a click on the agent wall, opens that Crew member's page from the pill. The page holds its instructions, its jobs, and a box to talk to it.
- What I say goes into the current job, or becomes a new job or a standing instruction.
- Both ways read and write the same job record. There is no separate chat history and no chat list.

**Memory**
- **The Crew member** keeps its standing instructions: job, triggers, sources, trust, approved lessons, examples.
- **A job** keeps its own facts ("after six *tonight*").
- **Shared "about me" memory** gets a fact only when I choose to keep it ("I *usually* leave after six").
- A correction fixes the current job right away. alongra then offers to make it a standing rule. I can see and remove lessons on the Crew member's card.

**Creating one**
- From real work: **"Handle this next time"** on a good result. That result becomes the example.
- From scratch: **"New Crew member"**, described in words. alongra can also propose one as an offer.
- Both end in the same small card: what it does · when it starts · what it can look at · when it involves me. The name and look come after the job.

**Rehearsal before triggers go live**
- A new Crew member shows real recent moments when it *would have* acted, including a near miss. I correct the calls, and it shows the rewritten rule in my words.
- If there are too few real moments to show, it takes only direct requests until a rehearsal is possible.
- Any change that makes it act more often goes through rehearsal again.

**Reporting: "Bring updates to me" (per Crew member)**
- **On (default):** alongra brings its offers and results to me using the ADR 0018 rules. It offers at the source, taps elsewhere only when sure, and results wait.
- **Off (quiet):** it never starts contact, not even for urgent finds. Results, asks, blockers and approvals wait on its page and job cards. alongra answers if I ask ("anything from Ride Finder?"), and the agent wall still shows it working.
- The only exception is a condition I put in the job myself ("tell me if a ride is under €20").
- If something expires while it's quiet, it tells me what I missed when I open it.

**Trust and gate are unchanged (ADR 0004, 0005)**
- Trust decides *how* a job runs: **ask** waits to start, **do-and-tell** leaves a receipt, **do-silently** keeps an inspectable record.
- Reporting decides *whether it reaches out* to me.
- Sending, paying and posting always wait at the gate.
- If a Crew member needs a new source or more access, it asks for exactly that one thing.

**Pause and retire**
- **Pause** stops it taking new work.
- **Retire**:
  - turns off its triggers, stops active work and cancels pending requests;
  - keeps results, receipts and commitments it already made (e.g. a booking) visible;
  - lets me move a useful rule to another Crew member.

**Not in v1**
- a bot marketplace or persona builder;
- agent-to-agent chat or delegation chains;
- a trigger builder: triggers come from words plus rehearsal;
- an urgency override for quiet Crew;
- teach by demonstration ("Watch me do it once", [issue #1](https://github.com/indkhan/alongra/issues/1)).

**Models:** every model call, for the orchestrator, Crew and helpers, goes to cloud models. No model runs locally (ADR 0015).

## Consequences
- New `jobs` table: owner, status, request, result, pending ask/commit, job-scoped facts. Direct and orchestrator conversations write to it.
- New agent fields:
  - `reports: bring | quiet`;
  - `report_conditions`: user-set exceptions for quiet Crew;
  - `lessons[]`;
  - `rehearsal`: state and last run.
- Rehearsal needs a replay of recent sensor and connector events against a draft trigger, without acting.
- Routing needs an ownership check before starting a job.
- The UI needs a Crew page that grows from the pill, plus creation, rehearsal and lesson cards. No chat list.

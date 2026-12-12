# 0032 — Build for unfamiliar work

- Status: Accepted
- Date: 2026-12-12
- Extends [0002](0002-breathing-room.md). Clarifies routing in [0020](0020-brains-and-routing.md) and offer kinds in [0025](0025-screen-to-offer.md).

## Context

A model can solve a new problem with existing tools. Requiring a known intent, matching procedure or dedicated connector before it can try would make every new use case a development task.

## Decision

Give the orchestrator the goal, relevant evidence and access to discoverable capabilities. It may inspect interfaces, combine tools, write and run a script, delegate, or invent another approach within the owner's authority. Missing a specialized tool is information about one route. Return what is available, what failed and any partial result so the model can decide how to proceed.

Keep standing instructions short. Separate durable responsibilities from the current job, retrieved experience and tool documentation. Keep examples in evaluation data. Expose actual permissions and enforce them at the action boundary. Browser and external sessions still need the applicable scope in their brief.

## Consequences

Evaluate the outcome and the owner's boundaries. Include unfamiliar jobs, changed tools and cases where the best action is to ask or abstain. Compare prompt changes with a shorter version under the same conditions. Prefer the simpler version when results are equivalent. No fixed prompt length or reduction target.

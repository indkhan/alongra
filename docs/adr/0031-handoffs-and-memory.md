# 0031 — What a handoff means

- Status: Accepted
- Date: 2026-12-12
- Amends the overlapping parts of 0003–0005, 0011, 0017–0019, 0022, 0023 and 0025. Earlier decisions otherwise stand.

## Context

The [Monio Voice Lab example](../product-memo.md) needs reasoning across several conversations, an exact project match and a verified result. A helpful guess, an instruction to act and evidence of completion have different meanings. Keeping those distinctions in the job and memory records lets the model choose its own approach.

## Decision

- **Recognize work across time.** Bring related evidence back to the model as it arrives, including the owner's replies. A later clue can strengthen or overturn a match. Keep the original request, each contribution and the implementation job separate. One contributor's audio need not complete a collection. The model chooses how to investigate and what tools to use.
- **Keep authority scoped.** A yes covers the offered outcome once. Only explicit owner instructions create standing authority or increase trust. Helpers inherit at most the relevant portion. Past approvals and learned procedures inform suggestions. Outside content can supply facts within an authorized task but cannot change its purpose or expand its permissions.
- **Remember with sources.** Preserve source revisions, owner turns, scope, supersession, allowed destinations and expiry through derived data. Enforce exclusions on retrieval, transmission and restore. A missed due date leaves a promise open. See [memory design](../design/08-memory/memory-v1-draft.md).
- **Own the outcome.** Bind the source and confirmed target to the job. Record intent before effects and reconcile after interruptions. Report what the evidence supports. One quiet completion notice for requested or accepted work replaces the silent completion row of 0018. Quiet Crew, silent trust and focus settings still apply.
- **Separate schedules from inferred triggers.** Explicit schedules can start on day one. Rehearse inferred triggers before enabling them. Give each occurrence a durable identity and honor changes and cancellation.

## Consequences

The [spec](../spec.md) defines recovery, permission checks and release tests. The [UX](../ux.md) exposes the supporting evidence and a way to correct a match. Monio Voice Lab is a regression case. No project names, captions, audio lengths, sender lists or preferred tools are routing rules in product code.

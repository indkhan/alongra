# 0004 — Commit gate

- Status: Accepted
- Date: 2026-12-06

## Context
Breathing room (0002) needs one reliable safety point: actions that can't be undone or that leave the machine.

## Decision
- **Commit** = any irreversible or outbound action: send, post, push, pay, delete, publish, external write.
- **Hard gate** on tools alongra controls (Gmail send, Notion write, git push via the coding adapter, payments): the tool refuses without an approval or a trust rule.
- **Soft gate** in browsers and external agent sessions: the agent must call `commit.request` before clicking/doing anything irreversible.
- Approvals can be **immediate or scheduled** ("send it Monday 8:00"); scheduled commits execute on their own.
- Every executed commit leaves a **receipt** (source, payload, result, undo if available).
- Retries are **idempotent**: verify the destination before redoing a write, so one approval never creates two emails/pages.

## Consequences
- The soft gate relies on the model behaving; acceptable for a single trusted user (see 0017).
- Gates are lifted per agent and action through trust (0005), never globally.

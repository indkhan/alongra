# 0008 — Sensing: four sensors, UI Automation first

- Status: Accepted (amended by [0025](0025-screen-to-offer.md), [0028](0028-meetings.md))
- Date: 2026-12-06

## Context
Continuous screenshots + vision models are expensive, noisy and heavy. Many signals are available as structured data.

## Decision
v1 sensors:
1. **Foreground + UI Automation** — active app, window title, URL (browser address bar), focused/visible text.
2. **Hotkey screenshot + local OCR** — only on hotkey, when UIA has no text (canvas, video), or on agent request.
3. **Idle / state** — away/back, typing bursts, fullscreen, in-call.
4. **Connectors** — Gmail, Calendar, Notion.

Not in v1: clipboard capture (leaks secrets), browser extension, git/shell hooks.

Pipeline: raw events → **Now card** written by a cheap model at activity boundaries → attention scoring → the orchestrator model wakes only on a scored opportunity, hotkey, or trigger.

## Consequences
- Cheap enough to run all day; the big model never "watches".
- Never-capture lists and redaction apply before storage (see spec: privacy).
- More sensors can be added later without changing the pipeline.

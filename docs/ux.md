# alongra — UX

How alongra looks and feels. Designed one surface at a time: options are drawn on a design canvas, one is chosen, and the decision is recorded here (and as an ADR when it changes the architecture).

Shared scenario across all mockups: I'm reading an email from Lena (seminar lead) asking for the case report by Friday.

## 1. Pill & Handoff

Canvas: https://claude.ai/artifact/SkkQK2ye3qDvnBqCVB16yM

Each option shows three states: **Idle**, **Offer** (I reopen Lena's email; a draft prepared earlier appears), **Handoff** (hotkey over the email).

| Option | Where it lives | Offer | Handoff |
|---|---|---|---|
| **A · Edge pill** | Vertical capsule on the right screen edge | Card slides out of the edge | Side sheet from the right |
| **B · Island** | Small pill at top centre | Pill grows in place | Spotlight-style bar drops from it |
| **C · Anchored** | Tag on the active window's title bar | Draft appears inside the source, where a reply would go | Source window outlined; bar opens on it |
| **D · Bottom dock** | Pill floating above the taskbar | Offer rises out of the pill | Composer at the bottom, proposal in the input |

Common to all: one proposed outcome pre-filled (Enter = hand off), pinned source chip, removable context chips + "Add", hold-to-talk, alternatives, "draft only — nothing sent without you".

**Decision:** pending.

## 2. Task board & live work — *next*
## 3. Answer surfaces (glance · card · live · in place) — *later*
## 4. Commit approvals & receipts — *later*
## 5. Agents & Crew (definition, trust) — *later*

# v1 gaps: the owner's decisions (2026-12-10)

A full review of the plan (spec, ADRs 0001–0024, ux §1–11, memory build draft) found parts that weren't planned enough to build v1. Each part got an Opus research report in this folder. The owner's decisions are recorded here as they're made. ADRs and spec are updated once all parts are decided.

## Scope
- **Meetings are in v1.** alongra first uses what the owner already has (for example Wispr Flow, or a meeting-notes tool): it turns that on and takes the output from there. If the owner has nothing, alongra shows how to get a local speech-to-text model or a cloud one, and uses its output. Afterwards it shows what came out of the meeting, and things said or learned there go into memory. Plan: [meetings.md](meetings.md).
- **Connectors added to v1:** GitHub, and **any MCP server the owner adds**. Settings gets an easy "Add MCP server" flow (paste a URL or a command, sign in, done).
- **Privacy/GDPR is not a design constraint** (personal use only). That includes other people in meetings.

## Screen → offer engine ([screen-to-offer.md](screen-to-offer.md))
- **The Quick model reads the text of every screen segment** (option C). This is not 24/7 video streaming, which is too expensive; it is text per segment.
- **Screenshots may be sent to cloud models** when they help: when a window has little text (canvas, images, video, remote desktop), or when a run needs to see the window.
- This replaces ux §10 "Screen to cloud: nothing streams; images only on hotkey or task" and the "screen moments stay code-first" line of ADR 0020/0024.
- Annoyance is controlled by delivery (ADR 0018), not by seeing less: seeing more doesn't mean offering more.
- **v1 help kinds:** drafts at the source, pages tied to open loops, stuck on the same error, quietly capturing deadlines seen on pages.
- **Plus "I saw you were about to do this, so I did it"** (owner, 2026-12-10). When alongra sees the owner starting something it can do, it does it quietly in its own environment (draft-by-cost, ADR 0003). It shows the result when the owner gets there, or as "already done" if the owner starts it. Outward effects still wait at the gate. A wrong guess costs only compute, and the owner isn't interrupted.
- **AI cost is not a design constraint** (owner, 2026-12-10). Pick models and how often they run for quality, not price. Spend stays visible on the Models page.
- **Defaults taken:**
  - The Now card comes from the Quick read of each segment.
  - An ignored offer is a weak no; after two in a row, that kind only shows at its source (ADR 0018; spec §6.3 gets fixed).
  - Screen metadata (app, title, URL) is kept like History, and screen text for 14 days.
  - New kinds of screen-started offers run a shadow week before they're shown.

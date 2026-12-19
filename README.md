# alongra
Intelligence alongside you.

An always-on AI layer on my laptop. It sees what I'm doing, knows me, offers to take work off my hands, does it, and hands back the finished result. No opening a chat, no re-explaining context.

> **The goal is not a better chatbot. It is to make the chatbot unnecessary.**
> An AI coworker I never have to brief.

## Principles
- **Context before prompts** — it already knows what I'm doing and who I am.
- **One orchestrator, one voice** — no chat list; it runs every other agent.
- **Breathing room** — code gives the AI capabilities, not scripts. The ceiling is the model.
- **Handoff is a verb** — the thing I'm looking at is the assignment.
- **Never in my way** — agents work in their own environments.
- **Integrate, don't rebuild** — coding goes to T3 Code / Claude Code / Codex.
- **Local execution, cloud models** — no cloud compute bill.

## Docs
- [Product memo](docs/product-memo.md) — start here for the experience we're building toward
- [Spec](docs/spec.md) — how it works, components, interfaces, build plan
- [Implementation audit](docs/implementation-audit.md) — tested behavior and gaps against the memo
- [Decisions (ADRs)](docs/adr/README.md) — why it's built this way
- [UX](docs/ux.md) — how it looks and feels (in progress)

## Status
**M6 — Takes over** adds Crew, recurring jobs, event rehearsal, learned procedures, quiet reports and follow-up checks. See [M6 setup, controls and validation](docs/m6.md).

**M5 — Learns** adds notebook review, scoped lessons, fixed dates, conflict checks, screen suggestions after a trial week and optional Windows call backup. See [M5 setup, replay and field checks](docs/m5.md), [M4 follow-ups](docs/m4.md), [M3 task controls](docs/m3.md) and [M2 setup](docs/m2.md).

## Run on Windows

For the packaged app, open **Alongra.exe** inside the extracted folder. See the [Windows app guide](docs/windows-app.md) for daily use, WhatsApp handoffs and building a portable ZIP.

Use Node.js 22.18+ with SQLite FTS5, npm, stable Rust (MSVC), and Visual Studio C++ Build Tools with a Windows SDK. Run `npm ci` once and `npm start` from the repository. The first launch may download Electron and build Windows bindings.

1. Alongra opens paused. Choose **Settings → Models** for defaults or use the picker beside Ask for one question. [Connect a subscription and choose models](docs/models.md). Check [capture settings](docs/m1.md) before choosing **Start watching**.
2. Use **Alt+Space** over another window to pin its source. If that shortcut is taken, Alongra automatically uses **Ctrl+Shift+Space**. The panel shows the active shortcut. You can switch away and inspect the pin or search local history. Pinning does not authorize actions.
3. Use **Notebook** to record a fact or **Accounts** to read a batch. Type to search, then press **Enter** to ask a question.
4. Open **Tasks**, enter a goal and choose **Plan it**. Review the proposed steps, then choose **Go ahead** or **Schedule**.
5. Open **Follow-ups** to set a reminder or check a site. Under **Sources and activity**, enable suggestions and connect individual readers. Each new kind of screen suggestion stays hidden for seven days. Call backup requires a separate opt-in.
6. Open **Crew** and select **New member**. Review the instructions, sources and timing before saving. Use **Rehearse** to check an event rule against recent examples before enabling it.
7. Use **−** to collapse the panel and select the pill to expand it. Drag the header to move it. **Pause** stops screen sensing. **Pause suggestions** stops suggestion processing and source readers. Use **Stop** on a task or watch to cancel it. **×** exits. Watching starts off on every launch.

Run `npm test` for worker tests and `npm run demo` for a synthetic, in-memory replay. On Windows, `npm run test:windows` opens two temporary test windows, checks UI Automation and local OCR, and verifies the Electron startup handshake. The tests use disposable storage.

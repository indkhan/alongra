# Screen to offer: the engine between "it sees" and "it offers"

v1 gap report. Date: 2026-12-10. Status: proposal for the owner's decisions (§7).
Reads with: [ADR 0008](../../adr/0008-sensing.md), [0018](../../adr/0018-offer-timing-coworker.md), [0020](../../adr/0020-brains-and-routing.md), [0023](../../adr/0023-memory-record-notebook-loops.md), [0024](../../adr/0024-ai-call-categories.md), the [screen REPORT](../08-memory/experiments/screen/REPORT.md), [memory-v1-draft](../08-memory/memory-v1-draft.md) §5, §7, §11, and ux §6 and §10.

## 1. The gap in one paragraph

The docs say **how** the screen is read (UIA, URL ids, content fingerprint, sure/likely/unsure; REPORT) and **when** an offer may be shown (ADR 0018). Nothing says how a screen moment becomes an offer. ADR 0020/0024 say "code first, a Quick model only when code can't decide, never on a timer", but nobody has listed what code decides, what makes it call the model, what the Now card is now that memory is record/notebook/loops, which kinds of help the screen alone may start, or how "not annoying" is learned and tested. Spec §5.3 and §6 still describe a model-written Now card with an `opportunities` list and a scoring formula written before ADR 0018 and 0023. This report fills that gap.

## 2. What the market does (December 2026)

### 2.1 Products

| Product | How help is triggered | Model cadence on screen content | What users complain about | Source |
|---|---|---|---|---|
| **Google Magic Cue** (Pixel 10) → **Proactive Assistance** (Pixel 11) | Phone state: you are in a chat, a call, a search. Narrow kinds: insert a flight time, an address, a photo into a reply. Floating bar. | On-device Gemini Nano, event-driven on app state. New data is processed while charging. "Suggestions appear only in select scenarios." | Reviewers rate suggestions "mediocre to unhelpful", had to stage scenarios to see any, saw hallucinations. Google says double-check everything. Code strings say Magic Cue ends Dec 2027 and is replaced by Proactive Assistance under Gemini. | [Google support](https://support.google.com/pixelphone/answer/16508057?hl=en), [The Batch](https://www.deeplearning.ai/the-batch/inside-magic-cue-googles-new-ai-assistant-for-pixel-10), [Android Authority](https://www.androidauthority.com/google-pixel-10-magic-cue-one-month-later-3598684), [Android Authority (rename)](https://androidauthority.com/google-kill-magic-cue-3735173), [Yahoo Tech](https://tech.yahoo.com/ai/articles/magic-cue-pixel-10-week-111610529.html) |
| **Gemini Spark** (I/O 2026) | 24/7 cloud agent. Connectors (Workspace, MCP), schedules, Chrome. Not the screen. | No screen model. Event and schedule driven. | A leaked onboarding screen said it may buy or share without confirmation in some cases. | [VentureBeat](https://venturebeat.com/ai/googles-new-ai-agent-can-draft-your-emails-monitor-your-inbox-and-eventually-spend-your-money), [Tom's Guide](https://www.tomsguide.com/ai/google-gemini/google-unveils-gemini-spark-a-24-7-personal-ai-agent-that-could-be-a-game-changer-for-agentic-ai), [Android Authority](https://androidauthority.com/gemini-spark-onboarding-screen-leaked-3667118) |
| **Microsoft Click to Do / Recall / Copilot Vision** | Click to Do: Win+click, on demand. Recall: continuous local snapshots, search only. Vision: a screen share you start. | Recall indexes every snapshot on the NPU. Click to Do and Vision run only when invoked. | Backlash against "Copilot everywhere". In 2026 Microsoft dropped "Copilot suggestions in notifications" before it shipped and is removing in-box Copilot surfaces. | [Click to Do](https://support.microsoft.com/windows/ai/ai-features/click-to-do-do-more-with-what-s-on-your-screen), [Windows Central](https://www.windowscentral.com/microsoft/windows-11/microsoft-quietly-scraps-plans-to-bring-copilot-to-notifications-and-settings-on-windows-11-as-it-moves-to-reduce-ai-bloat-across-the-os), [TechSpot](https://techspot.com/news/111699-microsoft-scaling-back-copilot-integration-across-windows-11.html), [PCWorld](https://www.pcworld.com/article/3089661/report-microsoft-rethinks-ai-ambitions-in-windows-11-after-pushback.html) |
| **Apple Siri AI** (Sept 2026) | Onscreen awareness when you ask Siri. | Only on request. | Too new for reviews; beta. | [Apple Newsroom](https://www.apple.com/newsroom/2026/06/apple-introduces-siri-ai-a-profoundly-more-capable-and-personal-assistant/) |
| **OpenAI Dots** (Sept 2026) | Events in connected apps ("new data arrives", "a bug appears in Slack"), plus "proactive research" while idle, read-only. Own cloud computer. | No screen. Your laptop only if you connect it. | Too new; OpenAI says they "can make mistakes". | [OpenAI](https://openai.com/index/introducing-dots/), [The Decoder](https://the-decoder.com/openai-launches-always-on-dots-agents-to-rival-metas-muse/) |
| **ChatGPT Pulse / Atlas** | Pulse: one overnight research run a day. Atlas: suggestions next to the Ask button, browser memories. | Pulse: daily timer. Atlas: on page context in its own browser. | Pulse is being retired; OpenAI says proactive help works when "personalized, action-oriented and steerable". Atlas shut down in Aug 2026 (Wikipedia; unconfirmed by OpenAI). | [Pulse help](https://help.openai.com/en/articles/12293630-chatgpt-pulse), [TechCrunch](https://techcrunch.com/2025/09/25/openai-launches-chatgpt-pulse-to-proactively-write-you-morning-briefs/), [Atlas notes](https://help.openai.com/en/articles/12591856-chatgpt-atlas-release-notes), [Wikipedia](https://en.wikipedia.org/wiki/ChatGPT_Atlas) |
| **Grok Bot** (1.0, Nov 2026) | Schedules plus event triggers (email, Slack message, paid invoice). Offers to take on work it spots. | No screen. Event and schedule. | Reliability of triggers is the open question. | [xAI](https://x.ai/news/grok-bot-1-0), [Tesla North](https://teslanorth.com/2026/12/01/grok-bot-event-triggers-routines/), [remio](https://www.remio.ai/post/grok-automations-launch-with-email-triggers-but-reliability-is-the-real-test) |
| **Meta Muse** (Sept 2026) | Background agent; hourly people pages from chats and mail; push notifications. | No screen; message databases synced. | Push notes about incoming texts felt intrusive; "if it treats every signal as an active goal, proactive help will feel intrusive"; repeated apologies over access. | [Inc.](https://inc.com/jason-aten/meta-keeps-apologizing-for-muse-its-explanations-miss-the-point-entirely/91409363), [Axios](https://axios.com/2026/09/08/meta-debuts-muse-personal-ai-agent), [TechRadar](https://www.techradar.com/ai-platforms-assistants/i-gave-muse-access-to-my-personal-data-and-now-i-know-why-personal-agents-are-probably-going-to-change-the-world) |
| **OpenClaw** | Heartbeat, now a "Proactive check" job: every 30 min, off by default, `activeHours`, `idleOnly`. Stays quiet by returning `NO_REPLY`. | Timer. No screen. | Duplicate suppression was removed, so "repeated updates can be delivered". | [OpenClaw heartbeat](https://docs.openclaw.ai/gateway/heartbeat) |
| **screenpipe** | Event-driven capture (accessibility first, OCR fallback). "Pipes" are agents on a schedule (every 30 min, hourly) over the screen record. | Timer over recorded screen. | ~600 MB RAM, 5–10 % CPU, GBs of images. | [pipes](https://docs.screenpi.pe/pipes), [architecture](https://docs.screenpipe.com/architecture) |
| **Highlight AI** | Screenshot + text when you open it; end-of-day recap of follow-ups it prepared. | On open, plus a daily recap. | Few independent reviews. | [Highlight docs](https://docs.highlightai.com/guides/context/ht-auto-attach), [Highlight](https://highlightai.com/assistant) |
| **Littlebird** | Reads the screen as text all day; you ask. | Continuous capture, model on request. | Users want it proactive: "not just surfacing context when I ask". Privacy questions. | [TechCrunch](https://techcrunch.com/2026/03/23/littlebird-raises-11m-to-capture-context-from-your-computer-so-you-can-query-your-data/), [Product Hunt](https://www.producthunt.com/products/littlebird/reviews?page=2) |
| **Cluely** | Meeting/interview overlay; screen and audio. | On demand during a session. | 5–10 s lag in tests; users report screenshot answers "more than 50 % wrong"; billing. | [eesel](https://www.eesel.ai/blog/cluely-reviews), [Trustpilot](https://ca.trustpilot.com/review/cluely.com) |
| **Rewind / Limitless** | Record everything, search later. | Continuous OCR, model on request. | Shut down after Meta bought Limitless (Dec 2025). | [TechCrunch](https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/) |
| **Coco** (research, open source) | A local Observer agent watches desktop activity and learns *when* help is wanted from engagement, dismissals, explicit requests and repeated work. | Continuous local observer; executor only on request. | Research. Week-long study: timing macro-F1 from 0.199 to 0.515 once it learned from reactions. | [arXiv 2611.13457](https://arxiv.org/abs/2611.13457), [GitHub](https://github.com/collaborative-agents/coco) |

### 2.2 Research

| Work | Finding that matters here |
|---|---|
| **ProAgentBench** ([2602.04482](https://arxiv.org/html/2602.04482v1)), real 1 Hz screen data from students | Best "when to help" F1 ≈ 0.71. Models lean to **high recall, low precision** (GPT-4o-mini: recall 96 %, precision 53 %). "What to help with" accuracy tops out at **37–38 %**. 5 minutes of context is enough; long-term memory adds ~12 % accuracy. Real-data tuning beats synthetic because real timing is bursty. |
| **ProactiveBench** ([2410.12361](https://arxiv.org/abs/2410.12361)) | Models help when needed but **fail to stay quiet** when not: high false-alarm rates. |
| **PRISM** ([2602.01532](https://arxiv.org/html/2602.01532v1), ICLR 2026) | Intervene only if p(accept) ≥ C_FA / (C_FA + p(need)·C_FN). A fast model decides; a slow pass runs only near the threshold (~11 % of cases). False alarms fall from 50 % to 23 %. |
| **Chen et al., "Need Help?"** ([CHI 2025](https://arxiv.org/abs/2410.04596)) | Proactive help raised tasks done by 12–18 %; **more frequent suggestions hurt** the experience. |
| **Pu et al., Codellaborator** ([CHI 2025](https://doi.org/10.1145/3706598.3713357)) | Proactivity costs control and ownership; adapt it to the work's phase. |
| **Iqbal & Bailey** ([dissertation/OASIS](https://ideals.illinois.edu/items/83111), [survey](https://arxiv.org/pdf/1711.10171)) | Notifications at **breakpoints** cut frustration and reaction time. Breakpoints are detectable (69–87 %). The content decides which breakpoint fits. |
| **Google Labs, situationally aware agents** ([Aug 2026](https://labs.google/code/experiments/situationally-aware-agents)) | Four outcomes: notify, question, draft, **stay silent**. Silence is an explicit decision. |
| **Always-On Agents survey** ([2606.30306](https://arxiv.org/abs/2606.30306)) | The field builds up state but rarely governs or rolls it back. Offers and reactions are state too: they must be traceable and undoable. |

### 2.3 What this tells us

1. **No shipped product runs a model continuously over the screen to make offers.** The proactive ones (Dots, Spark, Grok, Muse, OpenClaw) work on connector events and schedules. The screen ones are on demand (Click to Do, Siri, Highlight, Cluely) or record now and search later (Recall, Littlebird, screenpipe, Rewind). Magic Cue is closest to alongra: event-triggered by app state, narrow kinds of help. It is still judged mostly unhelpful.
2. **Annoyance is the failure that kills products.** Microsoft pulled back. Muse's pushes felt intrusive. Models left to judge lean towards speaking.
3. **Guessing intent from the screen is weak.** 37 % "what to help with" accuracy in the best benchmark. Narrow kinds with clear evidence work; "I see what you're about to do" does not, yet.
4. **Learning from reactions works.** Coco gained 2.6× in F1 in one week.
5. **alongra has an edge nobody else has:** the connectors and triage have already read the email or chat on screen, and loops know what is still open. For most moments the screen only has to say **"the owner is here now"**. That is code's job, not a model's.

## 3. Is "code-first" realistic? A straight answer

| Moment | Can code decide alone? | Why |
|---|---|---|
| The owner opens an email, chat or event alongra already holds, and triage/consider prepared something | **Yes** | Identity is code (URL id, fingerprint, REPORT §3). The offer already exists in the `offers` table. Code matches `source_ref`. |
| The owner is on a page tied to an open loop (D5: the event page, the portal) | **Mostly** | Code matches URL/host against the loop's `could_appear_in`. Whether the page *answers* the loop needs a model. |
| The owner is stuck on the same error | **Partly** | Code can see the same error line come back 3 times in 10 minutes. It can't see "stuck" without repetition, and it can't write the fix. |
| A deadline on a page alongra has never seen | **Partly** | Code sees a date next to "deadline / Frist / Abgabe". Whether it binds the owner needs a model. |
| The owner repeats a manual procedure | **No, live** | Dream finds it from the record (ADR 0023 step 4). Live, code can only match a learned procedure's trigger. |
| The owner is about to do something alongra could do | **No** | Needs intent, and models are poor at it (§2.2). Out of v1. |

So code-first is realistic for the moments that matter most, **if the rules are data the model writes, not rules we hand-write.** That is the core of the recommendation (§5): code runs cheap **tripwires**; the model decides what a tripwire hit means; dream and the owner's words add tripwires.

## 4. Options for the engine

All options share the sensor in REPORT §4 (events, settle re-read, identity, redaction, 14-day ring) and the delivery rules in ADR 0018. They differ in what calls a model.

Cost basis (Anthropic prices, cached 2026-11): Haiku 5.5 $0.10 in / $0.50 out per MTok; Opus 5.5 $4 / $20, cache read $0.20. Haiku cache read assumed ≈ 10 % of input. One Quick screen call ≈ 2k fresh tokens (one window's redacted text, Now card, linked loop lines) + 6k cached (`me`, `rules`, `now`, `index`) + 150 out ≈ **$0.0004**. One Deep consider ≈ **$0.05–0.10**.
Volume basis (measured, REPORT §1): 15 reads in 25 minutes of real use → ~35 settled segments per active hour → **~300 a day** at 8 active hours; 300–600 text snapshots with the change gate.

### Option A · Code only: the screen is a "you are here" signal

- **How:** Code resolves identity and looks up memory: offers waiting for this `source_ref`, loops tied to this place, people. If something waits, it shows it at the source. No model ever reads screen text unless the owner presses the hotkey.
- **Cost/day:** ≈ $0 for the screen (drafts come from triage/consider, already budgeted in memory-v1-draft §12).
- **CPU:** the measured sensor, ~0.23 % of one core; lookups add < 0.05 %.
- **Catch-rate risk:** high. It never notices anything that did not arrive through a connector: stuck, portal deadlines, a page that answers a loop.
- **Annoyance risk:** lowest. Every offer is at the source, about a known item.

### Option B · Tripwires: code flags, Quick judges, at the right moment (recommended)

- **How:** Option A, plus a small table of **tripwires** that code checks on every settle (§5.2). A hit sends one window's redacted slice to the Quick model: "Is there help worth offering here? Which kind? Small or big? How sure?" A "yes" for a small job goes to Deep (consider) to prepare the result. Delivery waits for the source or a breakpoint. Tripwires are rows, not code: seeded by us, added by dream from misses, and by the owner's words.
- **Cost/day:** Quick 20–60 calls ≈ $0.01–0.03; Deep 2–6 ≈ $0.10–0.60. **≈ $0.1–0.6.**
- **CPU:** as A. Regex and FTS5 checks on ~300–600 changed texts ≈ 3–5 s of CPU a day.
- **Catch-rate risk:** medium. It misses what no tripwire describes. Misses become new tripwires, so this falls week by week.
- **Annoyance risk:** low. Quick sees only flagged moments, and learned per-kind thresholds gate taps.

### Option C · Screen triage: Quick reads every settled segment

- **How:** Like email triage (ADR 0024): every settled segment, deduped by text hash, goes to Quick with the Now card. Quick decides what is worth doing.
- **Cost/day:** Quick 300–600 ≈ $0.10–0.25; Deep 5–15 ≈ $0.25–1.5. **≈ $0.4–1.7.**
- **CPU:** as A; more network.
- **Catch-rate risk:** lowest.
- **Annoyance risk:** highest. Benchmarks show models over-trigger (§2.2). Needs the learned gate to be good from day one.
- **⚠ Pushback needed:** this breaks the settled rule "nothing streams to the cloud" (ux §10). It is listed because money is not the reason against it (≈ $0.2 a day), and because the owner said privacy trade-offs don't matter for a single user. It stays the owner's rule.

### Option D · Breakpoint review: B plus one look per work block

- **How:** Option B, plus at each breakpoint after a work block of ≥ 10 minutes, Quick reads a compact digest of the block (window titles, refs, short excerpts of changed text, repeated lines). It looks for what no tripwire caught: stuck without a clear error, a deadline it saw in passing, a loop-related page.
- **Cost/day:** B plus 30–60 digests of 6–10k tokens ≈ $0.03–0.06; a few more Deep runs. **≈ $0.2–0.8.**
- **CPU:** as A.
- **Catch-rate risk:** low-medium. 5 minutes to 10 minutes of context is what benchmarks found works (§2.2).
- **Annoyance risk:** low. Offers land at breakpoints, which is where interruptions cost least.
- **Note:** a breakpoint is an event, not a timer, so it fits ADR 0020's "never on a timer". It sends more text than B: a digest of the block, not one window. That widens "only the slice the job needs" (ux §10). The owner must agree.

**Not options:** a local vision or language model watching all day (ADR 0019: no local models; the RTX 3050 would be busy and hot, REPORT §2.5). A Now card on a timer (ADR 0020). A daily digest of missed offers (ADR 0018).

### Comparison

| | A · code only | **B · tripwires** | C · screen triage | D · B + breakpoint review |
|---|---|---|---|---|
| Model reads screen text | hotkey only | on a tripwire hit | every settled segment | tripwire hit + one digest per block |
| Cost/day (screen part) | ≈ $0 | ≈ $0.1–0.6 | ≈ $0.4–1.7 | ≈ $0.2–0.8 |
| CPU | ~0.25 % of one core | same | same | same |
| Catches stuck / portal deadline / loop page | no | when a tripwire fits | yes | mostly |
| Annoyance risk | lowest | low | highest | low |
| Fits settled decisions | yes | yes, if a tripwire counts as "a local check spots an offer" (Q2) | **no** (nothing streams) | needs Q2's wider reading |

## 5. Recommendation: B now, D if replay shows misses, C only as a test oracle

Why:
- The moments that make alongra feel like a co-worker (ADR 0018's "at the source") need no model: the work was done when the item arrived. B makes them instant and free.
- Tripwires turn "code first" into "model-written rules, run by code". That matches "open by default": the model decides what is worth watching; code only runs it.
- Every miss becomes a tripwire, so catch rate improves every week. That is the owner's "gets better weekly".
- It stays within "nothing streams". Each call sends one window, with a receipt.
- D is ready if B misses too much on replay. C is used once, offline, to measure what B misses (§9).

### 5.1 Two lanes

```
 sensor settle (REPORT §4) ─► never-watch, redaction ─► identity (sure/likely/unsure) ─► Now card (code)
        │
        ├─ Lane 1 · AT THE SOURCE (code only, < 100 ms after settle)
        │     sure ref ─► offers waiting for this ref or its tied places? ─► ADR 0018 delivery
        │                 loops tied here? ─► if the page changed: Quick "does this answer the loop?"
        │
        └─ Lane 2 · TRIPWIRES (code check, Quick judges)
              tripwire hit ─► Quick: kind · small/big · need · sure? ─► no: log, stay silent
                                   │ yes
                                   ├─ small ─► Deep/implementer prepares the result (no commits)
                                   └─ big   ─► a concrete question
                              ─► held for the source or the next breakpoint ─► ADR 0018 delivery
 nightly: dream reads the day's screen record + reactions ─► procedures, lessons, new tripwires
```

- **Lane 1 never sends screen text,** except when a loop's tied page changed and Quick must read it. That is the Mistral moment from the screen side.
- **Lane 2 sends one window's redacted text.** The receipt shows "Sent to cloud".
- **Only "sure" identity names an item** (REPORT §3.3). "Likely" goes to Quick as an unconfirmed hint; the offer stays general.

### 5.2 Tripwires (v1 seed set)

A tripwire is a row: `id, kind, match (app/host/ref pattern, text regex, repeat rule), dwell, made_by (seed | owner | learned), status (live | shadow | off), stats`.

| Tripwire | Code checks | Quick is asked |
|---|---|---|
| **T1 Loop place changed** | URL/host or ref matches a loop's `could_appear_in`, and the text hash differs from the last look | "Does this page answer or change loop X?" |
| **T2 Same error again** | The same normalised error-like line (Error, Exception, Traceback, failed, denied, Fehler) visible in ≥ 3 settles within 10 min; or the same search query ≥ 3 times | "Is the owner stuck? Can alongra help? Small (a fix it can show) or big?" |
| **T3 New date on a new page** | A non-connector page, first seen, with a date near deadline words (deadline, due, by, Frist, Abgabe, bis zum, Anmeldung), dwell ≥ 20 s | "Is this a commitment for the owner?" A yes becomes a fixed-point candidate for consider. No offer unless consider finds a clash or a need. |
| **T4 Procedure trigger** (build step 4) | App/host/words match a procedure's `when` tags in its `SKILL.md` frontmatter | "Is the owner starting this procedure now?" → take-over offer |
| **T5 Owner said so** | Compiled from the owner's words ("tell me when the CMS posts grades") into the same row shape by the Orchestrator, in a run the owner started | as the owner asked |
| **T6 Learned** | Proposed by dream from a "you should have told me" miss | starts in **shadow** (logged, not shown) until it has 3 hits with ≥ 2 judged useful |

Tripwires never fire during calls, presenting, fullscreen, Windows quiet, or on never-watch and don't-send apps.

### 5.3 Breakpoints (code)

A breakpoint is any of: the foreground moves to a different object after ≥ 2 minutes on the last one; ≥ 30 s without input after a typing burst; return from away; a call ends; a window closes. Lane 2 results wait for one, unless the owner is still at the source and has paused typing for ≥ 10 s (at-source rule). Results that pass their moment retire (the error is gone for 5 minutes; the page closed and the loop moved on).

## 6. The Now card (spec §5.3, rewritten)

**Built by code on every settle. No model writes it.** It lives in memory and in the 14-day ring. It is not `now.md`: `now.md` is the week, the Now card is this minute.

```ts
type NowCard = {
  ts: number
  state: "normal" | "call" | "presenting" | "fullscreen" | "quiet" | "away"
  focus: { hwnd: string; app: string; title: string; url?: string; monitor: number }
  object: { kind: "email"|"chat"|"event"|"doc"|"web"|"code"|"terminal"|"file"|"other";
            ref?: string; level: "sure"|"likely"|"unsure"; how: string; title: string }
  alsoVisible: { app: string; ref?: string; level: string }[]   // other monitor
  dwellS: number; input: "typing" | "paused" | "idle"; sinceBreakpointS: number
  links: { offers: string[]; loops: string[]; people: string[]; project?: string; procedures: string[] }
  signals: { repeatLine?: { hash: string; count: number; sinceS: number };
             dateSeen?: string[]; pageNew?: boolean; tripwires: string[] }
  doing?: string        // written only when Quick ran for this moment; kept in the trace
}
```

- **`links` come from local lookups only:** record by ref; loops by ref, by `could_appear_in` URL/host, and by FTS5 over loop titles; people from chat headers and mail participants; project via loop → project page; procedures by `when` tags. No embeddings call (that would send text to the cloud).
- **`opportunities` leaves the card.** Offers are rows in `offers`, made by consider (from connectors) or by lane 2. Each carries `source_ref`, tied places, `kind`, `reminders_left`, expiry (ADR 0018).
- **`stuck` becomes `signals.repeatLine`,** a fact code saw. Whether it is "stuck" is Quick's call.

## 7. Which help the screen alone may start in v1

| Kind | v1? | Lane | Notes |
|---|---|---|---|
| Reply draft for the email/chat/event on screen | **Yes** | 1 | Prepared by triage/consider when the item arrived. Comes with the Gmail resolver in build step 1, as REPORT §6.7 proposed. |
| A page tied to an open loop shows the answer | **Yes** | 1 + Quick | T1. Needs loops (build step 2). |
| Stuck on the same error | **Yes** | 2 | T2. At the source or the next breakpoint, never mid-typing. A small result ("this looks like X; fix: Y") beats a question. |
| A new deadline on a portal or course page | **Yes, quietly** | 2 | T3. Feeds fixed points. An offer only if consider finds a clash or a need. |
| Repeated manual procedure → "I can take over" | **Step 4** | 2 | T4 from dream's procedures (ADR 0023 step 4). |
| Filling a form with data alongra knows | **No** | – | Acting in the owner's apps is the `host-app` environment; risky and unproven. Later. |
| "You're about to do X, let me" (intent) | **No** | – | ~37 % intent accuracy in benchmarks. Hotkey covers it. |
| Explaining or summarising whatever is on screen | **Never proactive** | – | Hotkey or Alt+Space only. |

## 8. Learning "not annoying"

ADR 0018 says "sure" is learned per kind from accept / ignore / dismiss. Here is the data.

```
offer_kind      kind (e.g. reply_draft:gmail, loop_answer:web, stuck:terminal, deadline:portal)
                mode: tap_ok | source_only | silent | off      owner_rule: always | never | null
                acc, rej, ign (decayed counts, 30-day half-life), need_hits, n_shown

offer_event     offer_id, kind, lane, tripwire_id, source_ref, level, placement (source | tap)
                shown_at, visible_ms, hovered, outcome (accepted | edited | dismissed | never
                | ignored | expired | did_it_myself), time_to_action_ms, model, cost

tripwire        as §5.2, plus hits, judged_yes, shown, accepted
```

**How each reaction moves things (code, because attention is a guarantee):**
- **Accept:** `acc + 1`. **Edit then accept:** `acc + 1`, and the edit goes to `lessons.md` through dream.
- **Dismiss:** `rej + 1`. **"Never for this":** `owner_rule = never`, a line in `rules.md`, mode `off`.
- **Ignored:** `ign + 1`, weighted ¼ of a reject. Two ignores in a row for a kind → `source_only` (ADR 0018). This replaces spec §6.3's "no penalty".
- **Did it myself:** `need_hits + 1`. The need was right, the offer was late or unwanted. It does not count against the kind; it tells dream to look at timing.
- **"You should have told me":** a miss row → replay case → dream proposes a tripwire (T6) or lowers that kind's bar.

**The gate:** `score = (acc + 1) / (acc + rej + ¼·ign + 2)`.
- **At the source:** show if `score ≥ τ_source` (default 0.2, a low bar as ADR 0018 says).
- **Tap elsewhere:** only if `mode = tap_ok`, `score ≥ τ_tap` (default 0.75) with at least 4 decided outcomes, identity is sure, Quick says "sure", and no call/presenting/fullscreen/quiet.
- **Below `τ_source`:** `silent`. Logged for dream, not shown.
- `τ_source` and `τ_tap` are settings ("how bold": careful / normal / bold), like PRISM's false-alarm cost. Owner rules ("always tell me about X") override the score.

**The model learns too.** Quick's prompt for a lane 2 call includes that kind's last 5 outcomes ("stuck:terminal: 1 accepted, 3 dismissed, 1 ignored"). Code holds the threshold; the model gets the history. Dream writes lessons from patterns ("dismisses stuck offers in the first 5 minutes; accepts them after 15").

## 9. How to test it before trusting it

### 9.1 Replay bench on the owner's real 14 days
- **Input:** the 14-day screen ring (segments, refs, text), the connector record, and the notebook's git history.
- **No hindsight:** at each moment, replay sees only record items with `ts ≤ t` and the notebook as committed at `t`.
- **Run every option on the same days:** A, B and D live-equivalent, plus **C as the oracle**: one owner-started run where Quick reads every segment once (≈ $0.2–0.5 per replayed day). C's candidates show what B misses.
- **Labels:** each day, Claude prepares a short list of would-be offers and C-only candidates as a dev report, outside the product. The owner marks each: useful now / useful later / no / wrong item. About 5 minutes a day.

### 9.2 Metrics

| Metric | Target for going live | Why |
|---|---|---|
| Wrong item named | **0** | Trust breaks on one wrong "Reply to Lena". REPORT expects < 0.5 % wrong "sure"; offers need 0. |
| Tap precision (taps the owner marks useful) | ≥ 0.8 | ADR 0018: taps only when sure. |
| At-source acceptance (accepted or edited) | ≥ 0.4 | A low bar, but most should help. |
| Lane 2 precision (shown offers marked useful) | ≥ 0.6 | Above the benchmarks' ~0.5–0.6. |
| Misses: oracle-useful moments B missed | falls week on week | "Gets better weekly". |
| "You should have told me" per week | falls week on week | The owner's own count. |
| Time from settle to at-source offer | < 2 s median | It must appear while the owner is still there. |
| Screen cost per day; sensor CPU | shown, not capped; < 0.5 % of one core | Owner rule: cost is shown. |

### 9.3 Rollout
1. **Shadow week:** lane 1 live (it shows only prepared work at its source). Lane 2 logs would-be offers and shows nothing. The owner labels daily.
2. **Set the bars** from labels: tripwire match rules, `τ` defaults, which kinds start `source_only`.
3. **Live,** with all lane 2 kinds starting `source_only` until they earn taps.
4. **Weekly:** Claude reads traces and misses, fixes the first stage that failed (sensed → resolved → linked → judged → timed → right), adds replay cases.
5. **Seed cases** before real data exists: the five memory moments plus three screen ones (stuck on a T3 Code terminal error; a course portal posting a deadline; the Mistral event page changing).

## 10. What it changes in the spec and ADRs

- **New ADR 0025 "Screen to offer: two lanes and tripwires"** (if the owner agrees). Defines "a model only when code can't decide" in ADR 0020/0024 as "on a tripwire hit".
- **ADR 0008:** "Now card written by a cheap model at activity boundaries" → "Now card built by code on every settle; Quick runs on tripwires". Plus REPORT §6 items 1–4.
- **ADR 0018:** add the `offer_kind` / `offer_event` data, the gate formula, and the ignore weight. "Sure" becomes measurable.
- **Spec §5.1:** add a `segment` event with `ref`, `level`, `how`; read on settle and on the change gate; all visible windows.
- **Spec §5.3:** replace with §6 of this report.
- **Spec §6.1:** replace "score = confidence × acceptance rate" with the two lanes and the gate (§8).
- **Spec §6.2:** still cites ADR 0007 and "queued; pill counter". Align with ADR 0018.
- **Spec §6.3:** "Ignored: no penalty" conflicts with ADR 0018 ("ignored twice → source-only"). Use §8.
- **Spec §14:** `watcher = …` → `quick = …` (ADR 0024).
- **Spec §18 M1:** "Now card correctly describes what I'm doing" → "the Now card resolves the right item and links over a day (replay)". **M5** gains the replay bench and shadow week.
- **memory-v1-draft §11:** lane 1 comes with step 1 (Gmail resolver); T1 with step 2 (loops); T3 with step 3 (fixed points); T4 with step 4 (procedures).
- **ux §10 "Screen to cloud":** "a local check spots a clear offer" → "a local tripwire spots a possible offer; one window is sent" (Q2).
- **REPORT §6.10 (screen metadata after 14 days):** still open. This engine needs it for learning timing (Q8).

## 11. Decisions for the owner

Recommended option first in each.

1. **Which engine?**
   - **B · Tripwires:** code at the source; code tripwires call Quick; offers wait for the source or a breakpoint. *(recommended)*
   - D · B plus one Quick look at each work block's digest.
   - A · Code only; the screen just says "you're here".
   - C · Quick reads every settled segment (reopens "nothing streams").
2. **What may send screen text to Quick?** (ux §10 says "a local check spots a clear offer")
   - **A tripwire hit counts as that check; only that one window is sent.** *(recommended)*
   - Only a clear offer: no Quick on screen text at all (that makes it option A).
   - Also a block digest at breakpoints (needed for D).
3. **When do lane 2 offers appear?**
   - **At the source when typing pauses, otherwise at the next breakpoint; then ADR 0018's one reminder.** *(recommended)*
   - Only at the source.
   - As soon as Quick decides.
4. **Which screen-started kinds in v1?**
   - **Drafts at the source, loop pages, stuck-on-error, quiet deadline capture; procedures in step 4.** *(recommended)*
   - Only drafts at the source and loop pages.
   - All of the above plus form filling and intent guesses.
5. **The Now card?**
   - **Built by code on every settle; Quick writes `doing` only when it runs.** *(recommended)*
   - Written by Quick at every activity boundary (ADR 0008 as written).
   - Drop it; use segment rows only.
6. **Who learns "not annoying"?**
   - **Both: code keeps per-kind counts and thresholds; Quick sees each kind's recent outcomes; dream writes lessons.** *(recommended)*
   - Code counts only.
   - The model only (lessons in the notebook, no thresholds).
7. **How much does an ignored offer count?**
   - **A weak no (¼); two in a row make the kind source-only.** *(recommended)*
   - Nothing (spec §6.3 today).
   - A full no.
8. **Keep screen metadata after the 14 days?** (REPORT §6.10; no text, e.g. "Gmail thread X, 3 min, 7 Dec")
   - **Yes, kept forever under History; it lets alongra learn timing and answer "what was I doing on…".** *(recommended)*
   - 90 days.
   - No, everything goes at 14 days.
9. **How does it go live?**
   - **A shadow week for lane 2 (lane 1 live), daily labels, then live with every new kind source-only until it earns taps.** *(recommended)*
   - Straight live.
   - Two shadow weeks for everything.
10. **May the replay bench run option C once as an oracle?** (an owner-started run; Quick reads every segment of the 14 days once; ≈ $0.2–0.5 per day replayed)
    - **Yes, to measure what B misses.** *(recommended)*
    - No, hand labels only.

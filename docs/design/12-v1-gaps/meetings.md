# Meetings in v1: use what the owner has, capture only as a fallback (2026-12-10)

Plan for [issue #4](https://github.com/indkhan/alongra/issues/4). Status: **draft for the owner's picks (§10).** It builds on memory ([ADR 0023](../../adr/0023-memory-record-notebook-loops.md), [build draft](../08-memory/memory-v1-draft.md)), AI call categories ([ADR 0024](../../adr/0024-ai-call-categories.md)), offer timing ([ADR 0018](../../adr/0018-offer-timing-coworker.md)) and sensing ([ADR 0008](../../adr/0008-sensing.md)).

Single user. Consent of other participants is the owner's business, not a design constraint (owner decision). Issue #4's consent and "no covert recording" lines are dropped for that reason. Its "never interrupt during calls" line stays (ADR 0018).

## 1. The owner's decision (2026-12-10)

> Meetings are in v1. We check if the owner already has something. If they have Wispr Flow (or similar), we use it, turn it on, and later take the output from there. If they have nothing, we show them how to get a local speech-to-text model, or where to do it in the cloud, and use that output. Afterwards we show what came out of the meeting. We add to memory when the owner said something in the meeting, or when we learned something.

What this means in plain words:
- **Use what's there first.** The owner's notetaker does the capture and the transcript. alongra reads its output.
- **Own capture is the fallback,** and the backup when the owner's tool didn't record.
- **Local speech-to-text is allowed, as an owner choice.** This is the one exception to "no model runs locally" (ADR 0019, 0020). It applies to the Listening category only.
- **Nothing shows during the call.** Results wait (ADR 0018).

**What the owner actually has (checked on this laptop, 2026-12-10):**

| Found | Detail |
|---|---|
| **Wispr Flow 1.6.1772**, running | Notetaker is set up: `%APPDATA%\Wispr Flow\flow.sqlite` has a `Meetings` table (3 short test meetings, the last on 28 Nov) and `meetings\<id>\` folders. Weekly-limit notices in its config suggest the free plan. |
| Notion desktop 7.46.1 | Notion AI Meeting Notes needs a Business plan. The Notion MCP's `query-meeting-notes` returned "requires a Business plan" for this workspace. |
| Microsoft Teams (new, Store app), Teams add-in for Office | |
| WhatsApp Desktop | Calls seen through UIA ("End call", "Mute microphone", caller name; [screen REPORT](../08-memory/experiments/screen/REPORT.md)). |
| Not installed | Zoom, Discord, Granola, Otter, Fireflies, Krisp, Plaud, screenpipe. |

So the owner's case is "has Wispr Flow". It is not hypothetical.

## 2. What the market does (December 2026)

**Bot-free capture on the laptop is now the norm for personal tools.** Granola, Wispr Notetaker, Notion, Plaud Desktop, Krisp and ChatGPT's Meetings plugin all record system audio plus mic. Otter and Fireflies still send a bot by default ([Wispr comparison](https://wisprflow.ai/notetaker/best-bot-free-ai-notetakers), [tl;dv](https://tldv.io/blog/bot-free-ai-note-takers/), [Krisp](https://krisp.ai/blog/best-bot-free-ai-note-taking-tools/)). **Every serious tool now has an MCP server.** So reading other tools' output is a normal, supported route, not scraping.

| Product | Capture | Way out for alongra | What users like / dislike |
|---|---|---|---|
| **Wispr Flow Notetaker** | Bot-free, mic + system audio. Mac since 5 Aug 2026, Windows since 15 Sep 2026. Detects calls not on the calendar; links calendar events. 21 languages incl. German ([Wispr Windows](https://wisprflow.ai/notetaker/wispr-notetaker-windows), [tl;dv review](https://tldv.io/blog/wispr-flow-notetaker-review/), [Computerworld](https://www.computerworld.com/article/4206765/wispr-moves-beyond-ai-dictation-with-note-taking-assistant.html)) | **Remote MCP** (OAuth; meetings, notes, summaries, to-dos, transcripts in portions, attendees, calendar; search doesn't cover transcripts) ([docs](https://docs.wisprflow.ai/articles/9551372685-connect-an-mcp-client-to-wispr-flow-remote-mcp-server), [notetakers MCP](https://docs.wisprflow.ai/articles/5166327995-switching-to-wispr-flow-keep-all-your-notetakers-in-one-place-mcp)). Plus local SQLite and files (§4.1) | Dictionary carries over. About 1 GB RAM while recording; "not ready as a team notetaker" (tl;dv, Mac only). Free plan: weekly limits; meetings older than 30 days locked |
| **Granola** | Bot-free, OS-level audio. Windows since June 2025. 31 desktop languages ([Windows](https://www.granola.ai/blog/granola-for-windows-setup-teams-and-zoom-capture-and-what-it-controls), [languages](https://docs.granola.ai/help-center/customising-granola/multi-language)) | **MCP** `mcp.granola.ai/mcp`: `get_meetings`, `search_meetings`; `get_meeting_transcript` and `search_transcripts` on paid plans only; free plan = last 30 days ([docs](https://docs.granola.ai/help-center/sharing/integrations/mcp)) | Liked: invisible, good structured notes. Disliked: speaker separation, no web app ([G2](https://www.g2.com/products/granola/reviews), [tl;dv](https://tldv.io/blog/granola-review/)). Class action filed 30 Jul 2026 |
| **Otter** | Bot joins by default | MCP connector (ChatGPT/Claude), transcripts and summaries ([OpenAI listing](https://openai.com/so-DJ/business/plugins/otter-ai/)) | The bot in the participant list is the main complaint behind the bot-free trend |
| **Fireflies** | Bot | **Official MCP** `api.fireflies.ai/mcp` (OAuth or key), all plans incl. Free ([docs](https://docs.fireflies.ai/mcp-tools/overview), [blog](https://fireflies.ai/blog/fireflies-mcp-server/)) | Same bot complaint |
| **Fathom** | Bot. The bot-free desktop app is Mac-only | REST API + webhooks + MCP `api.fathom.ai/mcp`, read-only, all tiers ([tl;dv](https://tldv.io/blog/fathom-mcp/), [Truto](https://truto.one/blog/best-mcp-server-for-fathom-in-2026/)) | Acquired by Superhuman (Sep 2026) |
| **Read.ai** | Bot or desktop app | REST API + MCP `api.read.ai/mcp`, OAuth 2.1, all plans, open beta ([support](https://support.read.ai/hc/en-us/articles/49381158409491-MCP-Server)) | |
| **tl;dv** | Bot or desktop | Public API (not verified here) | |
| **Notion AI Meeting Notes** | Desktop app: system audio + mic. Browser: mic only ([help](https://www.notion.com/help/ai-meeting-notes)) | API `meeting_notes` blocks with transcript children since API version 2026-03-11 ([query](https://developers.notion.com/reference/query-meeting-notes)); MCP `query-meeting-notes`. **Both need Business; the owner's workspace is refused** | Bundled with Notion AI on Business/Enterprise ([Notion AI](https://www.notion.com/product/ai)) |
| **Copilot in Teams** | Teams transcription (work tenants) | Graph `callTranscript`: **personal Microsoft accounts not supported** ([Graph](https://learn.microsoft.com/en-us/graph/api/calltranscript-get)) | |
| **Gemini in Meet** | "Take notes for me", for meetings you host. Personal Google AI Pro/Ultra since June 2026 ([9to5Google](https://9to5google.com/2026/06/29/google-meet-take-notes-ai-pro-ultra/), [Google](https://blog.google/products-and-platforms/products/workspace/take-notes-for-me/)) | A Google Doc in Drive, attached to the event, plus a notes email ([Chrome Unboxed](https://chromeunboxed.com/google-meet-expands-automated-note-taking-to-personal-google-ai-subscribers/)) | |
| **Zoom AI Companion** | Zoom's servers | `meeting_summary` and transcripts through cloud-recording endpoints; host plan, scopes, cloud recording needed. Forum threads report gaps ([dev forum](https://devforum.zoom.us/t/my-notes-transcripts-and-apis/142964)) | |
| **Krisp** | Bot-free | Integrations and Zapier; API/MCP listed only on a paid tier; FAQ says "no open API" ([integrations](https://krisp.ai/integrations/ai-meeting-assistant), [pricing](https://krisp.ai/try-krisp/)) | |
| **Plaud Desktop** | Bot-free, Windows ([Plaud](https://plaud.ai/pages/plaud-desktop), [support](https://support.plaud.ai/hc/en-us/articles/53792807283225-Download-the-Plaud-Desktop)) | Export (27 formats), Zapier. No public API or MCP found | |
| **ChatGPT Meetings (Dots)** | macOS beta plugin, bot-free. Streams audio to OpenAI; summaries and actions go to ChatGPT; Dots follows up ([Anarlog](https://anarlog.so/blog/grok-bot-vs-dots-vs-muse-meetings/)) | None for us | Closest to alongra's idea: capture → follow-up agent |
| **Meta Muse** | No native meeting capture found (same source) | — | |
| **Limitless / Rewind** | Bought by Meta 5 Dec 2025; Rewind shut down ([TechCrunch](https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/)) | — | Record-everything was not a moat |
| **screenpipe** | Local Whisper on meeting audio. Names speakers from calendar attendees; with 2 attendees the other one is auto-named ([docs](https://docs.screenpi.pe/meeting-transcription)) | Local API | Idea to copy: attendees → speaker names |
| **OpenClaw** | No built-in. ClawHub skills (Smart Meeting Notes, MeetCap, Meeting Autopilot), several flagged for review ([ClawHub](https://clawhub.ai/vanthienha199/smart-meeting-notes), [Meeting Autopilot](https://clawhub.ai/tkuehnl/meeting-autopilot)) | — | Pattern: transcript in, notes + tasks out |
| **Windows Live Captions** | On-device, system audio (mic optional). German supported ([Microsoft](https://support.microsoft.com/en-us/windows/use-live-captions-to-better-understand-audio-b52da59c-14b8-4031-aeeb-f6a47e6055df)) | UIA element `CaptionsTextBlock`, polled (used by [LiveCaptions-Translator](https://deepwiki.com/SakiRinn/LiveCaptions-Translator/8.1-windows-livecaptions-integration)) | One language at a time, no speakers, no timestamps, the window must stay open |

**Lessons for alongra:**
1. Bot-free capture on the laptop.
2. Split "you" from "them" by audio channel, not by guessing (mic vs system; Wispr stores them separately, StenoAI and TalkTrack do the same).
3. Name the others from calendar attendees (screenpipe).
4. The value is the follow-up, not the summary. Every tool makes summaries; only Dots and Muse-style agents follow up. alongra already has loops for that.

## 3. Detection: what the owner has and uses

Detection runs once at setup, then again on each new install or call. It is code only, with no model.

| Signal | How | What it tells us |
|---|---|---|
| **Installed apps** | Uninstall keys (HKLM, HKLM\WOW6432Node, HKCU), Store packages (`PackageManager`), Start-menu shortcuts | Notetakers (Wispr Flow, Granola, Krisp, Plaud, screenpipe, Otter desktop, Fathom, tl;dv, Read.ai) and call apps (Zoom, Teams, WhatsApp, Discord, Slack, Webex) |
| **Tool data on disk** | Known folders: `%APPDATA%\Wispr Flow\flow.sqlite` + `meetings\`, Granola's app folder, screenpipe's data dir | Which notetaker is actually used, and when it was last used |
| **Running processes** | Process list on start and on change | What runs right now (`Wispr Flow.exe`, `Granola.exe`, `ms-teams.exe`, `Zoom.exe`, `Discord.exe`, `WhatsApp.exe`) |
| **Calendar** (step-1 connector) | Conference links in events: `meet.google.com`, `zoom.us/j`, `teams.microsoft.com` / `teams.live.com`, Webex, Discord | Which meeting platforms the owner really uses, and how often |
| **Gmail** (step-1 connector) | Notes emails from Gemini ("Notes: …"), Zoom AI Companion, Fireflies, Otter, Fathom, Read.ai | Which cloud notetakers are attached to the owner's meetings. **The email is itself an adapter** (§4) |
| **Accounts already connected** | Notion plan (the MCP refuses meeting tools below Business); Google AI plan (Meet notes) | Which built-in notetakers can actually be used |
| **Live call** (sensor) | Active capture sessions on the mic endpoint (WASAPI `IAudioSessionManager2`: process id, state); call controls in UIA ("End call", "Leave", "Mute"); meeting URLs in the browser (`meet.google.com/xxx-xxxx-xxx`, `teams.live.com/…`, `app.zoom.us/wc/…`) | A call started or ended, in which app, and often with whom |

- **The registry "mic last used" store is not reliable here.** On this laptop, `CapabilityAccessManager\ConsentStore\microphone` stopped updating on 20 Oct 2026, although Wispr recorded on 28 Nov. Live audio sessions are the signal instead.
- **The result** is a small row per tool in `settings.toml`: `meetings.sources = ["wispr-flow"]`, plus `meetings.apps_seen = ["whatsapp", "meet", "teams"]`. The owner sees it as one sentence on the Settings page (ux §10): "alongra takes your meeting notes from Wispr Flow. If Wispr didn't record a call, alongra records it itself."
- **Order of preference when several exist:** the tool that recorded this call > the tool the owner used last > own capture.

## 4. Adapters: getting the transcript out

Rule: **official API or MCP first, then a local file the tool writes, then email, then screen reading.** Every adapter writes the same record item (§7.1).

| Tool | How alongra gets the output | Transcript with speakers? | Owner identified? | Effort | Verdict |
|---|---|---|---|---|---|
| **Wispr Flow** (the owner's) | **Done trigger:** watch `flow.sqlite` read-only (`Meetings.transcriptReady`, `summaryReady`, `endedAt`) and `meetings\<id>\refined.ndjson`. **Content:** the official MCP (OAuth once). Local fallback: `Meetings.summary`, `notes`, `speakerMap`, `participantNames`, `calendarEventExternalId` + `refined.ndjson` | Yes (`speakerMap`, corrected names carry over) | Yes: mic and system are captured separately (`liveCapturedMs: {mic, system}`); `identityContacts` maps the owner | S–M | **v1, first** |
| Granola | MCP `get_meetings` + `get_meeting_transcript` (paid). Free plan: notes only, 30 days | Paid: yes | From its mic/system split (exact label to check on first use) | S | v1 adapter, built when found |
| Fireflies | MCP or GraphQL API, free plan | Yes (bot diarization, names) | Name match with the owner's account | S | When found |
| Fathom, Read.ai | MCP / REST + webhooks | Yes | Name match | S | When found |
| Otter | MCP connector | Yes | Name match | S | When found |
| Gemini in Meet | Gmail notes email (already synced) → Doc link → Drive read (needs a Drive scope; not in step 1) | The notes Doc has a transcript tab if transcripts are on | Host = owner | S (mail) / M (Drive) | Mail in v1; Drive when the owner turns it on |
| Zoom AI Companion | Gmail summary email; API needs a paid host and cloud recording | Email: summary only | — | S (mail) | Mail only |
| Teams (personal) | No transcript API for personal accounts | — | — | — | Own capture |
| Notion AI Meeting Notes | API/MCP need Business | Yes | Creator = owner | S | Off for this owner; on if the plan changes |
| Krisp, Plaud, tl;dv | Export folder or Zapier | Varies | Varies | M | Only if the owner starts using one |
| screenpipe | Local API / SQLite | Whisper + calendar names | Yes | M | Only if installed |
| **Windows Live Captions** | UIA `CaptionsTextBlock`, polled each second, appended to a growing text | No speakers, no timestamps, one language | No | M | **Last resort only.** Own capture with Whisper is better on every axis |

**About "turn it on":**
- Wispr has its own call detection, on by default, and an auto-start setting where the plan offers it ([settings](https://docs.wisprflow.ai/articles/9319084321-notetaker-settings-explained-beta), [detection](https://docs.wisprflow.ai/articles/8955305188-meeting-detection-reminders-and-calendar-in-notetaker-beta)).
- alongra's job at setup: one card, "Turn on auto-start in Wispr", with what to click, or alongra clicks it through UIA with the owner's OK. It is a local setting, not an outward effect.
- alongra never taps during the call to ask (ADR 0018). Instead: **if 60 s into a detected call no new Wispr meeting folder is growing, alongra starts its own capture** (decision Q1). That covers the free plan's weekly limit, a crash, or a forgotten start.

## 5. Fallback: alongra captures and transcribes itself

### 5.1 Capture

- **Two streams, kept apart:**
  - **Mic** (WASAPI capture): this is the owner.
  - **System audio** (WASAPI loopback on the default render endpoint): this is everyone else.
- Per-app loopback (`AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK`, Windows build 20348+) would exclude music and notifications ([sample](https://learn.microsoft.com/en-us/samples/microsoft/windows-classic-samples/applicationloopbackaudio-sample/)). It returns **silence for `ms-teams.exe`** ([issue](https://github.com/microsoft/Windows-classic-samples/issues/414)). So: per-app loopback for WhatsApp and the browser, endpoint loopback for Teams, with a silence check that falls back to endpoint loopback.
- **Echo:** without headphones, the others' voices leak into the mic. Mic segments whose text and timing match a system segment are dropped as echo.
- **Format:** 16 kHz mono Opus, one file per stream, in 5-minute chunks. Blobs are named by hash, as in the record (§2 of the memory draft). One hour is about 25 MB for both streams.
- **In-person meetings:** everyone is on the mic. Diarize the mic stream; the owner is "unknown" until named (Q4).
- **The capture lives in the Rust sensor** (ADR 0009), next to the in-call signal it already needs.

### 5.2 Transcription options (the Listening category, ADR 0024)

**Measured on this laptop** (RTX 3050 6 GB Laptop, i5-12450HX). faster-whisper 1.x / CTranslate2 4.9, beam 5, Silero VAD. Audio: 7:09 of human German speech (Spoken Wikipedia "Definition freier Software") and 6:51 of human English (Spoken Wikipedia "Earth", part 1). Scripts: kept in the session scratchpad, not in the repo.

| Engine | German speed | English speed | VRAM | 1 h meeting takes | Quality seen |
|---|---|---|---|---|---|
| Whisper large-v3-turbo, fp16, GPU | **22× real time** (19 s) | **33×** (13 s) | 2.2 GB | ~2.7 min | German text near-perfect, incl. dates, "Creative Commons Attribution Sharealike 3.0", proper names; language found with p = 1.0 |
| Whisper large-v3-turbo, int8_float16, GPU | **26×** | **36×** | 1.2 GB | ~2.3 min | Same text |
| Whisper large-v3-turbo, int8, CPU only | 2.1× (203 s) | 2.3× (179 s) | 0 | ~28 min, all cores busy | Same text |
| Parakeet TDT 0.6B v3, int8, CPU (onnx-asr 0.x, Silero VAD defaults) | 7.1× (61 s) | 7.0× (59 s) | 0 | ~8.5 min | **Poor as run:** short choppy segments; it slipped into English inside German ("The Freien Enzyklopädy", "twenty fünf"); invented fillers ("Mm-hmm", "Oh. Happy. Okay."); "Storman" for Stallman. Untuned VAD may explain part of it |

Published accuracy for German (FLEURS WER): Whisper large-v3 4.3 %, Parakeet TDT v3 5.0 % ([NVIDIA paper](https://arxiv.org/pdf/2509.14128)). On a small Jetson test, turbo beat Parakeet on German, 3.8 % vs 7.6 % ([Turing Pi](https://turingpi.com/whisper-vs-parakeet-jetson-orin-nano-benchmarks/)). On Apple Silicon, Parakeet edged turbo, 4.8 % vs 5.1 % ([dev.to](https://dev.to/yapapp/parakeet-tdt-v3-vs-whisper-large-v3-turbo-vs-apple-speech-25-language-on-device-benchmark-on-apple-3d5n)). On paper both are good enough for German. On this laptop, turbo on the GPU is faster *and* was clearly better as run. **Local means Whisper turbo on the GPU; CPU-only is a slow backup** (about 28 minutes per meeting hour).

**Local limits:**
- No speaker separation among "the others". The mic/system split gives owner vs others, which is enough for one-to-one calls (most of the owner's calls). Diarizing a group locally (pyannote) is not measured here and adds setup.
- The GPU is shared. Transcribing after the call, not during it, keeps the call smooth.
- The model is a 1.6 GB download. alongra downloads it itself after one click; there is no manual setup.

**Cloud options** (list prices, December 2026):

| Service | Price per audio hour | Speakers | German | Notes |
|---|---|---|---|---|
| **Soniox** async | **$0.10** (real-time $0.12), diarization included ([pricing](https://soniox.com/pricing)) | Yes | Yes (60+ languages) | Wispr Flow itself uses Soniox (`native-language-evidence.json`: `soniox_native_final`) |
| **ElevenLabs Scribe v3** batch | **$0.20** (realtime $0.22); keyterms +$0.05 ([pricing](https://elevenlabs.io/pricing/api)) | Yes ("lowest diarization error we tested", vendor) | Yes | Keyterms can carry attendee names and project words |
| AssemblyAI STT-3.7 | $0.21 + $0.02 diarization; Universal-2 $0.15 ([pricing](https://www.assemblyai.com/pricing)) | Yes | Yes | |
| OpenAI `gpt-transcribe` / `gpt-4o-transcribe-diarize` / `gpt-4o-mini-transcribe` | $0.27 / $0.36 / $0.18 ([pricing](https://developers.openai.com/api/docs/pricing)) | Diarize model only | Yes | Same key as other OpenAI use |
| Deepgram Nova-3 Multilingual, pre-recorded | $0.31, diarization included ([pricing](https://deepgram.com/pricing)) | Yes | Yes | |
| Gemini 3.5 Flash-Lite | ≈ $0.08 (estimate: 32 audio tokens/s × $0.30/M input + transcript output at $2.50/M) ([pricing](https://aistudio.google.com/docs/pricing), [audio](https://ai.google.dev/gemini-api/docs/audio)) | Prompted labels only, less reliable | Yes | Timestamps and speakers are not its strength |

At 5 meeting hours a week, every cloud option costs **under $2 a month**. Price doesn't decide; German quality, speaker labels and one key less do.

### 5.3 The setup card (when nothing is found)

It grows out of the pill the first time a call ends with nothing recorded, never during the call (ux §11, "just in time"):

```
Your call with Lena wasn't recorded. Next time, how should I take notes?
  ● In the cloud · Soniox · about $0.10 per meeting hour · speakers named   [Paste key ↗ get one]
  ○ On this laptop · Whisper turbo · free · 1.6 GB download · ~3 min per hour · you vs. them only   [Download]
  ○ I'll use an app · Wispr Flow · Granola   [links]
```

- "Download" fetches the model, runs a 10-second self-test on the GPU, and shows "ready".
- The pick is written to `settings.toml` (`[models] listening = …`) and can be changed by saying it.
- The same card appears once in onboarding only if detection found no notetaker **and** the calendar shows meetings.

## 6. Live or after?

**v1: after the call.** There are no in-call offers, because ADR 0018 says never tap in a call.

What still happens during the call, all without a model:
- Own capture writes 5-minute chunks.
- Local or cloud transcription of each finished chunk runs in the background (cloud: no GPU load; local: low priority). So the transcript is ready about a minute after hanging up, not 3 minutes later.
- Chunks enter the record as they finish, so word search works mid-call. If the owner asks "what did Lena just say about the deadline?", recall finds it. The owner asked, so this is allowed.

Not in v1: models reasoning during the call; discreet in-call suggestions (issue #4's opt-in idea). Both are cheap to add later on the same chunks (Q5).

## 7. After the meeting: into memory, then to the owner

### 7.1 One record item per meeting

| Field | Example |
|---|---|
| `source` | `wispr-flow` · `granola` · `gmail:gemini-notes` · `own-capture` |
| `native_id` | Wispr meeting id; own-capture uuid |
| `calendar_event` | Google event id + occurrence start (§8), or null |
| `app` | whatsapp · meet · teams · zoom · discord · in-person |
| `people` | attendees (calendar), speaker map, caller name (UIA) |
| `segments` | `{t_start, t_end, speaker, is_owner, text}` |
| `tool_summary`, `tool_notes` | the tool's own summary and notes, kept as written |
| `audio` | blob hashes (own capture only; retention Q7) |

- The transcript is indexed like any record item: FTS5 plus embeddings, chunked by speaker turns. Forget reaches it like everything else.
- **The owner is identified by channel:** the mic stream in own capture, the mic channel in Wispr, the mic side in Granola. With bot tools, by matching the owner's account name. Otherwise `is_owner = unknown`. In that case the model may infer ("I'll send it tonight" right after Lena's question), but it marks such lines as unsure.

### 7.2 The runs

- **Meetings skip the triage gate.** A meeting is never noise. Every meeting goes straight to **consider** (Deep). It gets: the always-loaded notebook, the open-loop index, the calendar event, the people pages of the attendees, and the transcript (≈13k tokens per hour).
- **Consider produces:**
  1. **Loops in both directions.**
     - "You promised": `waiting_on: me`, with `matters_by` taken from the spoken deadline.
     - "They owe you": `waiting_on: them`.
     - Evidence is the transcript span: `[src:meeting:<id>#14:02]`.
  2. **Closed loops.** An open loop answered in the call is resolved with that span as evidence. For example, Mistral answers "travel isn't covered" on a call.
  3. **Fixed points** for agreed dates ("exam moved to 15 Feb"). From step 3 on, these are fixed-point rows with supersession and "disputed".
  4. **Notebook lines,** each with its source tag:
     - people pages: who they are, what's open with them;
     - project pages: decisions;
     - a 3–5-line journal entry with the link.
  5. **At most one offer, ready to use** (draft-by-cost): "Draft the follow-up to Lena with the 3 points?", "Add the 15 Feb exam to your calendar?" (through the gate).
- **What the owner said in the meeting** is a record of the owner's own words, like sent mail. It is first-class and sourced:
  `Promised Lena the case report by Fri [src:meeting:wf-9877#14:02 · you said]`.
  It does **not** become a `[you:]` line. `[you:]` is what the owner told alongra, and it carries authority: rules, owner lines that can't be overwritten. A transcription error must not gain that authority (Q4).
- **Dream** (nightly) folds the day's meetings into `now.md`, people pages and lessons, like any other source.
- **Procedures** (step 4): repeated after-meeting steps become `SKILL.md` offers. Example: "after user-study calls you save the recording and open a T3 Code session".

### 7.3 What the owner sees, and where

All of it follows ADR 0018: the result waits.

| Where | What |
|---|---|
| **The pill, when clicked** (results wait) | `Call with Lena · 32 min · 3 you promised · 2 they owe you · notes ↗` |
| **At the source**: opening the calendar event, the WhatsApp chat with the caller, or the meeting in Wispr/Granola | The same line, plus the one ready offer ("Follow-up draft ready ↗") |
| **A confident tap** after the call ends | Only when a promise is due very soon ("by tonight") and the learned confidence for this kind of offer is high |
| **`notes ↗`** | The tool's own meeting page when one exists (Wispr, Granola); otherwise alongra's meeting card grown from the pill: summary, the promises, the transcript with timestamps. Clicking a promise jumps to its moment |
| **Later answers** | "What did we agree with Lena?" works from the record and the people page, with the transcript time as the link |

There is no meetings inbox and no list of past meetings. Search covers that (ux §9).

## 8. Calendar linking

1. **The tool's own link.** Wispr stores `calendarEventExternalId` + `calendarOccurrenceStartAtUtc`. Granola and Gemini notes are attached to the event. These count as sure.
2. **Own capture.** Take candidate events that overlap the call by ±10 minutes. Then score:
   - **Sure:** the browser URL's meeting code equals the event's conference link (`meet.google.com/abc-defg-hij`), or the Teams/Zoom join id matches.
   - **Sure:** the WhatsApp caller name (from UIA) matches an attendee or a people page.
   - **Likely:** time overlap only. The model gets it as a hint; the UI doesn't name it.
   - **None:** ad-hoc call. Link to the person only.
3. **People:** attendees and speakers are matched to `people/<name>.md`. A new person gets a page after a second meeting or on the owner's word.
4. **Projects:** the event title and description, plus the people pages' projects. Consider decides.
5. **No write-back by default.** Putting the notes link into the event description would change the owner's calendar. It is a setting (Q6) and goes through the gate (ADR 0004).

## 9. Recommendation

1. **Wispr Flow is the owner's meeting source in v1.** Read its output through the official MCP. Use its local SQLite only as the "meeting done" trigger and offline fallback.
2. **alongra records itself when nobody else did** (60 s into a detected call), without asking during the call.
3. **Listening default: cloud Soniox** ($0.10 per hour, speakers, German; the engine Wispr already uses). Run a bake-off on 3 of the owner's real recordings in step 2 against ElevenLabs Scribe v3 and local turbo. **Local Whisper turbo is the owner option** (measured 22–36× real time on this GPU), and the automatic fallback when offline.
4. **After the call only.** Chunks are stored live for word search; no model runs during the call.
5. **Meetings go straight to consider.** They create loops in both directions, close answered loops, add fixed points and people lines. The owner's spoken words are sourced as "you said", not `[you:]`.
6. **Shown when the owner comes back:** the pill line and the source (event, chat, tool page). There is no inbox.
7. **Adapters for other tools are built only when detection finds them.** Fireflies, Granola, Read.ai and Fathom are each about a day's work, since all have MCP. Gmail notes emails (Gemini, Zoom) come free with the Gmail connector. Live Captions is dropped.

## 10. Owner decisions

1. **A call starts and no notetaker is recording. What does alongra do?**
   - **a. Records it itself, every call, silently (recommended).** Open by default; nothing to remember; the pill shows its usual running dot.
   - b. Records calendar meetings itself; ad-hoc calls (WhatsApp, Discord) only after a click on the pill's quiet record dot.
   - c. Never; only the owner's own tool records.
2. **How does alongra read Wispr Flow?**
   - **a. Official MCP for content, local SQLite as the "done" trigger (recommended).**
   - b. Local SQLite and files only: no sign-in and works offline, but undocumented and may break on Wispr updates.
   - c. MCP only, polled every few minutes.
3. **Default transcription when alongra records itself (Listening category)?**
   - **a. Cloud, Soniox ($0.10/h, speakers named), confirmed by a 3-recording bake-off in step 2 (recommended).**
   - b. Local Whisper turbo on the GPU: free and offline; you vs. them only.
   - c. ElevenLabs Scribe v3 ($0.20/h, keyterms for names).
   - d. Local first; cloud only for meetings with 3+ people.
4. **How do the owner's own words in a meeting count?**
   - **a. Sourced as "you said" (like sent mail): they make loops and facts, but can't override `[you:]` lines or rules (recommended).**
   - b. As `[you:]` when they are on the mic channel.
5. **Anything during the call in v1?**
   - **a. Nothing but storing chunks; models run after hang-up (recommended).**
   - b. Silent chunked consider during the call: memory only, no offers.
   - c. Opt-in discreet in-call suggestions (issue #4); not in v1.
6. **Where do meeting notes live?**
   - **a. In alongra's record and notebook, linking to the tool's own page; nothing copied out (recommended).**
   - b. Also create a Notion page per meeting (a plain page; the owner's plan has no Notion meeting-notes tools).
   - c. Also add the notes link to the calendar event (through the gate).
7. **How long is own-capture audio kept?**
   - **a. 14 days, like screen text; transcripts forever (recommended).**
   - b. Forever.
   - c. Deleted once transcribed.

## 11. Changes to spec and ADRs (after the owner's picks)

- **New ADR 0025: Meetings.** It records:
  - the owner's notetaker comes first;
  - own capture is the fallback;
  - meetings go straight to consider;
  - spoken words count as "you said";
  - results wait.

  It amends:
  - **0019:** "No model runs locally" gets one exception: the Listening category may use a local engine if the owner chooses it.
  - **0020:** "Transcription goes to a cloud model. There is no local whisper" becomes "cloud by default; local Whisper is an owner option and the offline fallback". This returns to ADR 0012's original line, "local transcription where it's free and good enough".
  - **0024:** Listening accepts `local:<model>` as well as cloud models.
  - **0008:** sensor 3 (in-call) is defined as active mic capture sessions plus call controls in UIA plus meeting URLs. Capture of the mic and system streams is added to the sensor.
- **Spec:**
  - **§5.1:** add `{ t: "call"; state: "start" | "end"; app; pid; peer?; url? }`; `inCall` is derived from it.
  - **§12:** add a "Meeting sources" block (Wispr Flow MCP + local DB, Granola/Fireflies/Read.ai/Fathom MCP, Gmail notes emails, own capture).
  - **§14:** `transcription = "openai:transcribe"` becomes `listening = "soniox:async"` (or `"local:whisper-large-v3-turbo"`).
  - **§15:** audio retention; Never watch on a call app also stops capture; Forget reaches transcripts and audio.
  - **§17:** a meeting use case ("call with Lena → promises in both directions, shown at the event").
  - **§18:** placement below.
- **Memory draft:**
  - §2: the meeting item type.
  - §5: meetings skip the triage gate.
  - §11: step 2 gains meetings.
- **ux.md:**
  - a status line for meetings;
  - the Settings "Watching" sentence names the meeting source;
  - the onboarding "just in time" list gains the meetings setup card.

## 12. Build-order placement

| Memory step ([draft §11](../08-memory/memory-v1-draft.md)) | Meetings part | Proves |
|---|---|---|
| **1** Gmail, Calendar, Notion, notebook, chat | Calendar sync already gives meeting events with conference links. Detection (§3) runs at setup. Gmail notes emails (Gemini, Zoom) are ingested as ordinary mail | "What meetings do I have with Lena this week?" |
| **2** WhatsApp, voice notes, triage, loops, heartbeat | **The core:** the Listening pipeline (shared with voice notes) · in-call sensor · Wispr Flow adapter · calendar linking · meeting → consider → loops both ways and closed loops · pill line and at-source result · Soniox bake-off | "Call with Lena → 'you promised the report by Fri' loop + 'Lena sends data' loop, shown when I open the event" |
| **3** Dream, fixed points | Dates from meetings become fixed points · people pages from meetings · **own capture + local Whisper option + setup card** | "Exam moved to 15 Feb (said in a call) clashes with Metz" |
| **4** Screen moments, procedures | After-meeting procedures · optional in-call silent mode (Q5b) | "After user-study calls, do your usual?" |

- **Why own capture is in step 3, not 2:** the owner already has Wispr Flow, so step 2 can prove the memory value without building audio capture. If Q1 = a and Wispr's free-plan limits bite in step 2, own capture moves forward. Its parts (WASAPI in the Rust sensor, chunk writer, transcription call) are independent of the rest.
- **Spec milestones:**
  - M1: in-call signal and capture in the sensor;
  - M3: meeting sources as connectors;
  - M5: after-meeting offers.

# WhatsApp: which way in (v1 gap, 2026-12-10)

The owner asked: "For WhatsApp I think Web is the best way; if there is something better, let me know."

Short answer: for **reading everything into the record**, something is better. A linked-device library (whatsmeow) does the ingest in code, with full history, media and no read receipts. Driving the WhatsApp Web page with an agent is still the safest *fallback*, but it is a poor ingest pipe. Ban risk is real but low for this use, and it is the owner's call (§7).

Status: draft for the owner's decision. Nothing here is decided yet.

## 1. The need

- **Every message, in and out, into the record, in near real time.** This includes messages the owner sends from the phone. Each one has its sender, chat, time, and any edits or deletes.
- **The record is written by code only** (ADR 0023 "true records"). An agent reading the page and writing what it saw doesn't meet that guarantee.
- **Media is stored as files.** Voice notes and recordings are transcribed on arrival (Listening, ADR 0024). Example: a 10–15 min recording arrives, then a T3 Code session gets the file and the transcript.
- **Triage by the Quick model on every message** (ADR 0024). This needs a cheap event per message, not an agent run per message.
- **History on link,** so "what did Ali say last month" works on day 1.
- **Occasional replies,** sent only after approval (ADR 0004), at most a few a day, to existing chats.
- **One personal number** (Germany). It is the owner's main line to students and colleagues, so losing it would be severe.
- **Nice to have:** the owner's phone keeps its unread badges and notifications. alongra doesn't change how WhatsApp looks to the owner.
- The laptop runs Windows 11 Home, on 24/7.

**What the current plan (ADR 0016) gets wrong for this need:** it is built for an agent that occasionally opens a chat. It isn't built for continuous ingest.
- It would need a model in the loop for every message.
- Every chat that gets opened is marked read on every device, so the owner loses unread badges on the phone.
- Media needs clicks.

## 2. Options

### 2.1 Viable options

| | A. WhatsApp Web, agent drives the UI (ADR 0016 today) | B. WhatsApp Web in the agents' Chrome, code reads the page's own data | C. whatsmeow linked device (via `wacli`) | D. Baileys linked device | E. Beeper Desktop + its local API | F. mautrix-whatsapp + own Matrix server |
|---|---|---|---|---|---|---|
| **How** | Playwright/CDP, accessibility snapshots, model decides | Real WhatsApp Web tab. A script reads its in-page message store and events, like [wa-js](https://github.com/wppconnect-team/wa-js) / [whatsapp-web.js](https://github.com/wwebjs/whatsapp-web.js) | Go client of the multi-device protocol, linked as a device. [wacli](https://github.com/openclaw/wacli) is a ready CLI + sync daemon on it | TypeScript client of the same protocol, in-process in the worker | Beeper app runs a whatsmeow bridge (cloud or on-device). [Desktop API](https://developers.beeper.com/desktop-api/) + MCP on localhost | Self-hosted homeserver + bridge (whatsmeow) |
| **Ingest quality** | Poor. Chat-list previews are truncated. Full text needs opening chats (marks read). A model is in the loop, so it isn't code-written | Good. Every message event, without opening chats | Very good. Every message event, incl. messages sent from the phone (`from_me`), edits, deletes, calls, status ([sync docs](https://github.com/openclaw/wacli/blob/main/docs/sync.md)) | Very good (same protocol) | Good. WebSocket `message.upserted` is experimental and "skipped" if not yet retrievable ([docs](https://developers.beeper.com/desktop-api/websocket-experimental)) | Very good, as Matrix events |
| **History on link** | What WhatsApp Web loads (recent window). Older history needs scrolling per chat plus "get from phone" | Same window as A, but readable in bulk | Recent ~3 months by default. `--full-history` asks for more (seen: ~3 years). Per-chat backfill from the phone ([auth](https://github.com/openclaw/wacli/blob/main/docs/auth.md), [history](https://github.com/openclaw/wacli/blob/main/docs/history.md)) | Same protocol. `syncFullHistory` has had bugs ([Hermes #11951](https://github.com/NousResearch/hermes-agent/issues/11951)) | "Message history might be limited" | Backfill supported by the bridge |
| **Media / voice** | Per-message menu clicks. Fiddly for voice notes | The page's own download/decrypt | Download + decrypt, 100 MiB default (up to 2 GiB). Expired media can be re-requested from the phone. Voice notes are Ogg/Opus ([media](https://github.com/openclaw/wacli/blob/main/docs/media.md)) | Yes ([OpenClaw](https://docs.openclaw.ai/channels/whatsapp)) | Attachments via the API, local file paths | Yes |
| **Send** | Agent clicks. Soft gate only | Page's own send function. Soft gate | `wacli send text/file/voice`, reply quoting. alongra owns the tool, so the **hard gate** applies ([send](https://github.com/openclaw/wacli/blob/main/docs/send.md)) | Yes, hard gate | API `messages.send`, hard gate | Via Matrix, hard gate |
| **Read receipts / unread** | Opening a chat marks it read everywhere | Not marked unless we call it | Not marked unless asked (`chats mark-read`). `--presence-mode quiet` keeps phone notifications | Default on in OpenClaw. A presence bug silenced phone notifications on personal numbers (Sep 2026, [FaserF #1091](https://github.com/FaserF/hassio-addons/issues/1091)) | Beeper's choice | Bridge's choice |
| **Ban risk** (§3) | Very low. Genuine client, human pace | Low. Genuine client plus an injected script | Low for this use. Unofficial client fingerprint | Low–medium. Oct 2025 ban wave on v7 release candidates | Low (same as C) | Low (same as C) |
| **Breakage** | UI changes. The model adapts, at token cost | WhatsApp Web internals change often. wa-js / wwebjs ship fixes (both pushed 9–10 Dec 2026) | Protocol changes are rarer and fixed fast. whatsmeow has weekly commits (9 Dec 2026), backed by Beeper. **Passkey-gated pairing is not supported yet** | Long release gap (Nov 2025 → Jul 2026), then 7.0.0 on 1 Dec 2026 and 7.2.0 on 9 Dec ([releases](https://github.com/WhiskeySockets/Baileys/releases)) | Beeper ships the fixes. The API is "experimental" | Bridge monthly (v0.2611.0, 16 Nov 2026) |
| **RAM / CPU** (estimate, measure) | Chrome + WhatsApp Web tab ~0.5–1 GB, plus model calls | ~0.5–1 GB, no model calls | One Go process, tens of MB | In the worker, tens of MB | Electron app ~0.5–1 GB | Homeserver + bridge + DB, ~0.5 GB+, needs WSL/Docker |
| **Build effort** | Low to start, high to make reliable | Medium: injected reader, event bridge, re-inject on reload | Low: run as a sidecar like the sensor, read its webhook/NDJSON, map to the record | Medium: own the session, the store and the bug fixes | Low, but depends on a closed app | High for one user |
| **License** | n/a | wa-js Apache-2.0, whatsapp-web.js Apache-2.0 | wacli MIT, whatsmeow MPL-2.0 | MIT | Proprietary app (free tier) | AGPL-3.0 |

Wrappers aren't separate options:
- [WAHA](https://waha.devlike.pro/docs/engines/gows/) (Apache-2.0) is a REST server over engines that are B (WEBJS/WPP), D (NOWEB) or C (GOWS).
- Evolution API uses Baileys. Its 2.4.0 release (May 2026) [requires license activation](https://newreleases.io/project/github/evolution-foundation/evolution-api/release/2.4.0-rc1).

For one local user, both only add a server between us and the library.

### 2.2 Ruled out, and why

| Option | What it is | Why not |
|---|---|---|
| **G. WhatsApp for Windows, UIA** | The sensor reads the app's WebView2 child: 9k chars in 41 ms ([screen REPORT](../08-memory/experiments/screen/REPORT.md)) | Sees only the open chat. No media, no history. Reading hidden chats means driving the owner's app. It stays what it is today: screen moments, not ingest. |
| **G'. WhatsApp for Windows, local database** | WebView2 IndexedDB. Message bodies are encrypted (`msgRowOpaqueData`, [mazzo.li](https://mazzo.li/posts/whatsapp-backup.html)) | Forensic tools exist ([WAren6](https://github.com/MayukXT/WAren6), GPL-3.0), but "may need the logged-in WhatsApp runtime" for recovery. It is ingest-only and fragile, and media is only what's already on disk. wacrawl (issue #2) is macOS-only. |
| **H. Cloud API "coexistence"** | Official: one number on the WhatsApp **Business** app and the Cloud API at once ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users)) | The owner's account would have to become a Business account (contacts see that), and it needs a Tech Provider/BSP. **"Group chats will not be synchronized."** WhatsApp for Windows isn't a supported companion, and history is limited to 6 months. Replies outside the 24 h window need paid templates. |
| **I. WhatsApp "Agents"** (Settings › Agents, beta since Sep 2026) | Official API for personal AI agents ([WABetaInfo](https://wabetainfo.com/whatsapp-is-rolling-out-chats-with-third-party-agents/), [9to5Mac](https://9to5mac.com/2026/09/07/whatsapp-will-soon-let-users-chat-with-up-to-five-third-party-ai-agents/), [terms](https://www.whatsapp.com/legal/third-party-agents-terms)) | The agent "can only read what the user shared in the chat with it" and "cannot access other conversations". It is not E2EE, and only limited countries have it. **No ingest.** It could later be a phone channel: the owner forwards a voice note to "alongra", or alongra pings the owner. That's a separate decision. |
| **J. EU DMA interop** (BirdyChat → Balsio, Haiket) | Third-party apps chat with WhatsApp users. 1:1 since Nov 2025, groups since 4 Dec 2026 ([Meta](https://about.fb.com/news/2026/12/messaging-interoperability-whatsapp-brings-group-messaging-to-third-party-chats-in-europe/)) | It lets *other people* use another app. It gives no access to the owner's existing chats, and becoming a provider means a Meta agreement plus E2EE. It doesn't help. |
| **Business Platform as "an assistant"** | Meta barred general-purpose AI assistants from 15 Jan 2026 ([TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/)). The EU ordered an interim reinstatement in June 2026 ([The Decoder](https://the-decoder.com/chatgpt-returns-to-whatsapp-in-europe-after-eu-forces-meta-to-open-the-door-to-rival-ai-bots/)) | Irrelevant here: that is a bot *number*, not the owner's chats. |

## 3. Ban risk: the evidence

- **WhatsApp's rule:** using unofficial clients can get an account banned ([About account bans](https://faq.whatsapp.com/465883178708358)). Detection methods aren't published.
- **Who gets banned:**
  - Reports cluster on bots, bulk sends, messages to unsaved numbers, being added to groups, and fresh numbers. Examples:
    - [Baileys #1983](https://github.com/WhiskeySockets/Baileys/issues/1983): 15–20 messages to unsaved contacts, then restricted, then banned.
    - [#2131](https://github.com/WhiskeySockets/Baileys/issues/2131): bulk sends.
    - [#2663](https://github.com/WhiskeySockets/Baileys/discussions/2663): new Business number banned at link, June 2026, later reversed.
  - **One real wave:** Oct 2025, on Baileys v7 release candidates ([#1869](https://github.com/WhiskeySockets/Baileys/issues/1869)). It hit mostly bot numbers. Two personal numbers were also banned and restored within hours.
- **Read-only use:**
  - "Has anyone been banned that's only using it for reading messages?" was asked in Oct 2025 and again in May 2026 ([#1869](https://github.com/WhiskeySockets/Baileys/issues/1869)). Nobody reported a case.
  - We found none elsewhere either.
- **The largest real-world sample is Beeper.**
  - Its WhatsApp support has run on whatsmeow/mautrix for personal accounts for years.
  - We found no WhatsApp ban wave against Beeper users in 2025–2026. This is absence of evidence, not proof.
  - Beeper itself warns only that "sending too many messages might result in account suspension" ([Desktop API](https://developers.beeper.com/desktop-api/)).
- **Agent projects use it on personal numbers:**
  - OpenClaw (Baileys): "personal-number/self-chat setups are fully supported", though a separate number is recommended ([docs](https://docs.openclaw.ai/channels/whatsapp)).
  - Hermes (Baileys): "Meta can restrict or ban the linked number", and a dedicated number is suggested ([docs](https://hermes-agent.nousresearch.com/docs/user-guide/messaging/whatsapp)).
- **Browser routes:**
  - The protocol client is the real WhatsApp Web, so there is no client fingerprint.
  - The remaining signals are automation and behaviour.
  - Vendor claims like "ban waves every 2–3 months for Puppeteer tools" are unverified and come from sellers of alternatives ([example](https://kraya-blog-platform.vercel.app/whatsapp-automation-ban-risk)).
- **Our judgment** (not measured): for one old personal number that reads everything and sends a few approved replies a day to existing chats:
  - A/B are very low risk.
  - C/E are low.
  - D is low–medium, because the library is less stable.
- **The consequence is severe:** the main number is lost, possibly permanently, and appeals go through the app.
- **Mitigations for C:**
  - presence quiet, no read receipts, no bulk;
  - sends paced, and only to chats that already exist;
  - no repeated re-linking;
  - pin the library version and update within days of a protocol change;
  - the phone stays the primary device.

## 4. Breakage: the evidence

- **Device linking changed in mid-2026.**
  - A vendor reports a passkey ("Shortcake") step from late June that broke linking for Baileys, whatsmeow and whatsapp-web.js with 428 errors ([Whapi, vendor](https://whapi.cloud/blog/understanding-whatsapp-new-passkey-security-webauthn-explained)).
  - Baileys shipped 7.0.0-rc14 on 29 Jul 2026.
  - wacli today: "Passkey-gated pairing is not yet supported … auth stops with an actionable error."
  - A real Chrome can pass a passkey step. **This is the main argument for keeping the browser as a fallback.**
- **Baileys quality in 2026:**
  - a 5-month release gap;
  - a history-sync bug that broke message routing (Hermes, Apr 2026);
  - a presence bug that silenced the owner's phone notifications (Sep 2026);
  - six security advisories fixed in 7.0.2 (Dec 2026).
- **whatsmeow / wacli:**
  - whatsmeow has commits every few days.
  - The mautrix bridge releases monthly.
  - wacli shipped v0.28.0 on 9 Dec 2026, with a Windows named-pipe transport and `--presence-mode quiet` "for personal-number mirrors".
- **WhatsApp Web internals** move often. whatsapp-web.js 1.34.6 was "a fix for recent WhatsApp Web changes". A UI-driven agent survives them, at token cost and with slower ingest.

## 5. What others do

| Product | WhatsApp route | Reads the user's own chats? |
|---|---|---|
| **OpenClaw** | Baileys linked device, "production-ready". An experimental whatsmeow device for calls. `wacli` (whatsmeow) lives in the openclaw org ([docs](https://docs.openclaw.ai/channels/whatsapp)) | Yes, as a channel. Separate number recommended |
| **Hermes Agent** | Baileys bridge (Node). Also the official Cloud API, and a plugin for the new WhatsApp Agents API ([docs](https://hermes-agent.nousresearch.com/docs/user-guide/messaging/whatsapp), [plugin](https://hermesagent.com/marketplace/whatsapp-agent-platform)) | Baileys: yes. Agents API: only its own chat |
| **Grok Bot** | Through OpenClaw with a SuperGrok/X Premium login (May 2026, [xAI](https://x.ai/news/grok-openclaw)). No native WhatsApp bot | Via OpenClaw |
| **OpenAI (ChatGPT / Dots)** | Official bot number. It left WhatsApp on 15 Jan 2026 and returned in the EEA after the EU order ([OpenAI](https://openai.com/index/chatgpt-whatsapp-transition/)) | No |
| **Meta Muse** | Reachable as a chat in WhatsApp ([Meta](https://about.fb.com/news/2026/09/introducing-muse)) | No report of it reading WhatsApp chats |
| **Beeper** | mautrix-whatsapp (whatsmeow), cloud or on-device. Local Desktop API + MCP | Yes |

Nobody uses UI-driven WhatsApp Web for ingest. Everyone who reads the user's chats uses a linked-device library.

## 6. Recommendation

**C: a whatsmeow linked device via `wacli`, with WhatsApp Web in the agents' Chrome kept as the fallback.**

- **Run** `wacli sync --follow --presence-mode quiet --download-media --events --webhook http://127.0.0.1:<port>`. It runs as a sidecar the worker starts, like the Rust sensor (ADR 0009 pattern).
- **Each message goes into the record:** the webhook event is written by code; media goes into the blob store by hash. Voice notes and audio go to Listening on arrival, then to triage (Quick).
- **Sends:** a `whatsapp.send` tool wraps `wacli send`. It is **hard-gated** (ADR 0004); today WhatsApp is only soft-gated in the browser. Sends delegated to the daemon are serialized and can be paced. A send whose outcome is uncertain is checked in history before any retry, which matches ADR 0004's idempotency rule.
- **History on link:** full history with a size cap (D2). Older media is fetched on demand, with `--retry-on-phone` for expired media.
- **No read receipts and no unread changes.** The owner's phone looks exactly as before. ADR 0016's "read receipts are acceptable" isn't needed any more.
- **Fallback is B, built only when needed:** if pairing gets passkey-gated before wacli supports it, or if the owner wants the lowest risk after a scare. The agents' Chrome profile with WhatsApp Web stays available for an agent that needs to *see* a chat.
- **Why not Baileys,** even though the worker is TypeScript: it had more bugs and a weaker release record in 2026, and a sidecar costs us little.
- **Why not Beeper:** it adds a closed app and an experimental API on top of the same protocol and the same risk class. It's still the best choice if we want zero protocol maintenance.
- **Why not stay with A:** ingest by a model breaks "code writes the record", costs a model call per message, clears the owner's unread badges, and fetches media by clicking.

## 7. Decisions for the owner

**D1. Which way does alongra read and send WhatsApp?**
1. **Linked-device library (whatsmeow via wacli), with WhatsApp Web in Chrome as the fallback.** Best ingest, hard gate, smallest footprint. Low but real ban risk on your main number. *(recommended)*
2. **WhatsApp Web in the agents' Chrome, with code reading the page's own data (B).** Lowest ban risk, nearly the same ingest. Heavier, and it breaks more often when WhatsApp Web changes.
3. **Keep ADR 0016 as is (A).** The agent drives the page. Weakest ingest, and chats get marked read.
4. **Beeper Desktop and its local API.** Beeper maintains the protocol. It's a closed app with an experimental API, and the same risk as 1.

**D2. How much history on first link?**
1. **Full history, capped at 2 GB.** Media for the last 90 days is downloaded right away, and older media on demand. *(recommended)*
2. The recent window only (about 3 months).
3. From now on only.

**D3. Does alongra ever mark chats read?**
1. **Only the chat it just sent an approved reply to.** Everything else stays unread on your phone. *(recommended)*
2. Never.
3. Whenever it reads a chat (today's ADR 0016).

## 8. What changes if D1 = 1

- **ADR 0016** is superseded by a new ADR 0025, "WhatsApp via a linked-device library":
  - wacli/whatsmeow sidecar, linked once by QR;
  - quiet presence, no read receipts;
  - the record is written by code;
  - hard-gated sends;
  - WhatsApp Web in the agents' Chrome as the fallback and for visual checks.
  - Consequences: ban risk accepted by the owner, with the mitigations in §3; we keep up with protocol changes; passkey pairing is a known gap.
- **ADR 0004:** add WhatsApp send to the hard-gated tools.
- **spec §12 Connectors:** the WhatsApp row becomes:
  - Read: chats, media, history.
  - Write: send text/file/voice (commit).
  - How: `wacli sync --follow` sidecar (whatsmeow), ADR 0025.
- **spec §4 Data layout:** add `whatsapp\` (the wacli store; the session keys stay in it, under the user profile). `chrome-profile\` keeps WhatsApp Web only as the fallback.
- **spec §17 UC2:** "fetch audio via WhatsApp Web into the repo" becomes "the audio is already in the record and transcribed; copy it into the repo".
- **spec §18:** WhatsApp moves out of M6 into memory build step 2 (already the case in ADR 0023).
- **spec §19 Code to borrow:** add wacli (MIT) and whatsmeow (MPL-2.0).
- **spec §20 Risks:** "WhatsApp Web UI changes" becomes "WhatsApp account restriction (owner-accepted) · protocol and pairing changes (passkey) · keep wacli current".
- **ux §11:** the QR is rendered inline from `wacli auth --qr-format text`. Phone-number pairing code is the alternative. "The QR code refreshes in place" still holds. A `logged_out` event becomes one Reconnect card.
- **memory-v1-draft §12 step 2:** "WhatsApp Web + voice-note transcription" becomes "WhatsApp connector (wacli) + voice-note transcription".
- **To verify before building:**
  1. Linking the owner's number with wacli on Windows works without a passkey step.
  2. `--presence-mode quiet` keeps phone notifications.
  3. A full-history size and duration test.
  4. A 15-minute voice note goes end to end (download, Listening, T3).

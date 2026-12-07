# Reading the screen: how alongra knows exactly what the owner is looking at

Research report for §8 memory, decision 4 ("read the screen only, no extension"). Date: 2026-12-07.
Machine: Windows 11 Home 26200, i5-12450HX (8 cores, 12 threads), 16 GB, Intel UHD + RTX 3050 6 GB, no NPU.
Two monitors: laptop panel 1920×1080 at 125 % (iGPU) and an external 2560×1080 (driven by the other GPU).
Scripts and raw numbers: [README.md](README.md), [results/](results/).

## The answer in short

- **Read structure, not pixels.** UI Automation (UIA) gives the text, the URL and the window of every visible app in 10–100 ms, at almost no CPU. Chromium has spoken native UIA since Chrome 138. Electron and WebView2 apps expose the same tree.
- **Get identity from ids, not guesses.** The URL often carries the exact id: Gmail's `#inbox/FMfcg…` token decodes to the API thread id (tested 10/10). Calendar, Notion and Outlook URLs carry theirs too.
- **When there is no id, match what is on screen against what the connectors already hold.** Visible text shingles are looked up in the index. A strict coverage rule gave 0 % false "sure" on items alongra does not have.
- **Pixels only where structure is empty.** Windows.Graphics.Capture plus the built-in Windows OCR reads one window in 50–150 ms on the CPU. It runs only for canvas apps, images and remote desktops.
- **Images to the cloud only on a trigger,** as the fixed decisions say. A local vision model is not needed for this job.
- **Three levels: sure, likely, unsure.** Only "sure" may name an item to the owner. "Likely" is a search hint for the model, never a claim. "Unsure" keeps the offer general.

## 1. What I measured on this machine

All numbers are from the scripts in this folder, run in Python through COM/WinRT. The real sensor will be Rust (ADR 0009). The cost is dominated by the cross-process calls, so Rust will be about the same or a little faster.

| Step | Measured | Notes |
|---|---|---|
| List all top-level windows (process, monitor, z-order, minimized, cloaked) | 2.5 ms | Win32. "Cloaked" marks windows on other virtual desktops, so alongra's own agent desktops are never read as the owner's screen. |
| Window title | 1–11 µs | |
| UIA element from a window | 0.4–1.2 ms warm, 2–42 ms first touch | |
| Browser address bar (Brave, Chrome) | 6–25 ms | Works even when the window is minimized. Chrome hides `https://`. |
| Document URL (Chromium, Electron, WebView2) | 6–48 ms | Chromium puts the page URL in the Document's Value. Electron apps give their own URL (`t3code://app/#/…`, `vscode-file://…`). WhatsApp for Windows gives `https://web.whatsapp.com/`. |
| Visible text of a whole window, one cached UIA call | 11–100 ms for Chromium/Electron (300–800 nodes, 1.6–9 k visible characters); 73–188 ms for File Explorer | One `BuildCache` call over the subtree, then a local walk (1–20 ms). |
| Document TextPattern | 16–28 ms | Only where the page tree is built. |
| WhatsApp for Windows | Top-level tree: COM error or 26–39 nodes (the WinUI shell). WebView2 child window: **336 nodes, 9,178 characters in 41 ms, even when minimized** | The app is a WinUI host around web.whatsapp.com. The sensor must query the `Chrome_WidgetWin_0` child window. |
| Lazy accessibility | Brave: 59 nodes on first touch, 447 nodes ~150 ms later. Antigravity (Electron): 14 nodes, then 280–294 on the next query. | The first UIA query switches the renderer tree on. The sensor must retry once after ~1.5 s. |
| Minimized Chrome | 68 nodes: toolbar and URL only, no page text | A minimized window is not "on screen" anyway. |
| Windows.Graphics.Capture, one window | First frame in 73–153 ms. **Works for an occluded window**, no frame for a minimized one | No yellow border needed (`draw_border=False`). |
| GDI grab of one monitor | 27–35 ms | |
| Windows OCR (Windows.Media.Ocr), full 1920×1080 screen | 68–145 ms warm, 348 ms first call | CPU only. **Only en-GB and en-US are installed here.** German needs the de-DE OCR feature (one-time, admin). |
| Windows OCR, one window | 51–136 ms | |
| RapidOCR (PaddleOCR PP-OCRv4 mobile, ONNX, CPU) | 3.4–5.3 s per dense 1080p screen, 1.6–2.4 s sparse; model load 474 ms | 25–50× slower than Windows OCR for similar text. |
| Windows OCR at half resolution | Lost 18 % of words on a dense screen, all of them on a sparse one | Do not downscale before OCR. |
| OCR words that UIA also has (crisp UI text) | 96 % (T3 Code), 88 % (Explorer), 41 % (code editor) | OCR is accurate on clean UI text. The editor gap is UIA's fault: Monaco exposes only lines near the cursor. |
| Change gate: DXGI desktop duplication | 0.18–0.28 ms per poll, 0.16–0.31 % of one core at 4 polls/s | **Only sees monitors on the adapter it binds to.** The external monitor failed. |
| Change gate: Windows.Graphics.Capture per monitor, ≤1 frame/s, dirty regions on | 0.23–0.31 % of one core per monitor | Works on both monitors. Frames arrive only when something changed. |
| Change gate: brute force (GDI grab + thumbnail diff, all monitors, 1 Hz) | 1.5–2 % of one core | Not needed. |
| Gmail token decode | 10/10 exact on published pairs, 15 µs | [gmail_token.py](gmail_token.py) |
| Event-driven sensor, 25 min of the owner's real use (foreground only) | 20 foreground changes and 8 title changes of the foreground window (out of 1,022 title events system-wide) led to 15 reads. Median read 110 ms (title + URL + Document URL + visible text). **CPU: 3.4 s in 25 min = 0.23 % of one core, 0.02 % of the machine.** | 2 reads hit WhatsApp's top-level COM error and took 3.8 s until the 2 s UIA timeout fired twice; the WebView2 child fallback (added after this run) avoids it. 2 reads needed the lazy-tree retry. [results/sensor_run.json](results/sensor_run.json) |

Side finding: during the run the owner took a WhatsApp call. The call window exposed "End call", "Mute microphone" and the caller name through UIA. That is a clean "in a call" signal for ADR 0018, with no audio access.

## 2. The state of the art (December 2026)

### 2.1 UI Automation, the accessibility tree

- **What it is.** Windows' accessibility API. A client asks a window for its tree: names, roles, values, rectangles, text ranges, "is password", "is offscreen".
- **Chromium.** Native UIA is on by default since Chrome 138 (August 2025). The old MSAA-to-UIA proxy is gone ([Chrome blog](https://developer.chrome.com/blog/windows-uia-support-update)). Brave, Edge, Chrome, Vivaldi and Arc all inherit it.
- **On demand.** Chromium builds the web tree only when an assistive client asks. My first query got the toolbar; the page tree arrived about 150 ms later.
- **Switching off again.** Chromium code has an auto-disable path for when no accessibility API calls arrive while the user types and clicks (30 s and 3 input events in the source; the feature flag is off by default in the snapshots I found). It also drops the tree of a WebContents hidden for about 5 minutes ([source](https://chromium.googlesource.com/chromium/src/+/HEAD/content/browser/accessibility/browser_accessibility_state_impl.cc)). A sensor that reads on each change keeps the tree alive. A retry covers the rest.
- **Electron.** Electron "will automatically enable accessibility features in the presence of assistive technology" ([Electron docs](https://www.electronjs.org/docs/latest/tutorial/accessibility)). My UIA queries were enough: Antigravity went from 14 to 294 nodes.
- **WebView2 apps.** WhatsApp for Windows became a WebView2 wrapper around WhatsApp Web in 2025 ([Windows Latest](https://www.windowslatest.com/2025/07/21/whatsapp-for-windows-11-is-switching-back-to-chromium-web-wrapper-from-uwp-native/), [Neowin](https://www.neowin.net/news/whatsapp-for-windows-is-ditching-uwp-for-a-web-app/)). Its content is reachable only through the child window, not the top-level root (measured).
- **Cost.** 10–100 ms per window, near zero CPU between reads. Text is exact, with Unicode and umlauts intact.
- **Limits.** Canvas apps (games, Figma, Google Docs' canvas renderer without screen-reader mode), images, video, remote desktops and some PDF viewers give little or no text. Code editors expose only part of the file. The browser pays some CPU to keep the tree; I did not measure that.
- **Real-world use.** screenpipe reads the accessibility tree first and uses OCR only when it is empty ([screenpipe docs](https://docs.screenpipe.com/architecture)). Microsoft's UFO² desktop agent uses UIA first and fills gaps with OmniParser ([UFO² paper](https://arxiv.org/abs/2504.14603)).

### 2.2 Windows.Graphics.Capture plus local OCR

- **Capture.** Windows.Graphics.Capture (WGC) captures a window or a monitor through DWM. It gets occluded windows (measured) but not minimized ones. Sessions can report dirty regions and cap the update rate ([GraphicsCaptureSession](https://learn.microsoft.com/en-us/uwp/api/windows.graphics.capture.graphicscapturesession)). DXGI desktop duplication is cheaper but tied to one adapter, which fails on hybrid-GPU laptops with an external screen (measured).
- **Windows.Media.Ocr.** Built in, CPU, 50–150 ms per window here. Good on clean UI text. Needs the language feature installed per language.
- **Windows AI TextRecognizer.** Microsoft says it is faster and more accurate than Windows.Media.Ocr, but it runs "exclusively on devices with a neural processing unit" ([Microsoft Learn](https://learn.microsoft.com/en-us/windows/ai/apis/text-recognition)). This laptop has no NPU, so it is not an option.
- **PaddleOCR (PP-OCRv5/v4).** Strong accuracy, many languages. On CPU, PaddleOCR's own table gives 1.3–1.75 s per image for the mobile model ([PaddleOCR docs](https://www.paddleocr.ai/latest/version3.x/algorithm/PP-OCRv5/PP-OCRv5.html)). I measured 1.6–5.3 s per screen with RapidOCR. Fine as a GPU or batch fallback, too slow for live use on CPU.
- **Florence-2, small VLMs.** Florence-2 (0.23–0.77 B) and Qwen3-VL 2B/4B run on a 6 GB GPU. They take about a second or more per screen and keep the dGPU busy. No published screenshot-OCR latency for consumer GPUs turned up ([Roboflow](https://docs.roboflow.com/models/supported-models/qwen3-vl), [HF OCR blog](https://huggingface.co/blog/ocr-open-models)). They add little over UIA plus Windows OCR for reading text.

### 2.3 Recall and Click to Do

- Recall takes snapshots and indexes them on device; Click to Do acts on what is on screen ([Microsoft support](https://support.microsoft.com/en-us/windows/click-to-do-in-recall-do-more-with-what-s-on-your-screen-967304a8-32d1-4812-a904-fad59b5e6abf)).
- It needs a Copilot+ PC (NPU, 16 GB RAM) ([IT Pro](https://www.itpro.com/technology/artificial-intelligence/microsoft-windows-recall-copilot-pc-rollout)). This laptop has no NPU.
- Snapshots live in a VBS enclave. Other apps cannot read them ([Windows blog](https://blogs.windows.com/windowsexperience/2024/09/27/update-on-recall-security-and-privacy-architecture/)). Developers get only deep links (UserActivity), a DLP provider API and a URI to launch Click to Do ([Recall API](https://learn.microsoft.com/en-ca/windows/ai/apis/recall)).
- **Verdict:** not usable as a source. Useful as a design reference for filters and retention (ux §10 already cites it).

### 2.4 Copilot Vision

- An opt-in, session-based screen share with Copilot. The owner picks a window or the desktop; it can't act on the screen ([Windows Insider blog](https://blogs.windows.com/windows-insider/2025/07/15/copilot-on-windows-vision-desktop-share-begins-rolling-out-to-windows-insiders/), [Microsoft support](https://support.microsoft.com/en-us/Microsoft-Copilot/using-copilot-vision-with-microsoft-copilot)).
- Processing appears to be in the cloud. There is no API for other apps.
- **Verdict:** the same pattern as alongra's hotkey image ("look at this with me"), not a component.

### 2.5 Screen-understanding models

| Model | What it does | Size and speed | Accuracy | Fit for alongra |
|---|---|---|---|---|
| OmniParser V2 (Microsoft) | Detects UI elements and captions icons in a screenshot | ~0.6 s/frame on A100, ~0.8 s on RTX 4090 ([model card](https://huggingface.co/microsoft/omniparser-v2.0)) | With GPT-4o: 39.6 on ScreenSpot-Pro ([MSR](https://www.microsoft.com/en-us/research/articles/omniparser-v2-turning-any-llm-into-a-computer-use-agent/)) | For acting in host apps without UIA, not for reading. |
| UI-TARS / UI-TARS-2 (ByteDance) | End-to-end GUI agent from screenshots | 7–72 B | UI-TARS-72B 38.1 on ScreenSpot-Pro; UI-TARS-2 47.5 on OSWorld ([UI-TARS](https://arxiv.org/abs/2501.12326), [UI-TARS-2](https://arxiv.org/abs/2509.02544)) | Too large to run locally all day. |
| Ferret-UI Lite (Apple) | 3 B on-device GUI agent | 3 B | 91.6 ScreenSpot-V2, 53.3 ScreenSpot-Pro ([arXiv](https://arxiv.org/abs/2509.26539)) | Shows small models can ground UI. Not needed for reading text. |
| ScreenAI (Google, 2024) | Screen and infographic understanding | 5 B | Research model | Not available as a product. |
| Qwen3-VL 2B/4B, Florence-2 | General small VLMs, OCR-capable | 0.2–4 B, ~1–4 s per screen on consumer GPUs (estimates) | Good, not tuned for screens | Optional local fallback; not recommended. |

The pattern is clear. Models that see pixels are for **acting** where there is no structure, or for **understanding a picture**. For **reading which item is open**, structure plus ids beats them on cost, speed and exactness.

### 2.6 Open-source screen recorders

- **screenpipe.** Event-driven capture (app switch, focus, click, scroll, typing pause), accessibility tree first, OCR fallback (Windows OCR on Windows), SQLite + JPEGs. Its docs give ~600 MB RAM, 5–10 % CPU and 5–10 GB/month ([screenpipe docs](https://docs.screenpipe.com/architecture)). The spec already lists it as "ideas only" (source-available licence). Its design matches this recommendation; its cost is higher than alongra needs, mainly from storing images.
- **OpenRecall, Windrecorder** and similar tools are OCR-on-interval designs. They cost more CPU and give less exact text.

### 2.7 Rewind / Limitless

- Rewind (macOS) recorded the screen and OCR'd it locally. Limitless was bought by Meta on 2025-12-05, and the Rewind app was shut down ([TechCrunch](https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/), [9to5Mac](https://9to5mac.com/2025/12/05/rewind-limitless-meta-acquisition/)).
- Lesson: "record everything as pixels" was a product, not a moat. The value was search over text, which alongra gets cheaper from structure.

### 2.8 How computer-use agents see the screen

- **Anthropic.** Screenshots as images, plus a zoom action for detail. Current models take images up to 2576 px on the long edge and 4784 visual tokens; an image costs `ceil(w/28) × ceil(h/28)` tokens. Anthropic suggests 1080p screenshots as a good balance, 720p or 1366×768 for lower cost ([computer use docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool)).
- **OpenAI CUA (Operator, now ChatGPT agent).** Screenshots in, mouse and keyboard out, in a remote browser ([OpenAI](https://openai.com/index/computer-using-agent/)).
- **Gemini Computer Use.** Screenshot plus current URL each step ([Google](https://blog.google/technology/google-deepmind/gemini-computer-use-model/)).
- **UI-TARS.** Pure pixels, end to end.
- **UFO² (Microsoft).** UIA first, OmniParser for gaps, merged into one control list ([UFO²](https://arxiv.org/abs/2504.14603)).
- **Lesson.** Agents use pixels because they must act anywhere. Even so, the Windows-native one (UFO²) starts from UIA, and Gemini also sends the URL. alongra only needs to **read**, and it owns the connectors that hold the content. That makes structure plus ids the strongest option.

**What a screenshot costs alongra (Claude, current prices).** 1920×1080 = 2,691 image tokens; 2560×1080 = 3,588. At Opus 5.5 ($4/MTok input) that is $0.011 and $0.014; at Sonnet 5.5 ($2) $0.005 and $0.007; at Haiku 5.5 ($0.10) $0.0003 and $0.0004. The same screen as UIA text is about 400–2,400 tokens and exact. Money is not the reason to prefer text. Exactness, latency and the owner's "nothing streams" rule are.

## 3. Identity: from what is on screen to the exact item

### 3.1 Sources, strongest first

| What is open | Best evidence | How exact |
|---|---|---|
| **Gmail thread** (any browser, desktop PWA) | URL fragment. `#inbox/FMfcg…` is a base64 string written in a 40-letter consonant alphabet; it decodes to `f:<decimal>` (thread) or `msg-f:<decimal>`, whose hex is the API id. I implemented it and it decodes all 10 of [Arsenal Recon's published pairs](https://arsenalrecon.com/insights/digging-deeper-into-gmail-urls-and-introducing-gmail-url-decoder) exactly. The same scheme is used in [Orca #48726](https://github.com/stablyai/orca/pull/48726) and [gogcli #1327](https://github.com/openclaw/gogcli/pull/1327). | Exact. Exception: `thread-a:` tokens (mail the owner sent to itself) carry no API id ([Orca](https://github.com/stablyai/orca/pull/48726)); then use content. List views (`#inbox`) have no item. One open issue claims offline decoding is impossible ([googleworkspace/cli #790](https://github.com/googleworkspace/cli/issues/790)); it skipped the base-40 step, and the test vectors prove it works. It is reverse-engineered, so the resolver must fall back to content if Google changes it. |
| **Google Calendar event** | `/r/eventedit/<eid>` or `?eid=`: base64url of `"<eventId> <calendarId>"` ([community, unofficial](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/53928044/how-do-i-construct-a-link-to-a-google-calendar-event)). The event popup in week view has no id: use title + time. | Exact with eid. Title + time ±1 h is near exact. |
| **Notion page** | 32-hex page id at the end of the URL path (browser). Notion desktop is Electron, so its Document Value should carry the URL too (pattern seen for two other Electron apps; **not tested**, Notion desktop is not installed here). | Exact. |
| **WhatsApp chat** (desktop or web) | No id in the URL (`web.whatsapp.com/`). The open chat's header is a button named `Group info <name>` for groups (pattern found in this machine's tree; the 1:1 label needs a check). The chat list is a DataGrid "Chat list". Visible message bubbles match the connector's stored messages. | Name + content: sure in most cases. Two chats with the same name need content to split them. |
| **Outlook web** | `/id/<ItemId>` in the path. | Exact. |
| **PDF** | URL or file path (Edge/Chrome viewer); window title (Acrobat, other viewers). Match file name + size + hash against attachments the connectors hold. | Exact when it is a known attachment. |
| **Web page** | The URL is the identity. | Exact. |
| **Bank page** | Matched by URL host or title only to **stop**: Never watch. | — |
| **Any other app** | Window title + process, then content. | Varies. |

### 3.2 Content fingerprint and the "sure" rule

The resolver ([identity.py](identity.py)) works in this order:
1. **URL id** → sure (confidence 1.0).
2. **Content.** Visible text becomes word 3-grams. Each is looked up in the connector index; n-grams that occur in more than 20 items are dropped as boilerplate. Two numbers decide: **coverage** (the share of on-screen n-grams the best item explains) and **separation** (how far ahead it is of the runner-up).
3. **Title + time** for calendar events; for other kinds a title alone is never "sure".
4. Content and title agreeing on the same item → sure.

I tested it on a synthetic corpus with traps ([identity_sim.py](identity_sim.py), 5 seeds, [results/](results/)): 400 mail threads with repeated subjects and 20 % quoting another thread in full; 120 chats with repeated first names, half made of short replies like "ok", "danke"; 200 recurring events; 150 Notion pages; 100 items that are on screen but missing from the index; OCR noise (3 % character errors, lost umlauts, merged words); and connector lag (half the visible text newer than the last sync).

| Case | Sure | Wrong when sure |
|---|---|---|
| Gmail, UIA text, no URL id | 83 % | 0.1 % (max 0.4 %) |
| Gmail, OCR text | 65 % | 0.1 % |
| WhatsApp, UIA text | 73 % | 0 % |
| WhatsApp, OCR text | 40 % | 0 % |
| Calendar, UIA text + time | 88 % | 0 % |
| Notion, UIA text | 100 % | 0 % |
| **Item missing from the index** | **0 % (UIA and OCR)** | — |
| Gmail / WhatsApp, OCR + connector lag | 31 % / 18 % | ≤ 0.8 % |
| Title only (no content) | 0 % by design | — |

A first version without the coverage rule matched 8–29 % of the missing items to the wrong thread. That is the case to fear, and coverage fixes it. The few wrong "sure" answers came from quoted threads; stripping quoted history in the index (PLAN §4 already does this for embeddings) removes them.

**Realistic accuracy on real data** (my estimate, to confirm on replay):
- Gmail: ~95 %+ sure, from the URL token; content for the rest.
- Notion web, Outlook, web pages: ~100 % from the URL.
- Calendar: ~90 % (eid or title + time).
- WhatsApp: 80–95 % sure from header + content. Lower right after a new message arrives, until the connector syncs.
- Wrong "sure": target 0, expect under 0.5 %.

The synthetic corpus is cleaner than real mail (fewer signatures, newsletters and templates), so these are upper bounds for the content path. The URL paths do not depend on it.

### 3.3 Handling "unsure"

- **Sure:** the offer can name the item ("Reply to Lena about the slides?").
- **Likely:** the model gets it as a labelled hint for retrieval ("probably thread X, unconfirmed"). The UI never names it.
- **Unsure:** the offer stays general ("Want help with this chat?"), or nothing is offered.
- **Unsure in a known app** (Gmail, WhatsApp) triggers one quick connector sync (Gmail `history.list`, the newest WhatsApp messages), then one retry. This fixes connector lag, the main cause of "unsure" in the test.
- Every decision is logged with its `how` ("view token decoded", "content 41/52 shingles, runner-up 3"), so replay can tune thresholds on the owner's real data.

## 4. Recommended architecture

### 4.1 What runs when

| Tier | Trigger | Work | Cost |
|---|---|---|---|
| **Always** | WinEvent hooks: foreground, title change, restore/minimize, move/reorder. Idle from `GetLastInputInfo`. Calls, presenting and fullscreen from `SHQueryUserNotificationState`, mic in use, and call windows seen through UIA. | Keep the window list (z-order, monitor, cloaked, minimized). No polling. | ~0 CPU |
| **On change** (debounced 300 ms) | Foreground or title change; a window restored or moved; the change gate fires | Never-watch check on process, title and URL **before** any text is read. Then title + address bar + Document URL → URL ids → resolver. | 20–60 ms per window |
| **On settle** (1.5 s with no new event, or scroll stopped) | Same, plus the change gate when the user scrolls or a message arrives without a title change | Visible-text snapshot of every visible, uncloaked window on every monitor (one cached UIA call each). Keep only elements on screen and not covered. WebView2 child fallback. Retry once after 1.5 s if the tree is thin (lazy accessibility). If still thin for a window that clearly shows content: WGC capture of that window + Windows OCR. Hash, dedupe, store in the 14-day ring. | 10–100 ms per window; OCR 50–150 ms only where needed |
| **On trigger** (owner's hotkey or ask, a Crew job, a local check that spots a clear offer) | — | Build the slice: resolved ref + level + `how`, the redacted visible text, linked loops. An image only on the hotkey or when a task needs it, at 1080p or as a zoomed crop. | Model call |
| **Never** | — | Continuous local VLM, continuous cloud, timed screenshots. | — |

### 4.2 Change detection that keeps CPU low

- **Events first.** Most changes that matter (new window, new tab, new thread, new chat) change the foreground or the title, and a WinEvent costs nothing. Gmail puts the subject in the title; WhatsApp puts the unread count in it.
- **A pixel gate for the rest.** One WGC session per monitor, at most 1 frame per second, dirty regions on: 0.23–0.31 % of one core per monitor here. It works on both GPUs; DXGI did not. A dirty region inside the window's video element (a YouTube player, a call) is ignored.
- **The gate only says "look again".** It never triggers OCR by itself. A change leads to a cheap UIA re-read; the stored text is written only if its hash changed.
- **No UIA event subscriptions on Chromium.** StructureChanged and TextChanged fire in storms on busy pages. The settle re-read is cheaper and simpler.

### 4.3 Multiple monitors, occlusion, minimized windows, virtual desktops

- **All monitors, all visible windows.** UIA works per window, so the second monitor costs the same as the first. The owner allowed the whole screen, and the source is often on the other monitor.
- **Occlusion.** Each window's visible region is its rectangle minus the windows above it (EnumWindows z-order). Elements outside the visible region are stored as "in window, not visible". Offers use only visible text.
- **WGC sees through occlusion,** so OCR output is clipped to the visible region the same way.
- **Minimized windows are not on screen.** They are listed but not read. (WhatsApp's WebView2 child is readable even when minimized; alongra should not, because the owner can't see it.)
- **Cloaked windows** (other virtual desktops, including alongra's own agent desktops from ADR 0021) are excluded. This keeps alongra from reading its own box-browser as the owner's screen.
- **DPI.** The sensor runs per-monitor DPI aware, so UIA rectangles and capture pixels share one coordinate space (the laptop panel is at 125 %).

### 4.4 Redaction

In this order, all in code, before storage:
1. **Never watch, before reading.** Process names (password managers), URL hosts (banks; the list ships with defaults and grows from the owner's words), private windows (Edge's "InPrivate" title; Chrome/Brave incognito or private detected from the toolbar's profile button name through UIA, **to verify**), and windows that exclude themselves from capture (a black WGC frame). Nothing is read, stored or sent. "Never watch" also wipes the 14-day ring for that app or site (ux §10).
2. **Structure.** UIA marks password fields (`IsPassword`); their values are never read. For OCR, those rectangles are blanked in the image before OCR runs.
3. **Patterns.** Secrets regexes (API keys, tokens, JWTs, one-time codes, card numbers with a Luhn check) on stored text.
4. **Before the cloud.** The same filters again, plus "Don't send" apps. Receipts show the exact text sent (ux §10).

### 4.5 How it feeds memory

The sensor writes **evidence**, by code (guarantee 2). Models write only observations that cite it.

```
screen_evidence (14-day text; metadata as the owner decides, see §6)
  id, ts_start, ts_end, monitor, hwnd, process, window_title_hash
  url, doc_url                         -- as read from UIA
  ref, level, how                      -- from the resolver: "gmail:thread:16426a…", sure, "view token decoded"
  source: uia | ocr                    -- and ocr_engine, language
  visible: bool                        -- clipped by occlusion
  text, text_hash                      -- redacted; deleted after 14 days
  spans[]                              -- element rectangles, for citation by quote + hash
```

- **Segments, not frames.** One record per (window, resolved item) while it stays open; the text is updated only when its hash changes.
- **Content that connectors already hold** (mail, chats, Notion) is stored as a link: the screen record holds the ref and the visible span ids, not a second copy. Screen text is the primary evidence only where no connector exists (web pages, PDFs, other apps).
- **"At the source" offers** (ADR 0018) fire when a resolved ref with level *sure* links to an open loop.
- **Position.** The rectangles of the visible message elements can say which message in a thread the owner is reading, so an offer can point at it (not tested yet).

## 5. Options

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **A. Structure first:** UIA + URL ids + content fingerprint, OCR fallback, images on trigger | Exact text and ids; 10–100 ms; near-zero idle CPU; identical in every Chromium browser, Electron and WebView2 app; umlauts intact | Needs per-app knowledge (WebView2 child, lazy trees); canvas apps need OCR; browser pays some accessibility CPU (unmeasured) | **Recommended** |
| B. Pixels first: continuous capture + local OCR (Recall, screenpipe, Rewind style) | One path for every app; works on canvas | No ids; OCR loses words and umlauts (German pack missing here); more CPU and storage; 3 % character errors cut "sure" on mail from 83 % to 65 % (§3.2) | Fallback only |
| C. Pixels + local VLM (OmniParser, Florence-2, Qwen3-VL) | Understands layout and icons | Seconds per frame, dGPU busy and hot on a laptop; still no ids | No. Revisit for acting in host apps without UIA. |
| D. Cloud vision on trigger (computer-use style) | Most capable understanding; cheap per call ($0.0003–0.014) | 2–10 s; needs a trigger by the fixed decisions | Yes, as the top tier on the hotkey or when a task needs it |
| E. Run screenpipe as the sensor | Already does A-style capture | ~600 MB RAM, 5–10 % CPU, stores JPEGs; source-available licence; we would still build ids, resolver, redaction and evidence | Ideas only (as the spec says) |
| F. Recall / Click to Do | Built into Windows | Needs an NPU (not on this laptop); data sealed in a VBS enclave | Not possible |

## 6. Where the ADRs and the plan should change

1. **ADR 0008 reads "focused/visible text" of the foreground.** Read every visible window on every monitor. The owner allowed the whole screen, and the source is often on the second monitor.
2. **ADR 0008 has no identity layer.** Add: URL ids establish identity; a content fingerprint with the coverage rule establishes identity; a title alone never does (PLAN §7 already says so). Identity is decided by code. The Now-card model gets the resolved ref and level; it never guesses identity.
3. **ADR 0008 "OCR when UIA has no text" is right, but incomplete.** Add the WebView2 child fallback, the lazy-tree retry, the minimized and cloaked rules, and WGC (not DXGI) for capture on hybrid-GPU laptops.
4. **Spec §5.1 samples UIA on focus change and debounce.** Add the settle re-read and the WGC dirty-region gate; no Chromium UIA event subscriptions.
5. **PLAN §4 says the mirror keeps 90 days of screen text.** The owner decided 14 days. Fix it.
6. **PLAN §7 "At the source" pushes "the exact item from the browser extension or UI Automation".** Remove the extension. The source is "UIA + URL ids + content fingerprint".
7. **PLAN §13 step 3 is "Browser extension + at-the-source offers + Notion + university mail".** Bold change: move the screen sensor and the Gmail resolver into **slice 1**. Gmail is in slice 1, its resolver is a 15 µs URL decode, and "at the source" is the moment that makes alongra feel like a co-worker (ADR 0018). WhatsApp's header + content resolver goes with slice 4.
8. **Windows OCR has only English installed here.** Install the de-DE OCR feature during setup (one admin step), or OCR will mangle German text. Setup can do this in the background, like WSL (ADR 0021).
9. **Measure the browser's cost of keeping its accessibility tree** on heavy pages (Gmail, WhatsApp Web, Notion) in M1. If it is noticeable, read only the foreground window on each monitor and the rest on settle.
10. **New decision for the owner:** after 14 days the text goes. Should the metadata stay ("looked at Gmail thread X for 3 minutes on 7 Dec", no text)? It is useful for "what was I doing on…" and for learning offer timing. I lean yes, under History (kept forever), but it is the owner's call.

## 7. Still to test

- Notion desktop: does its Document Value carry the page URL? (Not installed here.)
- WhatsApp 1:1 chat header label (only a group was open), and the Chrome/Brave private-window detection through UIA.
- Gmail live: a real `#inbox/FMfcg…` URL from the omnibox, end to end (no Gmail tab was open during the runs).
- The browser-side CPU of a kept-alive accessibility tree.
- Windows OCR quality on German text after the de-DE pack is installed.
- The resolver on the owner's real data (replay), to set the coverage and separation thresholds.

## Sources

- Chrome native UIA, Chrome 138, Aug 2025: https://developer.chrome.com/blog/windows-uia-support-update
- Chromium accessibility state (auto-disable, hidden WebContents): https://chromium.googlesource.com/chromium/src/+/HEAD/content/browser/accessibility/browser_accessibility_state_impl.cc
- Electron accessibility: https://www.electronjs.org/docs/latest/tutorial/accessibility
- WhatsApp for Windows moves to WebView2: https://www.windowslatest.com/2025/07/21/whatsapp-for-windows-11-is-switching-back-to-chromium-web-wrapper-from-uwp-native/ , https://www.neowin.net/news/whatsapp-for-windows-is-ditching-uwp-for-a-web-app/
- GraphicsCaptureSession (dirty regions, update interval): https://learn.microsoft.com/en-us/uwp/api/windows.graphics.capture.graphicscapturesession
- Windows AI text recognition (NPU only): https://learn.microsoft.com/en-us/windows/ai/apis/text-recognition
- PP-OCRv5 speed tables: https://www.paddleocr.ai/latest/version3.x/algorithm/PP-OCRv5/PP-OCRv5.html
- Recall and Click to Do: https://support.microsoft.com/en-us/windows/click-to-do-in-recall-do-more-with-what-s-on-your-screen-967304a8-32d1-4812-a904-fad59b5e6abf , https://learn.microsoft.com/en-ca/windows/ai/apis/recall , https://blogs.windows.com/windowsexperience/2024/09/27/update-on-recall-security-and-privacy-architecture/ , https://www.itpro.com/technology/artificial-intelligence/microsoft-windows-recall-copilot-pc-rollout
- Copilot Vision: https://blogs.windows.com/windows-insider/2025/07/15/copilot-on-windows-vision-desktop-share-begins-rolling-out-to-windows-insiders/ , https://support.microsoft.com/en-us/Microsoft-Copilot/using-copilot-vision-with-microsoft-copilot
- OmniParser V2: https://huggingface.co/microsoft/omniparser-v2.0 , https://www.microsoft.com/en-us/research/articles/omniparser-v2-turning-any-llm-into-a-computer-use-agent/
- UI-TARS, UI-TARS-2: https://arxiv.org/abs/2501.12326 , https://arxiv.org/abs/2509.02544
- Ferret-UI Lite: https://arxiv.org/abs/2509.26539
- UFO²: https://arxiv.org/abs/2504.14603
- Qwen3-VL and open OCR models: https://docs.roboflow.com/models/supported-models/qwen3-vl , https://huggingface.co/blog/ocr-open-models
- screenpipe architecture: https://docs.screenpipe.com/architecture
- Limitless / Rewind: https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/ , https://9to5mac.com/2025/12/05/rewind-limitless-meta-acquisition/
- OpenAI CUA: https://openai.com/index/computer-using-agent/
- Gemini Computer Use: https://blog.google/technology/google-deepmind/gemini-computer-use-model/
- Anthropic computer use and image sizing: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
- Gmail view tokens: https://arsenalrecon.com/insights/digging-deeper-into-gmail-urls-and-introducing-gmail-url-decoder , https://github.com/stablyai/orca/pull/48726 , https://github.com/openclaw/gogcli/pull/1327 , https://github.com/googleworkspace/cli/issues/790
- Google Calendar eid (community): https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/53928044/how-do-i-construct-a-link-to-a-google-calendar-event

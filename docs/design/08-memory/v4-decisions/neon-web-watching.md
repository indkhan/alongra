# D4 · Recurring web watches: Neon's design brief (2026-12-07)

Design advice on **Option B** for recurring watches in alongra. Assumes all fixed choices in [PLAN.md](../PLAN.md) (§2, §6, §7, §8) and [ANSWERS.md](ANSWERS.md): laptop on 24/7, no spend cap, no browser extension, laptop-only delivery for now, saved site logins in Windows Credential Manager via `login(site)`, and code keeping the four guarantees.

**Short verdict:** Option B is the right backbone. As written, though, it has one security hole (tainted links inside loop watches), mixes inbox syncs with watches, misses three high-value watch kinds, and underestimates SPA noise and German portal friction. Keep B, tighten its rules, add safe parts of C, and drop naive browser polling wherever a feed, API, or email alert already exists.

---

## 1. Pushback on Option B's framing

1. **B(1) has a taint hole.**
   "The model creates loop watches freely" breaks down when a stranger's email spawns the loop. That email can hold an unsubscribe GET link, a single-use sign-in link, a tracking beacon that proves when the laptop is awake, or a page whose text changes every week to inject new prompts. A recurring watch is a persistent outbound request (Guarantee 3). Tainted links cannot become free recurring watches without a strict URL safety gate and a cookie-free fetcher.

2. **Source syncs are not watches.**
   [ANSWERS.md](ANSWERS.md) puts uni mail, Moodle/ILIAS, and online banking into `box-browser`. Those are **inbox substitutes**, not topic watches. They feed raw evidence into the mirror so alongra can prove coverage ([PLAN.md](../PLAN.md) §8: silence counts only with proven coverage). Keep source syncs separate from watches so pausing a watch never silently breaks coverage.

3. **Not every watch is a webpage.**
   Treating every check as "open Chrome and diff text" wastes CPU, hits captchas, and breaks on SPAs. Half of a German student's targets are feeds (`.ics`, RSS/Atom), APIs (arXiv, OpenAlex, transit), PDFs (*Prüfungsordnung*, timetables), tables (grades, jobs), or open-web searches with no fixed URL.

4. **"Free because code diffs first" fails without cleanup.**
   An HTTP `304 Not Modified` costs almost nothing. Spinning up Chrome, running Shibboleth SSO, waiting for JS, and taking a screenshot costs seconds of CPU, RAM, and IP reputation even when the model stays asleep. Worse, raw page bytes change on almost every load (ads, CSRF tokens, live clocks, "vor 3 Min."). Without code-level stripping first, the model fires on every poll.

5. **A URL without a question is noise.**
   Visualping learned this early. A watch must store *what change matters* (`alert_when`) and *when to stop* (`close_rule`), not just a URL and a timer.

6. **The best scraper is often the site's own email.**
   Portals with harsh 2FA or anti-bot walls (BundID, ELSTER, TK, DKB, ImmoScout24, LinkedIn, StepStone, DHL) already email `"Sie haben eine neue Nachricht"` or saved-search alerts. Reading those in Gmail is free, silent, and unblocked. Use the email as the trigger; open the portal only when the email says something arrived.

---

## 2. Improved Option B: six watch kinds

Original B has three kinds (loop watches, standing watches, goal scouts). Split it into **six**.

| Kind | Owned by | Examples | Needs owner OK? | Ends when |
|---|---|---|---|---|
| **1. Source sync** | Owner | Uni webmail, Moodle/ILIAS, HISinOne/QIS, online banking | Yes, once (with credential grant) | Owner removes it |
| **2. Loop watch** | Open loop | Hackathon page for open travel question, parcel link, grant status, refund check | **No** for owner-acted public links; gated for tainted links; **Yes** for new logged-in origins | Linked loop closes |
| **3. Windowed watch** *(new)* | Calendar event, trip, or drop window | DB train status 48 h before departure; course registration window; Bürgeramt slot sprint | No for public trip APIs; **Yes** for ToS-grey slot portals | Window closes (e.g. arrival + 2 h) |
| **4. Standing watch** | Owner rule | Prüfungsamt board, faculty news, regular commute disruptions, key tool changelogs | Yes, once (rare proposal or owner command) | Owner stops it (with staleness review) |
| **5. Goal scout** | Stated goal | HiWi/Werkstudent jobs, arXiv/OpenAlex thesis papers, DAAD grants, flat hunt | Propose 1 starter bundle (pick D4b) | Goal closes or owner pauses it |
| **6. Entity & PDF watch** *(new)* | Dated claim / contract | *Prüfungsordnung* PDF, semester fee page, visa rules checklist, Deutschlandticket price, prof's *Lehrstuhl* page | No if public & slow (monthly) on an existing rule/claim; otherwise propose | Claim expires or superseded |

Two cross-cutting capabilities B missed:
- **Absence watches:** trigger when an expected update does *not* appear by a date (e.g. exam grades still missing past promised date, Moodle sheet absent 24 h before tutorial).
- **Proof-of-trying snapshots:** when checking scarce German appointment portals, keep dated screenshots of *"no slot available"* as code-written evidence (Guarantee 2). Under Germany's 14-day *Anmeldung* rule (§ 17 BMG), dated proof of trying protects the owner if no slot exists for weeks.

---

## 3. Concrete rules for the watch engine

### 3.1 Watch record (one SQLite table)

Every watch lives in the canonical database with:
- `id`, `kind`, `state` (`proposed | active | paused | degraded | needs_human | snoozed | closed`)
- `origin` (`owner_explicit | owner_accepted | model_owner_link | model_tainted_link`) and `taint` (`clean | derived_from_untrusted`)
- `lineage` (evidence ref, loop ID, goal ID, or chat turn that created it — Guarantee 1)
- `canonical_key` (normalized URL or query hash, for merging)
- `fetch_tier` (`api_feed | http_static | http_pdf | browser_public | browser_auth | browser_steps | web_search`)
- `auth_grant_id` (nullable; mandatory for any cookie or `login(site)` use)
- `selector`, `ignore_rules`, `browser_steps` (deterministic replay recipe, no model required per poll)
- `diff_mode` (`hash_text | structured_rows | pdf_text | json_fields | visual_region | search_set | absence_check`)
- `question` (plain-English `alert_when` condition)
- `tag` (`standard | insurance | discovery`) — protects rare-hit critical watches from pruning
- `urgency_lane` (`digest | fast_path | emergency`)
- `schedule_policy` (base/min/max interval, active hours, deadline ramp, jitter)
- `close_rule` (`on_loop_close | at_timestamp | max_checks | on_first_hit | until_owner_stops | review_after_days`)
- `stats` (`checks`, `raw_diffs`, `noise_diffs`, `material_diffs`, `used`, `dismissed`, `ignored_present`, `consecutive_errors`)

### 3.2 URL safety gate (Guarantee 3 — enforced in code before *every* fetch)

Reject or refuse auto-creation if a URL:
1. Uses a non-`http(s)` scheme, non-`GET` method, or resolves to loopback/private LAN IPs (SSRF block).
2. Contains state-changing or auth paths/params: `unsubscribe`, `optout`, `confirm`, `verify`, `activate`, `approve`, `decline`, `accept`, `rsvp`, `cancel`, `delete`, `reset`, `magic`, `signin`, `oauth`, `sso`, `token=`, `code=`, `sig=`, `auth=`.
3. Comes from a bulk/list/promo header (`List-Unsubscribe`, marketing redirectors) or holds a long high-entropy single-use token (> 24 chars) when tainted.
4. Was synthesized by the model in a tainted run. In tainted runs, every URL must appear verbatim in evidence, owner words, or search results (with tracking params `utm_*`, `fbclid`, `gclid`, `mc_eid`, `ref` stripped).
5. Uses cookies when unauthenticated. **Two browser contexts are mandatory:**
   - `public-fetch`: zero cookies, zero credentials, stripped `Referer`. Used for all public watches.
   - `box-browser`: saved profile + credentials. Used **only** when `auth_grant_id` matches the target origin.

**No self-replicating crawlers.** A changed watch page cannot auto-spawn watches on third-party domains. It may do one-hop same-origin attachment (e.g. a newly posted exam PDF on `uni-*.de` linked from the watched Prüfungsamt page) or a single read-only investigation fetch.

### 3.3 Birth, priority, schedule, merge, pause, end

**Born:**
- Owner instruction → active at once, `"Saved · Undo"`.
- Successful one-shot check → owner can promote it with one phrase (*"keep checking this every Tuesday"*), saving the exact navigation recipe (inspired by Claude Cowork's `/schedule`).
- Loop watch on an **owner link** (sent email, accepted invite, owner's Notion note, URL read on screen) → model creates freely if it passes the safety gate.
- Loop watch on a **tainted link** → auto-created only if public, cookie-free, passes the safety gate, domain matches the loop entity, and TTL ≤ 14 days (or deadline + 2 days). Otherwise stays `proposed`. (See D4a.)
- Source syncs, standing watches, and any watch needing login on a new origin → `proposed` until the owner accepts once.

**Priority queue** (no arbitrary cap on total watches; cap **live Chrome check tabs at 1–2** so the laptop stays quiet):
- `P0` Live travel (< 3 h), active scarce-slot drop window, deadline < 24 h.
- `P1` Open loop within 7 days of point of no return; owner-marked urgent watches.
- `P2` Overdue source syncs (uni mail, Moodle/ILIAS, bank).
- `P3` Distant loops, standing watches, entity/PDF checks.
- `P4` Goal scouts (papers, jobs, grants) — prefer idle + AC power.

After sleep or reboot, drain overdue checks from `P0` down to `P4`.

**Schedule (four forces, not fixed cron):**
1. **Deadline ramp:** `> 30 d` → weekly · `8–30 d` → every 2–3 d · `2–7 d` → daily · `< 48 h` → every 4–6 h · active trip `< 3 h` → every 10–15 min (via API first).
2. **Volatility:**
   - Five unchanged checks with no near deadline → double interval up to `max_interval`.
   - One meaningful change → halve interval for 24–48 h (*aftershock window*; updates cluster).
   - Three byte-changes in a row with zero meaningful diffs → throttle back and tighten selector.
3. **Domain active windows (Germany):**
   - Uni offices & Prüfungsamt: Mon–Fri 07:30–18:00 CET/CEST.
   - Bürgeramt slot sprints: Mon–Fri 07:30–11:30 primary window, gentle afternoon checks.
   - arXiv: once daily at ~06:00 CET (after US-Eastern batch release).
   - Commute DB routes: 90 min before usual or calendar departures.
4. **Jitter and politeness:** add ±20 % random jitter to every interval. Enforce one shared token bucket per host across all watches so five watches on the same uni server never burst together.

**Merge (one fetch, many questions):**
- Store **targets** separately from **subscriptions**.
- If three loops cite the same hackathon FAQ or Moodle course, fetch it **once** at `min(interval)`, save **one** evidence snapshot, and check all three `question`s against the single diff.
- During night consolidation ([PLAN.md](../PLAN.md) §10), merge overlapping arXiv/job queries into one query with multiple filters.

**Pause:**
- Modes apply automatically: `vacation` pauses uni/commute watches (keeps active trips & emergencies); `exam` pauses `P4` job/paper scouts.
- On battery < 20 % or metered hotspot: hold `P3`/`P4` browser watches; keep tiny `P0` API checks.
- Owner snooze supports auto-resume: *"pause job scouts until March 1"*.

**End (bias toward stopping):**
- Loop watch → closes automatically when its last linked loop closes.
- Windowed watch → closes at `window_end`. (Special case: a DB trip delayed ≥ 60 min auto-creates a *Fahrgastrechte* refund loop before closing.)
- `on_first_hit` watch (parcel delivered, grade posted) → closes on verified hit.
- Zombie review → after 60–90 days of zero useful hits on a non-`insurance` watch, ask once in the day-start line: *"Watched X for 60 days, 0 hits · Stop · Keep weekly"*. `insurance` watches get a quiet check every 6 months instead.
- Orphan GC runs nightly: every non-standing watch must link to a live loop, stated goal, dated claim, or owner rule.

### 3.4 Transport ladder & 5-stage diff funnel

Always pick the **cheapest stable transport** on first setup:
1. **Native API / feed / iCal** (arXiv Atom, OpenAlex JSON, `.ics`, `db-vendo-client`, GTFS-RT, OpenMensa).
2. **Auto-discovered feed** — on first visit, code checks `<link rel="alternate">` (RSS/Atom/JSON Feed), `.ics` links, `sitemap.xml`, or an RSS-Bridge/RSSHub pattern.
3. **Conditional HTTP (`ETag` / `If-Modified-Since`)** — returns `304 Not Modified` in ~0.5 KB. Also handles direct PDFs.
4. **Public `box-browser`** (cookie-free) — only for JS-rendered SPAs.
5. **Authenticated `box-browser`** (`login(site)` + deterministic `browser_steps` recipe learned once by the model, then replayed in code).

Every fetch passes through five stages:

```
Fetch ─► [0] 304 / raw hash match? ─► stop (record checked_at)
      ─► [1] Strip noise + apply selector / row-set / PDF-to-text (code, free)
      ─► [2] Diff + health guard (login wall? captcha? 503? >80% drop?) (code, free)
      ─► [3] Cheap model gate: diff hunks + question + last 3 alerts ─► material? (true/false)
      ─► [4] Change Engine: digest sweep (2–4 h) or fast path ─► strong model Consider run
```

Key code details:
- **Stage 1 strips:** `<script>`, `<style>`, ads, cookie banners, CSRF nonces, relative timestamps (`"vor 5 Min."`), live view counters, and session query params. HTML converts to clean Markdown (Firecrawl style) or scoped CSS/XPath slice.
- **List/table mode:** hash each row by `(title + link + date)`. Reordering or pagination emits zero diff. Only added, removed, or edited rows fire (Browse AI style).
- **PDF mode:** hash raw bytes first; only parse changed PDFs with `MarkItDown` / `Docling` ([PLAN.md](../PLAN.md) §4).
- **Visual fallback:** cropped perceptual image diff (`pHash` / pixel delta) *only* for non-text status widgets like color-coded appointment calendars (Visualping style).
- **Stage 2 error guard:** never treat a login redirect, Cloudflare challenge, `"Wartungsarbeiten"`, or sudden 80 % text drop as a content change. Route those to the health handler and keep the last good snapshot intact.
- **Stage 3 flip-flop memory:** pass the last 3 alert summaries for that watch so `A → B → A` glitches or recycled news items never re-alert (Yutori Scouts style).
- **Auto-tightening noisy selectors:** if Stage 3 rejects 3 diffs in a row from the same DOM block, propose an `ignore_rule` or tighter selector and back-test it on the last 3 snapshots. Run a weekly full-page canary diff so an over-tight selector cannot silently blind a watch.
- **Taint at Stage 4:** all changed text enters the Consider run marked *untrusted*. Raw snapshots are saved by code *before* any model runs (Guarantee 2). Every tap claim cites an opened diff span and passes entailment.

### 3.5 Logins, captchas, rate limits, and broken sites

- **Login reuse first:** check a logged-in sentinel selector before calling `login(site)`. The model never sees passwords (typed by code from Windows Credential Manager).
- **Bank / SSO lockout guard (hard rule):** max **1 auto-retry** per check, max **2 consecutive failed logins** per origin. On failure #2, freeze the watch as `needs_human` (*"Uni login failed twice — password changed? · Hand me the wheel"*). Never hit a German bank's 3-strike PIN lock.
- **2FA:** TOTP runs automatically if the owner supplied the seed. PushTAN, SMS, photoTAN, and German **eID (`AusweisApp` / BundID)** use **hand me the wheel** ([ux.md](../../../ux.md) §5): bring the real `box-browser` window forward when the owner clicks the pill, let them finish, and hand it back. Do not auto-poll portals whose eID sessions die in 15–30 min.
- **Captchas & anti-bot gates:** **never solve, spoof, or bypass them.** No solver APIs, no stealth hacks. On challenge detection, stop immediately, back off (`1 h → 6 h → 24 h`), and mark `needs_human`. Offer **hand me the wheel** once if high-value, or switch to an official email/feed/115 channel. After 3 blocks in a week, propose turning the watch into a quiet manual-open nudge.
- **Rate limits:** honor `429` and `Retry-After` strictly. On German municipal portals (where ~1 h IP blocks are common), force a minimum 60-minute cooldown after any `429`/block and double the watch's base interval.
- **Transient 5xx / maintenance:** backoff (`15 m → 1 h → 4 h`). Never overwrite the last good snapshot. Surface `"offline · last checked 6 h ago"` only once stale past `2× interval` (or earlier for `P0`).
- **Selector drift (`200 OK`, empty match):** do not alert `"page blank!"`. Run one model repair pass over the new DOM + screenshot to update `selector` or `browser_steps`, log a receipt (`repaired_auto`), and fall back to full cleaned-page diff or `needs_human` if unsure.
- **Redirects:** follow permanent `301`/`308` automatically **only on the same origin**. Cross-origin redirects pause the watch and drop credentials (blocks expired-domain hijacks).
- **404 / 410:** wait 3 consecutive failures. Run one same-site search (catches semester URL flips like `/ws25/` → `/ss26/`). Propose repointing if found; otherwise close or ask.

---

## 4. UX: invisible until useful, zero dashboards

No watch panel, no separate inbox, no alert badge, no notification centre toasts ([ux.md](../../../ux.md) §6, §9; [ADR 0018](../../../adr/0018-offer-timing-coworker.md)).

- **Unchanged checks:** completely invisible. Never say `"checked, nothing new"`.
- **Auto-created loop watches:** silent at birth. Visible when inspecting the loop, searching, or on the first hit.
- **Explicit owner commands:** one chip from the pill: `"Checking uni mail every 2 days · Undo"`.
- **Material changes reuse existing delivery lanes:**
  1. **At the source** *(default)* — screen reading sees the linked thread, calendar event, project note, or 1:1 chat ([ANSWERS.md](ANSWERS.md) D5). Pill unfolds one line: `"Mistral FAQ updated: no travel grants · Draft reply · Stop"`.
  2. **Day-start line** *(sourceless watches: scouts, faculty boards, stale-watch check-ins)* — 0–3 morning lines at first unlock; hidden when empty.
  3. **Confident tap** *(uses 3/day budget)* — high-certainty action now (exam grade posted, matching HiWi deadline tomorrow). One line, ~12 s, pauses on hover, never steals focus.
  4. **Emergency lane** *(breaks Windows quiet)* — live train cancellation/delay, scarce appointment slot open, tonight's hard cut-off.
- **Every watch moment carries inline fixes:** `Open diff` (highlighted before/after + screenshot) · `Less often` · `Stop watching` · `Noise` (teaches ignore rule + updates payoff stats).
- **Inspecting watches via Alt+Space or the Board search bar:**
  - Owner types `"what are you watching?"` (expands from the pill via Alt+Space; `"Show all"` opens the Board).
  - Compact grouped lines: **Name** · **Why** (linked loop / owner rule / goal) · **State** (`checked 2 h ago`, `needs login`, `paused`) · **One verb** (`Check now · Pause · Stop · Diff`).
  - Also answers: `"why are you watching X?"`, `"any broken watches?"`, `"stop watching X"`, `"export Bürgeramt proof"`.
- **Broken/expired watches:** `P3`/`P4` wait for the day-start line or next visit to a linked place. Never interrupt focus to say a paper scout returned 503.

---

## 5. Standing-watch proposals: rare and good

- **Hard cap:** max **1 proposal per week**, **0** in focus/exam/vacation modes, max **2** open proposals total.
- **Must meet a strong signal first:**
  1. **3× repeat rule:** screen reading sees the owner open the same URL ≥ 3 times on separate days in 14 days.
  2. **Repeat ask / miss:** owner asked `"did X update?"` twice, or logged `"you should have told me"`.
  3. **Multi-loop anchor:** 2+ loops depended on the same site or transit route.
  4. **Stated milestone/goal:** owner mentions job hunting, moving, or starting a thesis → **one** compact starter bundle (2–3 checkable rows), not three separate interruptions.
- **Never propose from screen reading of banks** (honors `"Never watch: banks"` in [ANSWERS.md](ANSWERS.md) D1).
- **Pre-flight rehearsal** ([ADR 0019](../../../adr/0019-crew-model.md)): for public URLs, run one safe check *before* proposing. Confirm no captcha blocks it and detect any hidden RSS/iCal feed.
- **Card shape (shown at the source on visit #3, never cold mid-work):**
  - What + transport (`"TU Prüfungsamt news · RSS feed found"`)
  - Lineage (`"You opened this 4 times in 10 days"`)
  - Cadence + surface (`"Weekdays 09:00 · day-start line"`)
  - Filter (`"Only exam dates & regulation changes"`)
  - Buttons: `Watch · Edit · Not now · Never this site`
- **Decline cooldown:** `Not now` (or ignored twice at source) → **90-day cooldown**. `Never this site` → permanent domain exclusion.

---

## 6. Learning which watches pay off

Track two separate ratios per watch (most tools mix them up):
1. **Fetch cleanliness** = `1 − (noise_diffs / raw_diffs)`. Low score means *bad selector*, not a bad topic → tighten CSS selector, add `ignore_text`, or switch to RSS/row-diff.
2. **Owner payoff** = `used / (used + dismissed + ignored_present)`. Respect **seen ≠ ignored** ([ADR 0006](../../../adr/0006-pill-and-handoff.md)): count ignored only when the owner was present.

Rules:
- **Protect `insurance` watches.** Strikes, visa rules, exam boards, and fee notices *should* stay quiet for months. Never auto-prune them for zero hits; judge them on false alarms only.
- **Prune `discovery` watches.** Goal scouts with repeated unused hits get tightened or proposed for pause.
- **Fast feedback:** 2 `Noise` clicks in a row → append those examples to the watch's Stage 3 gate prompt, slow cadence one step, and drop surface from `tap` to `day-start` / `at-source`.
- **Miss loop:** `"you should have told me"` logs the cause (`no_watch | too_slow | selector_missed | gate_dropped | delivered_too_late`), checks whether a saved snapshot already held the change, and saves a replay test case ([PLAN.md](../PLAN.md) §10, §12).
- **Auto-tune cadence:** estimate average days between material changes per watch. If a faculty page updates once a month, stop polling it every 2 hours outside exam week.

---

## 7. German student source matrix

Nothing below starts silently without an owner link, goal, or one-click OK.

| Source | Best transport (in order) | Auth / anti-bot reality | Watch kind & default posture |
|---|---|---|---|
| **Deutsche Bahn & regional transit** (VBB, MVV, HVV, VRR, etc.) | `db-vendo-client` / `v6.db.transport.rest` (legacy HAFAS replaced), DELFI/Transitous GTFS-RT; fallback `bahn.de` disruptions (`RIS::Disruptions` needs partner key) | Public wrapper; watch rate limits | **Windowed** auto-watch on booked trips (+ auto *Fahrgastrechte* loop at ≥ 60 min delay). **Propose** commute route + GDL/EVG strike watch. |
| **Uni mail** (Roundcube, SOGo, OWA, Horde) | IMAP if simple; else `box-browser` auth | Saved password + optional TOTP; watch 1–5 GB mailbox quota | **Source sync** — propose at onboarding (every 1–2 days, or as owner asks). |
| **Course CMS** (Moodle, ILIAS, Stud.IP, Opal) | Native **iCal (`.ics`)** & **RSS** forum feeds first; else `box-browser` + `browser_steps` | Shibboleth SSO; reuse cookies | **Source sync** — propose at onboarding. Row-diff assignments, new PDFs, *Ausfall*. |
| **Exam / campus portal** (HISinOne, QIS, LSF, CAMPUSonline) | `box-browser` auth + `browser_steps` to *Notenspiegel* & *Rückmeldung* | Shibboleth SSO; lockout guard | **Source sync** — weekly baseline; ramp to 4–6 h in exam registration & grade windows. |
| **Prüfungsamt, faculty & *Lehrstuhl* pages** | RSS auto-discovery → `http_static` (`ETag`) + `http_pdf` (*Prüfungsordnung*, timetables) | Public, low friction | **Propose standing** (`insurance` tag). Semi-annual PDF hash checks. |
| **Studierendenwerk** (Wohnheim, *Semesterbeitrag*, Mensa) | `http_static`; `box-browser` for waitlist re-confirmations (*Interessenbekundung*). OpenMensa API only if asked | Waitlist portals vary; watch Gmail for confirm emails too | **Loop watch** during active housing wait; **Propose** news only if resident/applicant. |
| **BAföG Digital** (`bafoeg-digital.de`) | **Gmail alert first**; public fee/rate page (`http_static`) | Usually **BundID + eID (`AusweisApp`)**; short session | **Manual-nudge / hand me the wheel** while application open. Don't auto-poll eID. |
| **Bürgeramt** (`service.berlin.de`, Terminland, eTermin, Cituro) | Slow `http_static` / `browser_public` (10–15 min + jitter, Mon–Fri 07:30–11:30) | **ToS grey area**; ~1 h IP blocks on fast polling. Suggest **115** hotline after 5 d | **Windowed opt-in** only during open *Anmeldung*/ID loop. Save dated no-slot proof. Never auto-book. (See D4c.) |
| **Ausländerbehörde / LEA** | Public checklist page (`http_static`); slow slot check *only* if city has a live calendar | Berlin LEA replaced open `OTV` calendar with online application queue (replied by email) | **Loop + entity watch** 6 months before permit expiry (back-scheduled). Save dated proof. |
| **Online banking** (Sparkasse, DKB, ING, N26, C24, etc.) | `box-browser` auth (or optional CSV/CAMT folder) | PSD2 pushTAN/app 2FA; strict 3-strike PIN lock | **Owner-asked Source Sync only.** Never propose from screen reading. Max 1 login retry. |
| **Rundfunkbeitrag, Krankenkasse (TK/AOK), Deutschlandticket** | Paper-mail scan folder + Gmail alerts + public fee/price pages | TK/AOK need app 2FA; Rundfunkbeitrag is mostly letters | **Entity / expiry watch** (monthly/quarterly rule & *Befreiung* expiry checks). |
| **Research** (arXiv, OpenAlex, OpenReview, GitHub Releases) | **Native APIs / Atom / RSS** (never scrape Google Scholar — heavy captchas) | Free, fast, structured | **Goal scout** once thesis/topic is stated. Daily/weekly into day-start line. |
| **HiWi / jobs / grants** (Stellenwerk, *Lehrstuhl* pages, DAAD, academics.de, Greenhouse/Lever/Personio) | RSS / JSON feeds / `http_static` row diff; **Gmail saved-search emails** for LinkedIn & StepStone | LinkedIn/StepStone block scrapers aggressively | **Goal scout** only during active job/scholarship search. |
| **Flat hunting** (WG-Gesucht, ImmoScout24, Kleinanzeigen, municipal portals) | **Gmail saved-search emails first**; optional slow check on municipal sites (`inberlinwohnen.de`) | ImmoScout24 blocks scrapers heavily | **Windowed goal scout** during active move only; dies when lease is signed. |
| **ELSTER & BundID Postfach** | **Gmail `"neue Nachricht"` trigger** → hand me the wheel | Cert / eID login required | **Email-triggered fetch** — zero polling needed. |

---

## 8. Capturing Option C's upside safely

Option C has four real benefits: catching changes on dormant links, spotting silent interests, checking bookings before they turn into problems, and noticing last-minute event edits. Capture those **without** crawling random links:

1. **Cold link catalog (index, don't poll).** Store safe URLs from mail, Notion, calendar, WhatsApp, and screen text in a `known_links` table with entity tags and taint status. Do *not* poll them. Re-fetch lazily only when a loop or chat question touches that entity.
2. **One-shot baseline fetch on new commitments.** When an accepted booking, ticket, or syllabus arrives, fetch its public URL **once** to archive terms and pull hidden deadlines (e.g. cancellation cutoff) into memory. Start a recurring watch only if a deadline/loop needs one.
3. **Pre-event just-in-time (JIT) check.** 24–48 h before *any* calendar event carrying a public URL that passes the safety gate, run **one** unauthenticated check for room, time, or cancellation updates. No recurring watch created. (See D4d.)
4. **Official alerts inside Gmail.** Feed LinkedIn, ImmoScout, StepStone, newsletter digests, and portal notices into Gmail. Let the 2–4 h digest sweep read the email body — never auto-click tracking links inside it.
5. **The 3× repeat-visit rule.** Screen sensing spots silent interests (e.g. checking a conference site three times in a week) and proposes a watch at the source without requiring a formal goal statement.
6. **Weekly shadow audit.** During night consolidation, check which *clean* (owner-authored or owner-opened) un-watched domains showed up in recent loops. Feed at most one candidate into the 1/week proposal cap.

---

## 9. What we took from existing products (and left behind)

| Product | What it does (as of 2026) | What we took | What we rejected |
|---|---|---|---|
| **Dot (New Computer)** | iOS AI companion by Jason Yuan & Sam Whitmore; **shut down Oct 2025** (not acquired by OpenAI) | Quiet, personal milestone recall | Unasked emotional inference ("living mirror") |
| **OpenAI Dots** | Always-on ChatGPT agents (Sept 2026) with cloud VM, browser & memory (the product behind [x-moments.md](../v2-plan/x-moments.md)) | Cross-source background joins; **read-only** guardrail during proactive checks | Cloud VM dependency; sprawling unasked memory writes |
| **Yutori Scouts** | Autonomous cloud web-monitoring agents (`Navigator` models, DBOS durable execution) | Plain-English intent prompt; **past-report archive for deduplication** across long runs | Runs forever with no auto-stop; full model browser navigation on every poll |
| **ChatGPT Scheduled Tasks** *(absorbed Pulse)* | Unified recurring prompts (OpenAI folded Pulse cards into Scheduled Tasks) | One unified scheduling concept; plain-language creation | Sidebar dashboard; blind cron runs with no diff gate; weekend nagging |
| **Manus (Scheduled Tasks 2.0)** | Recurring agent runs continuing inside the **same task/thread** | **Stateful continuity per watch/loop** (keeps history & artifacts across checks) | Cloud agent spin-up on every tick (credit burn risk) |
| **Perplexity Tasks / Computer** | Scheduled search/research briefs with citations via email/push | Verifiable inline citations; search-based scouts without fixed URLs | New thread per run (clutter); email alert even on weak updates |
| **Google Alerts** | Free keyword web mentions via email or RSS | RSS ingestion pattern | Raw string matching (~80–90 % noise); cannot detect edits on an existing URL; blind to SPAs/portals |
| **Visualping** | Cloud visual/text page monitor with AI layer | **`"Alert me when"` prompt + binary `important` flag**; cropped visual region diff fallback | Cloud-only fetch (misses local sessions); email alert stream |
| **changedetection.io** *(Apache-2.0)* | Self-hosted page monitor (`dgtlmoon/changedetection.io`) | `ETag`/`If-Modified-Since` (`304`), CSS/XPath/regex filters, **`ignore_text`**, replayable **Browser Steps**, restock triggers, clean diffs | Separate web UI; manual selector setup per site |
| **Distill.io** | Local + cloud monitor with desktop app & extension | **Local browser execution** using real profile/IP; distinct error vs change alerts; compound rules | Browser extension (ruled out by [ANSWERS.md](ANSWERS.md) Decision 4) |
| **Browse AI** | No-code structured scraping robots | **List/table row-level diffing** (added/removed/edited rows) | Manual robot maintenance when DOM shifts |
| **Huginn** | Self-hosted agent DAG (`huginn/huginn`) | Clean pipeline split: fetch → extract → dedupe → trigger → digest | Hand-wired agent graphs |
| **RSS-Bridge & RSSHub** | Convert non-RSS sites into cached Atom/RSS/JSON feeds | **Feed-first normalization** and per-source caching TTLs | Mandatory extra always-on server stack for v1 |
| **Firecrawl** *(`/monitor`, `changeTracking`)* | 2026 developer API for Markdown change tracking | 4-state `changeStatus` (`new \| same \| changed \| removed`); Markdown normalization; `git-diff` vs JSON diff | Paid cloud dependency for private/local pages |
| **Exa** *(Websets & Monitors v2)* | 2026 neural search monitors over dynamic entity sets | Semantic recurring discovery for thesis papers & niche grants; unseen-only stream | Cloud-only search scope (no logged-in portals) |
| **Parallel** *(Monitor API)* | 2026 agent monitoring API | Clean split between **event-stream monitors** (scouts) and **snapshot monitors** (loop/entity pages) | External webhook dependency |
| **Claude Cowork Scheduled Tasks** | 2026 recurring tasks with `/schedule` inside chat | **`/schedule` promotion**: turn any one-shot check that worked into a recurring watch | Separate Scheduled sidebar tab |
| **Gemini Scheduled Actions** | 2026 Workspace-linked scheduled routines | Tying check triggers to live calendar/mail events | Walled to Google Workspace |
| **Monity.ai / AyeWatch** | 2026 lightweight AI page monitors | Plain-English noise suppression as default, not pro add-on | Standalone alert dashboard |

**Sources:**
- OpenAI Dots reviews: [Fast Company](https://fastcompany.com/91620082/openai-dots-agent-review) · [Every](https://every.to/vibe-check/vibe-check-dots-always-on-agents-in-chatgpt) · [x-moments.md](../v2-plan/x-moments.md)
- New Computer Dot shutdown (Oct 2025): reported in TechCrunch (New Computer wind-down, Oct 2025)
- Yutori Scouts: [yutori.com](https://yutori.com) · [scouts.yutori.com](https://scouts.yutori.com)
- ChatGPT Scheduled Tasks: [help.openai.com](https://help.openai.com)
- Manus Automations / Scheduled Tasks 2.0: [manus.im](https://manus.im)
- Perplexity Tasks / Computer Automations: [perplexity.ai](https://perplexity.ai)
- Claude Cowork Scheduled Tasks: [claude.ai/scheduled-task](https://claude.ai/scheduled-task)
- Google Alerts: [google.com/alerts](https://google.com/alerts)
- Visualping: [visualping.io](https://visualping.io) · Distill.io: [distill.io](https://distill.io) · Browse AI: [browse.ai](https://browse.ai)
- Open-source monitors & bridges: [dgtlmoon/changedetection.io](https://github.com/dgtlmoon/changedetection.io) (Apache-2.0) · [huginn/huginn](https://github.com/huginn/huginn) · [RSS-Bridge/rss-bridge](https://github.com/RSS-Bridge/rss-bridge) · [DIYgod/RSSHub](https://github.com/DIYgod/RSSHub)
- 2026 agent monitoring APIs: [firecrawl.dev](https://firecrawl.dev) · [exa.ai](https://exa.ai) · [parallel.ai](https://parallel.ai) · [monity.ai](https://monity.ai) · [ayewatch.ai](https://ayewatch.ai)
- German student infrastructure: [public-transport/db-vendo-client](https://github.com/public-transport/db-vendo-client) · [v6.db.transport.rest](https://v6.db.transport.rest) · [arxiv.org](https://arxiv.org) · [openalex.org](https://openalex.org) · [bafoeg-digital.de](https://bafoeg-digital.de) · [rundfunkbeitrag.de](https://rundfunkbeitrag.de) · [service.berlin.de](https://service.berlin.de)

---

## 10. Five sub-decisions for the owner

### D4a · Third-party (tainted) links inside open loops
When a recruiter, organiser, or landlord sends a link linked to an open loop, may alongra watch it automatically?
- **1.** Never auto-watch third-party links; propose each one.
- **2. (Recommended)** Auto-watch **only** if public GET, cookie-free, passes the URL safety gate, matches the loop entity, and carries a 14-day TTL (or deadline + 2 days). Propose everything else.
- **3.** Auto-watch any third-party link tied to an open loop without gating.

### D4b · Goal scouts when you state a goal
When you say *"I want a HiWi job next semester"* or *"my thesis is on X"*, how should scouts start?
- **1. (Recommended)** Propose **one** compact starter bundle (2–3 sources, weekly cadence) in the day-start line; starts on one-click accept.
- **2.** Auto-start cheap open feeds (arXiv, OpenAlex, uni chair RSS) immediately; ask only for job boards or web-search scouts.
- **3.** Never propose scouts; create only on explicit command.

### D4c · Municipal appointment portals (Bürgeramt / Ausländerbehörde)
Slow automated checks violate some portal terms and risk ~1-hour IP blocks. Berlin LEA has largely retired open calendars for online queues.
- **1. (Recommended)** Opt-in per open loop. Slow polite polling only (10–15 min + jitter, morning drop window, strict 60-min `429` cooldown, never auto-book, never bypass captchas). Auto-save dated *"no slot"* proof screenshots; suggest calling **115** after 5 empty days.
- **2.** Morning manual-open nudge only (remind at 08:00 to check yourself or call 115).
- **3.** Do not touch municipal appointment portals at all.

### D4d · Pre-event just-in-time (JIT) page refresh
24–48 hours before any calendar event containing a public URL, should alongra run one automatic check for room, time, or cancellation changes?
- **1. (Recommended)** Yes — one unauthenticated GET passing the URL safety gate, 24–48 h before the event. No recurring watch created.
- **2.** Only for events already tied to an open loop or tagged travel/deadline.
- **3.** Off — fetch only explicit watches.

### D4e · Build the watcher vs run `changedetection.io`
How should the local diff engine be implemented?
- **1. (Recommended)** Small native watcher on SQLite + conditional HTTP + `box-browser` CDP, **copying `changedetection.io`'s patterns** (`ETag`, `ignore_text`, selectors, replayable `browser_steps`, row diffs). One DB, no Docker/sidecar daemon, direct Guarantee 2 evidence writes. Optionally invoke RSS-Bridge/RSSHub in WSL later for tricky job boards.
- **2.** Run `changedetection.io` (Apache-2.0) inside `box-terminal` (WSL) and pipe webhooks into SQLite.
- **3.** Offload public watches to a hosted API (Firecrawl `/monitor` or Exa Monitors).

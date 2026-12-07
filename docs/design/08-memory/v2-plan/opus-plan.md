# Memory v2: a plan shaped by what it must do (Opus, 2026-12-07)

**The idea in four lines.** Memory is not a pile of facts to search. It is a live model of everything in your life that is still *in flight*: questions you asked, promises, plans, deadlines, money, goals, things people told you. alongra keeps each one current, looks for the answer wherever it might appear, works out what a change means for you, and says so only when it's worth it. Storage, search and learning exist to feed that loop.

```
 signals ──► watcher ──► loops (+ links) ──► meaning check ──► judge ──► surface ──► your reaction
 (new mail,   (rules      (things in          ("so what for     (worth ×     (at the     (used, ignored,
  time, page   first,      flight, what        you?", cited)     sure ×       source,     wrong) ──► learning
  change,      cheap AI    they depend on)                       timing)      tap, prep,
  silence,     only when                                                      gate, line)
  screen)      stuck)
 ───────────────────────────────────────────────────────────────────────────────────────────────
 foundation (council 2): full local copy of Gmail, Calendar, Notion, WhatsApp · the thread ·
 facts with grades and valid-time · evidence + citation lock · hybrid search + rerank · Forget
```

Read alongside: [claude-use-cases.md](claude-use-cases.md) (J1–J10, moments 1–33), [x-moments.md](x-moments.md), [council-2/RESULT.md](../council-2/RESULT.md), [BIG-PICTURE.md](../council-2/BIG-PICTURE.md).

---

## 1. More use cases

The chair's 33 moments cover the obvious ground well. The new ones below go where the market has nothing: money, German paperwork, studies, opportunities, travel, people, health (only what you said) and learning about yourself. Each has a **trigger**, the **sources** combined, and **what alongra says**. Numbering continues from 33.

The pattern behind "how did it know": every strong moment joins **two or more sources that you never looked at together**, adds **one rule or fact about you**, and arrives **before the window closes**.

### Money

| # | Trigger | Sources combined | What alongra says |
|---|---|---|---|
| **34 · F2** Paying twice | Rückmeldung mail: "€320, includes the Deutschlandsemesterticket from 1 April" | that mail · monthly DB mail for your own D-Ticket (€63) · rule card: cancel by the 10th | "Your semester fee covers the Deutschlandticket from April. Your own subscription still renews. Cancel by 10 March · Open DB ↗" |
| **35 · F3** Unclaimed train refund | a trip date passes and the real arrival is known | booking mail (price, number) · DB delay mail or journey page · rule card: 25 % back from 60 min late | "Sunday's ICE to Munich was 74 min late: €11.40 back. The form is filled · Open to submit ↗" |
| **36** Reimbursement clock | the hackathon ends | Mistral's page ("claims within 30 days") · train and hotel receipts in Gmail | "9 days left to claim. Both receipts are in one PDF · Draft the claim?" |
| **37** Wage tax back | February | HiWi payslips (tax withheld) · rule card on student tax returns | "Your payslips show €312 wage tax withheld. A tax return usually gets this back. I listed what ELSTER asks for." |
| **38** The deposit that never came | absence: 4 months after the handover, nothing mentions the Kaution | handover report · lease (€900) · landlord mail and WhatsApp | "Nothing about the €900 deposit in 4 months. Draft a short ask to Herr Weber?" (If the bank isn't connected: "I can't see your bank, so check first.") |
| **39** Student price lapsing | 14 days before renewal | last year's Spotify student mail · their re-verify rule | "Your student price ends 3 Jan unless you re-verify (2 min)." |

### German paperwork

| # | Trigger | Sources combined | What alongra says |
|---|---|---|---|
| **40 · F4** The permit chain | the permit expiry you told alongra is 12 weeks away | your stated expiry · Ausländerbehörde page (documents, free slots) · the semester-fee loop (34) · portal rule: certificate only after the fee | "Renewal needs a current enrolment certificate. That needs the €320 fee, due 15 Jan. Next free slot is in 7 weeks. Pay first, then book · Open booking ↗" |
| **41** Moving's 14-day clock | a signed lease mail | lease (move-in date) · rule card: Anmeldung within 2 weeks, needs the landlord's form · Bürgeramt slot page | "Ask the landlord for the Wohnungsgeberbestätigung now; slots are 3 weeks out · Draft?" Later: "Address changes for TK, the uni and the Beitragsservice: 3 drafts ready." |
| **42** The fee your flatmate pays | a Beitragsservice letter | the letter · flat WhatsApp group (Jonas, March: "I pay the GEZ for the flat") · rule card: one fee per flat | "Jonas said he pays for the flat. You only need his contribution number · Draft the reply?" |
| **43** Insurance ends with the degree | a thesis submission date is set | thesis date · TK letter on student rates · Kestrel offer (start 1 June) | "Student rates stop when you leave the uni. Kestrel covers you from 1 June. If the start slips, you'd need cover in between." |

### Studies and thesis

| # | Trigger | Sources combined | What alongra says |
|---|---|---|---|
| **44 · F5** Two exams registered, three studied | registration closes in 3 days (uni mail) | Notion semester page (3 courses) · confirmation mails (2) | "You're not registered for Robotics, which is on your semester page. Closes Friday · Open portal ↗" |
| **45 · F9** A paper beats your baseline | the thesis scout finds a new arXiv paper | Notion literature list · chapter 3 results table · the paper | "Kim et al. (today) report 81.2 on CityFlow. Chapter 3 treats 78.4 as the best known result." |
| **46** Thesis dates vs the job | Bauer: "register in January" | rule card: submission = registration + 6 months · Kestrel offer | "Registering 8 Jan means submitting 8 July, after Kestrel starts on 1 June. Ask Bauer or Kestrel?" |
| **47** The answer is in the rules PDF | your question to Bauer is 3 days unanswered | your sent mail · Prüfungsordnung PDF on the faculty site (§12) | "§12 allows English with your supervisor's approval. Bauer only needs to say yes · Shorten your mail?" |

### Opportunities

| # | Trigger | Sources combined | What alongra says |
|---|---|---|---|
| **48 · F6** Grant before Bauer leaves | a workshop acceptance mail | acceptance · conference page (travel grants, 6 days, needs a supervisor letter) · Bauer's auto-reply ("away from Friday") | "Travel grants close on the 14th and need Bauer's letter. He's away from Friday. Ask today · Draft ready." |
| **49** The job in an unread newsletter | a faculty newsletter arrives, unread | the newsletter · your goal "paid HiWi in AI" · your CV in Notion | "Today's newsletter has a paid HiWi at the vision lab: PyTorch, 10 h/week, €14.50/h. Apply by 20 Dec." |

### Travel

| # | Trigger | Sources combined | What alongra says |
|---|---|---|---|
| **50 · F7** A strike hits your train | the DB strike page changes | strike page (Thursday; ticket binding lifted) · your booking (Thu 07:12) · seminar Thu 14:00 · your rule "never night buses" | "The GDL strikes Thursday. Your 07:12 is hit. Your ticket is valid on Wednesday 18:40 · Add to calendar?" |
| **51 · F8** Cancel before the free window | Lena: "the seminar moves online" | her mail · hotel (free cancellation until tomorrow 18:00, €89) · train (Sparpreis, €19 voucher) | "The seminar is online now. Cancel the hotel free until tomorrow 18:00, and the train for a €19 voucher? (gate)" |
| **52** Hotel vs event dates | the hackathon page changes to 15–17 Feb | the page · hotel booking (14–16 Feb) | "The hackathon now ends on the 17th. Your hotel ends on the 16th." |

### People

| # | Trigger | Sources combined | What alongra says |
|---|---|---|---|
| **53 · F10** The promised intro | Thomas (Mistral) replies to you about something else | WhatsApp 3 weeks ago: you told Ali "I'll introduce you to Thomas" · Thomas's mail | At Thomas's thread: "You promised Ali an intro. Add two lines to this reply?" (draft shown) |
| **54** A friend's trip breaks a plan | Lena in the seminar group: "Lisbon 10–20 Feb" | that message · Notion plan: co-present with Lena on 12 Feb | "Lena will be in Lisbon on the 12th, the day you present together." |
| **55** The gift already decided | 10 days before Oma's birthday | Mum on WhatsApp ("she only wants photos") · your Hamburg photos · print delivery time | "Mum said Oma only wants photos. Prints take 3 days: order by Wednesday." |

### Health (only what you told alongra) and learning about yourself

| # | Trigger | Sources combined | What alongra says |
|---|---|---|---|
| **56** Refill before the practice closes | the practice page posts holidays | what you said ("prescription runs out end of December") · practice page (closed 23 Dec–6 Jan) | "Your practice is closed over the holidays. Order the refill this week." Never inferred from mail or receipts. |
| **57** Your estimates, checked | you plan a task with a duration | past Notion status changes (chapters planned at 1 week took 2.5) | Only when it changes a dated plan: "Fjord portfolio planned for 1 week; your last three write-ups took 2.5. Deadline in 12 days." |
| **58** Your own rule, broken | you accept an invite | your rule "no flat viewings before May" | "You said no viewings before May. This is 20 April. Keep it?" |
| **59** A scam catch | a reply from a flat listing | the reply ("I'm abroad, send the deposit, I'll post the keys") · rule card on rental scams | At the source: "This matches a common scam. Don't pay before you've seen the flat." |

### The ten flagship moments

| # | Moment | Why it lands |
|---|---|---|
| **F1** | Answered elsewhere (chair #1, the Dot moment) | Silence + a web page + a fact about you |
| **F2** | Paying twice for the ticket (34) | Two mails months apart; real money |
| **F3** | The train refund you didn't claim (35) | Money nobody else would chase |
| **F4** | The permit chain (40) | A dependency you couldn't see |
| **F5** | Two exams registered, three studied (44) | Notion plan vs the mails |
| **F6** | Travel grant before Bauer leaves (48) | Three sources, one closing window |
| **F7** | Strike reroute (50) | A page change, your booking, your rule |
| **F8** | Cancel before the free window (51) | A plan change becomes saved money |
| **F9** | New paper beats your baseline (45) | Your thesis, watched |
| **F10** | The promised intro, at the right moment (53) | A promise kept at the natural time |

---

## 2. The plan, shaped by use cases

### 2.1 Eight core concepts

Every moment above, and every one of the chair's 33, is the same machine with different settings.

1. **Loops: things in flight.** One record for anything not finished: a question, a promise (mine or theirs), a plan, a deadline, a money item, an expiry, a goal, a person event. Each has what, who, when, where, stakes (euros, a person, a goal), how it closes, and its evidence. Promises become one kind of loop.
2. **Links: what depends on what.** Loops link to other loops ("permit needs the certificate, which needs the fee"), to facts about you, to places and to watched pages. A change walks the links. That turns "page changed" into "your booking is affected".
3. **Signals: what wakes a loop.** New item (mail, message, Notion edit, calendar change) · time (due soon, before a meeting, n days of silence) · page change · absence (only with proven coverage) · place or arrival (calendar, time zone, network) · screen (you're looking at something tied to a loop).
4. **The watcher.** Matches signals to open loops by hard keys first: thread ID, sender domain, entity, booking number, date. Rules decide most cases (ADR 0020); a cheap model reads only the changed part when rules can't. It keeps a **watch plan** per loop: where to look, how often, when to stop.
5. **The meaning check ("so what for you?").** On new evidence, it walks the links and compares with facts about you (only what you said or wrote, with their dates). It writes one cited conclusion. German rules come from rule cards, never from the model's memory.
6. **The judge.** Scores each candidate on **worth** (stakes × new to you × something to do), **sure** (evidence strength × this kind's track record) and **timing** (time until the window closes, where you are, quiet hours, today's budget). Outcome: tap now, wait for the source, prep brief, gate hold, day-start line, or drop.
7. **Surfaces.** All grow from the pill (section 3). Nothing is a list to clear.
8. **Reactions and learning.** Every moment records what you did: used, ignored, dismissed, marked wrong, or did it yourself later. That trains the judge per kind and feeds the bench.

Two supporting pieces:
- **Rule cards.** Short facts about the outside world, each with a source page and a checked date: DB passenger rights, Anmeldung within 2 weeks, one broadcasting fee per flat. A curated core is re-checked monthly; anything else is looked up live from official pages and cited. Shown as "per bahn.de, checked 1 Dec".
- **The seen ledger.** What you've already seen or done: mails opened, messages read, calls made, drafts sent. alongra never tells you what you know or did ("Call Oma" stays quiet if WhatsApp shows the call).

### 2.2 Loop kinds

| Kind | Born from | Closes when | Watch plan (where else to look) | Moments |
|---|---|---|---|---|
| **Question** | your sent mail or message with a question; a plan blocked on an unknown | answer found anywhere, or you drop it | reply thread on every new mail · the asker's org pages · group chats · newsletters · PDFs on their site · more often near the deadline | 1–4, 47 |
| **Promise (mine)** | your sent mail, WhatsApp, the thread, meeting notes | sent proof found (mail, file, message) | your sent folder, Notion page status | 5, 7, 8, 53 |
| **Promise (theirs)** | their mail or message | the thing arrives | their thread, shared files | 6 |
| **Plan** | calendar, bookings, Notion plans | it happens, or is cancelled | the event page, DB journey, strike page, people's messages about it | 9–10, 50–52, 54 |
| **Deadline** | mails, PDFs, portal pages, rule cards | done proof, or it passes | the portal page, confirmation mails | 13, 15, 44 |
| **Money** | bills, bookings, refunds, payslips, subscriptions | paid, refunded, cancelled (mail, or bank if connected) | the counterparty's mails, bank, the rule card | 16–18, 34–39, 42 |
| **Expiry** | permits, passports, tickets, trials, loans, prescriptions (stated) | renewed | the office's slot page, renewal mails | 14, 40, 43, 56 |
| **Goal** | what you said or wrote in Notion | you say it's done or dropped | scouts: job boards, arXiv, grant pages | 19–21, 45, 48–49 |
| **Person event** | what people told you (exam, move, trip, birthday) | the date passes | their chat | 22–24, 54–55 |

Each kind has a **recipe**: how it's extracted, its close rule, its watch plan, and its default timing. Adding a new kind of moment means adding a recipe, not new storage.

### 2.3 How each job maps

| Job | Loop kinds | Main signals | What the meaning check adds | Usual surface |
|---|---|---|---|---|
| J1 Answers to your questions | question | page change, new mail, absence | what the answer means for your plan | tap if it changes a plan, else source |
| J2 Promises both ways | promise | time, absence, sent proof | conflicts between promises | source; tap if due today |
| J3 Plans that broke | plan | page change, new item | clashes, travel time, your rules | tap |
| J4 Deadlines | deadline, expiry | time, new mail | chains ("pay first, then book") | day-start line, source |
| J5 Money | money | new mail, time, absence | duplicates, refunds owed | day-start line, source |
| J6 Opportunities | goal | scout results, newsletters | fit with your CV and rules | source, day-start line |
| J7 People | person event, promise | time, opening their chat | — (no guesses about feelings) | at their chat only |
| J8 Prep | plan + all linked loops | time (before the meeting) | what's open with these people | prep card at the event |
| J9 Catches | any loop + facts | you're writing a draft | wrong person, date, stale fact | gate hold |
| J10 Know yourself | your own history | you plan something | your real durations, your rules | only when it changes a plan |
| **J11 Paperwork (new)** | deadline, expiry, money | new letter, time | rule cards, chains | day-start line, tap near the deadline |
| **J12 Studies and thesis (new)** | deadline, goal, plan | portal mails, scouts | your Notion plan vs reality | source, day-start line |

### 2.4 The Dot moment, end to end

1. **Born.** You mail Mistral "Is hackathon travel reimbursed?". A *question* loop: asked Mistral, blocks "book the train", stakes ~€120.
2. **Linked and watched.** Linked to the calendar event and the event page (from the mail's links). Watch plan: the reply thread on every new mail, the event page daily (twice a day in the last week), the FAQ every 3 days.
3. **Signal.** Two days later the page changes by one paragraph. The cheap model answers one question, "does this answer the open question?": yes, travel is not covered.
4. **Meaning check.** The booking plan is affected. A new line says "for master's students". Your facts, with dates: you were a bachelor's student then (a master's student now, which is exactly why facts carry valid-time). Conclusion: not covered, and confirm eligibility before booking.
5. **Judge.** Worth high (money + a plan), sure high (exact quote, official page), no call running, a kind with a good record. It taps.
6. **Says.** "Mistral's page says hackathon travel isn't reimbursed. It's for master's students, so confirm before you book. · From: event page (checked 09:12) · your mail of 3 Dec". The eligibility part stays open.

### 2.5 The foundation: what stays from council 2, what changes

**Stays, unchanged.** Three stores (core, archive, index) in SQLite. Every revision kept. The thread word for word. Four grades (stated, authored, observed, inferred), shown as words. The write firewall: outside content can never write rules or facts about you. The citation lock. `memory_uses` for correct-once. Hybrid search with weighted fusion, a mandatory reranker and the entity lane (97 % in the experiment). Person pages for anyone salient. Absence only with proven coverage. Forget with 7-day Undo. Backup. The eval gates.

**Changes:**
1. **The commitment register becomes the loop table.** Same close-by-evidence rule, nine kinds instead of one.
2. **New `links` table**: loop → loop, loop → fact, loop → page, loop → place. The meaning check walks it.
3. **New `watches` and `snapshots`**: each watched page, thread or feed with cadence and stop rule. Page copies go in the archive, stored once per unique content.
4. **New `moments` table**: every candidate, its scores, the surface chosen, and your reaction. It is the learning data, the bench labels, and the "Why did you tell me?" trail.
5. **New seen ledger** (from sensors and connectors).
6. **New rule cards**, a separate kind of evidence ("per bahn.de, checked 1 Dec"). Never graded as facts about you.
7. **The "Now" page is no longer a separate derived page.** It is a live query over open loops plus today's calendar. Always fresh, nothing to rebuild.
8. **Extraction is driven by need.** BIG-PICTURE step 6 extracted observed facts per source, in general. Now extraction goes first to loops, and to the few facts about you that meaning checks need (degree, semester, city, home station, permit, rules you set). Other facts are not extracted; they stay searchable in the mirror. Precision gates move from per predicate to per loop kind and source.
9. **Sleep-time work is reorganised around loops**: nightly loop review (stale loops, missing close proof, dependencies, next checks, prep for tomorrow), instead of general reflection.
10. **A new search route, "where else"**: for a question, it generates the places an answer could appear and ranks them. The meaning check gets its own route too, with a tight budget.
11. **ADR 0013 is replaced** by a new memory ADR built on this plan.

---

## 3. Delivery and anti-nagging

### 3.1 Surfaces (all grow from the pill)

| Surface | When | Looks like |
|---|---|---|
| **At the source** | you open anything tied to the loop | one line from the pill with the ready result |
| **Tap** | sure you'd act and waiting would cost you | one line, ~12 s, paused on hover, never takes focus |
| **Prep card** | you open the event or the meeting link | grows from the pill: open loops with these people, what changed |
| **Gate hold** | a draft conflicts with a loop or fact | inside the gate card: "Bauer moved this to 30 April" |
| **Brief Bar chips** | you hand something off | "Thomas owes the take-home" as a removable chip |
| **Person card** | hover a person chip | open loops both ways, last exchange |
| **Answer** | you ask in Alt+Space ("what's open with Mistral?") | one answer with sources |
| **Day-start line** | first unlock of the day (decision D1) | one line, up to 3 items |
| **Board, Open lens** | you go there on purpose | all open loops (already in §9) |

### 3.2 Rules, built from the X failures

| Failure seen | Rule |
|---|---|
| Nagging; weekend alerts after "stop" (ChatGPT agent) | **Budget**: at most 3 taps a day, 1 per loop. **Quiet hours** 22:00–08:00 and weekends, except things due that day. "Stop" for a kind is a rule that applies at once. |
| Morning list with made-up tasks (Claude) | **No evidence, no moment.** Every item points to a real mail, message, page or thing you said. |
| "Gmail isn't connected", then quoting Gmail (Muse) | **Never lie about sources.** The "From:" line is built by code from the actual read set, with checked times. A missing source is named: "I can't see your bank." |
| Wrong flight time on a card (Gmail) | **Quote, don't paraphrase**, for times, amounts and dates. Show the age of every fact used. |
| Accepted an offer and shared an address; kept going after "stop" (Muse, OpenClaw) | **No standing approvals for sends.** Watches and scouts only read. Every send, payment, cancellation or booking passes the gate each time (ADR 0004). "Stop" cancels every queued send on that thread. |
| "You okay, Eva?"; "loves golf" (Friend, Gemini) | **No emotional or personal inference.** Never "you seem stressed". Health only from what you said. Relationships never guessed. |
| 96 % of memories added by the model itself (study) | Facts about you come from you or your own writing. Observed things stay labelled "noticed" and are never used in a consequence about you. |
| Telling you what you did | **Seen ledger**: never remind about what you opened, replied to, called or paid. |
| Ignored offers piling up | **Learn from ignores**: ignored twice → that kind goes source-only (ADR 0018). Dismissed counts double. "Wrong" goes to the miss log and the bench. |
| Same thing, slightly reworded | **No re-nag.** A loop can come back only with materially new evidence (a new date, amount or answer), not a rewording. |

### 3.3 Fit with ADR 0018

ADR 0018 stays. Four amendments:
1. **"The source" widens** to anything about the same loop: the original mail, but also the event page, the calendar entry, the person's chat, a Notion page that names it. The Dot answer has no "source" you'd open otherwise.
2. **A tap needs two things**: sure you'd act (ADR 0018), and a cost of waiting: the window closes before you'd likely reach the source on your own. "Fjord closes in 3 days" doesn't tap on Monday; it taps on Wednesday if you haven't opened the form.
3. **Budgets and quiet hours** are added as hard limits (above).
4. **One new surface**, the day-start line, if the owner picks it (D1).

### 3.4 Where a day-start moment lives

My proposal is the **first-unlock line**, which fits the owner's taste:
- At the first unlock of the day, the pill grows one line: "Fjord closes Thursday · Call Oma · €11.40 DB refund ready".
- At most 3 items. Only things due today or this week, or a ready result. Each one is real and cited.
- Click grows it into a card with the real results (the draft, the filled form, Open in app ↗).
- It fades when you start typing elsewhere, or after 20 s. It never comes back that day. Nothing to clear.
- **On a day with nothing worth saying, nothing shows.** No "all clear".
- It is not a tap (you just sat down), and it replaces taps for things that aren't urgent, so interruptions go down.

---

## 4. How it gets good

### 4.1 Two benches

**alongra-bench** (from council 2) tests memory: recall, current state, evidence support, two Alis, stale Notion, Forget leaks, poisoning, crashes. It gates every storage and search change.

**The proactive bench** tests moments. This is the new one.
- **Data:** a real month of the owner's life: the Gmail, Calendar and Notion mirror, WhatsApp exports, and watched pages (archived copies where they exist, our own snapshots from now on). Each new month is added.
- **Replay:** events are fed in time order with a simulated clock. alongra produces moments as if live, without acting. Screen context comes from sensor logs once alongra runs; before that, from mail-open times.
- **Labels:** the owner rates each moment with one key (about 15 minutes a month): 1 useful · 2 knew it · 3 noise · 4 wrong · 5 creepy, and lists 10–20 things from the month they wish they'd known earlier. Weak labels come free from what happened later (you paid, replied, booked).
- **Scores:**
  - tap precision (useful / all taps): **≥ 90 %**;
  - useful rate at the source: ≥ 70 %;
  - recall of the owner's "wish I'd known" list: ≥ 70 %, rising;
  - lead time: how many days earlier than you'd have noticed;
  - noise: ≤ 1 unwanted moment per day;
  - **wrong source claims: 0.** One fails the build;
  - creepy: 0. Double nags: 0;
  - cost per day.

### 4.2 Gates

- **Loop extraction** per kind and source must reach ≥ 97 % precision before it's switched on (council rule, now per kind).
- **A new moment kind** starts source-only in **shadow mode** for 2 weeks. It logs the taps it would have made. It may tap only when ≥ 90 % of those would-be taps were useful (by label or by what you did next).
- **Any change** that makes alongra speak more often goes through the bench again (like Crew rehearsal, ADR 0019).

### 4.3 Learning per kind

- Each moment kind keeps a running score from your reactions (accept and act count up; ignore counts down; dismiss and "wrong" count double). It is kept per kind, and per counterpart where there's enough data ("Mistral answers" vs "Bauer answers").
- The judge's own estimate is calibrated against the labels, so "sure" means the same number every week.
- You can set it in words: "always tell me about money", "never tap me about newsletters". Stored as rules, visible on the Why line.
- **"You should have told me"** goes into the miss log with a cause: not extracted, not watched, judged too low, or wrong timing. Each becomes a bench case.

### 4.4 Cost per day (estimate, to be measured)

| Work | Model | Rough tokens a day |
|---|---|---|
| Extracting loops from ~250 new items | cheap | ~400k |
| Reading page diffs (~10 that changed) | cheap | ~30k |
| Meaning check + judge (~15 candidates) | strong | ~250k |
| Ready drafts and filled forms (~5) | medium | ~50k |
| Nightly loop review + prep briefs | medium | ~300k |
| Watch fetches without a change | none (rules and diffs only) | 0 |

About 1M tokens a day, most on a cheap model. Target: under €3 a day on average. A runaway breaker stops any loop or scout that burns through its share. Watchers never run on a subscription harness (ADR 0020).

---

## 5. Build order

Each step is usable on its own and delivers at least one flagship. The proactive bench is built in step 1 and gates every step after.

| Step | What gets built | Flagship it delivers |
|---|---|---|
| **1. Loops from your own data** | Gmail, Calendar, Notion mirror · thread · loop table with question, promise, deadline, money kinds · seen ledger · time and absence signals · judge v1 · at-the-source + taps · moments table · proactive bench on one real month · day-start line (if D1 = a) | **F2** paying twice · **F5** exam registration |
| **2. Watches and meaning** | watches + snapshots · the "where else" search route · page-change signal · facts about you with valid-time · meaning check · widened source | **F1** the Dot moment (also 52, hotel dates) |
| **3. Travel and paperwork** | plan and expiry kinds · links and dependency walking · rule cards (DB, Bürgeramt, Ausländerbehörde, Prüfungsamt, Beitragsservice) · gate holds on drafts | **F3** DB refund · **F4** permit chain · **F7** strike · **F8** cancel in time |
| **4. People and WhatsApp** | WhatsApp (after the spike) · voice notes · person events · person cards with open loops · "natural moment" detection | **F10** the promised intro (also 42, 54, 55) |
| **5. Goals and scouts** | goal kind · scouts as read-only Crew (arXiv, job boards, grants, newsletters) · fit with your CV | **F6** travel grant · **F9** new paper |
| **6. Always on, and you** | small always-on host for watchers and scouts (if D7 = b) · phone reach for time-critical moments · self-knowledge moments (57, 58) | **F7** now also with the lid closed |

---

## 6. Decisions for the owner

**D1. A day-start moment?**
- **a. First-unlock line** (3.4). Pro: catches non-urgent but important things without taps; fewer interruptions overall. Con: a small daily ritual you might start to ignore.
- **b. None.** Only the source and taps. Pro: purest ADR 0018. Con: money and paperwork items without a natural source wait too long, or force taps.
- **c. Inside the first Alt+Space of the day.** Pro: never unasked. Con: invisible on days you don't open it.
- **Recommendation: a.** It shows nothing on empty days and lowers taps.

**D2. Tap budget**
- **a. Hard cap of 3 a day** plus learning. Pro: a guaranteed ceiling against the top complaint. Con: on a rare bad day, a 4th urgent thing waits for the source or the next day.
- **b. No cap, learning only.** Pro: never blocks something important. Con: one bad kind can flood you before it learns.
- **c. Cap of 1 a day** plus the day-start line. Pro: very quiet. Con: misses F7-type moments on busy days.
- **Recommendation: a**, with a bypass only for things due within 2 hours.

**D3. What counts as "the source"?**
- **a. Only the original item** (ADR 0018 as written). Pro: simple and predictable. Con: web-page answers and paperwork have no item you'd open.
- **b. Anything about the same loop** (event page, calendar entry, the person's chat, a Notion page that names it). Pro: more natural moments, fewer taps. Con: a moment might show up somewhere unexpected.
- **Recommendation: b.**

**D4. How widely to watch the web**
- **a. Only pages tied to an open loop** (BIG-PICTURE limit). Pro: little noise and cost. Con: no strikes, no new HiWi posts, no new papers.
- **b. Loop pages + standing watches** for a curated set (DB strikes, Bürgeramt and Ausländerbehörde slots, the faculty and exam office pages) + goal scouts. Pro: covers F4, F6, F7, F9. Con: more to maintain when sites change.
- **c. Anything mentioned in your data.** Pro: maximum recall. Con: noise and cost; most pages never matter.
- **Recommendation: b.**

**D5. Connect the bank?**
- **a. No; mail only.** Pro: nothing to set up. Con: rent, refunds and the deposit can't close on proof; more "check your bank" lines.
- **b. Read-only bank connection** (FinTS, which German banks support, or a PSD2 aggregator). Pro: money loops close on real proof; catches double charges and price rises. Con: setup, re-authentication every 90–180 days.
- **c. Monthly CSV export dropped in a folder.** Pro: simple. Con: always weeks late.
- **Recommendation: b.** Money is the biggest open field, and proof of payment removes most money nagging.

**D6. Place and arrival**
- **a. None.** Pro: simple. Con: no arrival briefs.
- **b. Inferred** from calendar location, time zone and the Wi-Fi network. Pro: no new device. Con: rough; can be wrong on trains.
- **c. Phone location** through a small companion. Pro: accurate. Con: a new app to build.
- **Recommendation: b now, c with D7.**

**D7. Running while the laptop sleeps**
- **a. Only when awake;** catch up on wake. Pro: nothing new. Con: a strike announced at 20:00 is seen the next morning, maybe too late.
- **b. A small always-on host** (a mini PC or a cheap server) running the watcher, watches and scouts, plus a phone message for time-critical moments only. Pro: F7 works with the lid closed. Con: a second machine to look after; a phone channel outside the pill.
- **c. Phone only**, no host. Pro: reach. Con: nothing finds the news while the laptop sleeps.
- **Recommendation: b**, in step 6. The phone gets at most 1 message a day, and only for things due before you'd next open the laptop.

**D8. Are scouts visible Crew members?**
- **a. Every watch and scout is a Crew member.** Pro: visible, rehearsed, can be paused. Con: dozens of faces for small watches.
- **b. Watches stay inside memory; wide searches (jobs, papers, grants) are Crew.** Pro: Crew stays meaningful; small watches stay invisible. Con: two places to look when asking "what are you watching?" (answered in Alt+Space).
- **c. Everything inside memory.** Pro: simplest. Con: wide searches can't be rehearsed or paused as a job.
- **Recommendation: b.**

**D9. Learning about yourself**
- **a. Only when it changes a dated plan** (57, 58). Pro: useful, never preachy. Con: you never see the bigger patterns unless you ask.
- **b. a + a weekly line**, if you want it ("Thesis: 6 h this week, plan was 15"). Pro: reflection. Con: can feel like judgement.
- **c. Off; only when asked.** Pro: no judgement at all. Con: wastes the best data alongra has.
- **Recommendation: a**, plus answers when you ask in Alt+Space. Turn on b later if you want it.

---

## 7. What makes this the best in the world

| | Dot (OpenAI) | Muse (Meta) | Gemini | Poke | OpenClaw | Supermemory | **alongra** |
|---|---|---|---|---|---|---|---|
| Sources | Gmail, Calendar, Slack | messages, email | Google apps | Calendar, mail | files, chat | connectors | **full local copy of Gmail, Calendar, Notion, WhatsApp + web watches** |
| Tracks things in flight | some follow-ups | no | no | reminders | no | no | **nine loop kinds with close proof** |
| Looks elsewhere for answers | yes (the Mistral moment) | no | no | no | no | no | **yes, with a watch plan per question** |
| "What this means for you" | sometimes | no | no | no | no | no | **every moment, cited, using dated facts** |
| Money, German paperwork, studies | no | no | no | no | no | no | **rule cards + dependency chains** |
| Delivery | chat + notifications | notifications | in-app | texts | chat | none | **at the source, few taps, from the pill** |
| Honest about sources | mostly | caught lying | — | — | — | — | **code-built "From:" line; 0 false claims gate** |
| Anti-nagging | weak | weak | — | — | — | — | **budgets, quiet hours, seen ledger, learns from ignores** |
| Standing send approvals | — | yes (failed) | — | — | yes (failed) | — | **never; every send at the gate** |
| Measured on your real life | no | no | no | no | no | no | **proactive bench on your real months** |

The short version: others remember, or remind. alongra **follows things through**: it knows what's still open, looks where the answer will appear, works out what it means for you, and stays quiet otherwise.

---

## Risks to watch

1. **Wrong loops.** A bad extraction creates a promise you never made. Mitigation: per-kind precision gates, shadow mode, "wrong" in one click.
2. **Fragile watches.** University and government sites change layout. Coverage gaps are logged; a watch that breaks says so instead of staying silent.
3. **Rule cards go stale.** Each shows its checked date; anything older than its refresh window is re-checked before use.
4. **Meaning checks that overreach.** Only facts you stated or wrote, with their dates. When a fact about you is old, it says "confirm" instead of concluding.
5. **Too quiet.** Learning can push everything to source-only. The bench's "wish I'd known" recall catches this.

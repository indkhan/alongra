# What memory should let alongra do: use cases (Claude, 2026-12-07)

The owner's ask: memory is the most important part of alongra. It must know everything about them and be **useful on its own**, the way Dot was with the Mistral hackathon. Use cases are not add-ons: they are the spine of the plan. Storage, search and learning exist to serve them.

The owner's world (from the docs and stories): a master's student in Germany. Thesis with Prof. Bauer, a job search (Kestrel, Mistral, Fjord, HiWi), a seminar with Lena and Ali, a landlord, family on WhatsApp (Mum, Oma), trains (DB), Notion as their second brain, Gmail, Calendar.

## The jobs

### J1 · Answers to your open questions (the Dot moment)
1. **Answered elsewhere.** You asked Mistral about travel cover; no reply; the event page changes → tap with what it means for you.
2. **Silent thread, right-time nudge.** Hanna hasn't confirmed Friday and the interview is in two days → at the source: "No confirmation yet · Draft a short check?"
3. **Asked a group, someone answered in a different place.** You asked the seminar WhatsApp group about the room; Lena answered by email → the WhatsApp question closes, with a link.
4. **Answered, but you never saw it.** The answer sits at the bottom of a long thread or in a newsletter → surfaced next time you touch the topic.

### J2 · Promises kept (both ways)
5. **Promise at risk.** You told Lena "report by Thursday"; Calendar has Thursday full and the Notion draft is half done → Tuesday at the source or morning: "Thursday is packed. Start now, or tell Lena Friday?"
6. **They owe you.** Thomas said "I'll send the take-home"; 5 days pass → "Thomas hasn't sent it · Nudge?"
7. **Conflicting promises.** You promised Ali the notes Friday and Lena the same notes Thursday → points it out before you send the second one.
8. **Done but not closed.** You sent the report but never said "done" → closes it with the sent mail as proof; no reminder.

### J3 · Plans that broke (changes and clashes)
9. **Something changed under a plan.** The seminar moved to Friday 14:00 → it clashes with Kestrel at 16:00 (travel time) → tap.
10. **Trip changes.** Your train for Sunday is cancelled or delayed (DB page or mail) → a new option that respects "never night buses".
11. **Stale fact used in a draft.** A draft says "deadline 15 March" but Bauer moved it to 30 April → fixed before the gate.
12. **Rule changed on a page you depend on.** The exam registration window or a visa rule changes → tap only if it affects a dated plan.

### J4 · Deadlines you never wrote down
13. **Deadlines buried in mail.** "Rückmeldung by 15 Jan, semester fee €320" → becomes a dated item; reminder at the right time, with the payment details.
14. **Expiring things.** Residence permit, passport, Deutschlandticket, free trials, library loans, health-insurance letters.
15. **Application deadlines from goals.** Fjord deadline Thursday and you haven't opened the form → morning: "Fjord closes Thursday · 3 fields left from your CV".

### J5 · Money
16. **Bills and transfers.** Landlord: "€84 by month end" → reminder with IBAN and reference; closes when the bank mail or the landlord's thanks arrives.
17. **Refunds and reimbursements owed to you.** "We'll reimburse your travel within 4 weeks" → watched; nudge after 4 weeks.
18. **Subscriptions.** Renewal mail 7 days before; a price increase noticed.

### J6 · Opportunities (goal scouting)
19. **Jobs.** Goal "paid HiWi in AI" → weekly Crew scout of university pages and job boards; lists hourly pay; strong leads come at the source.
20. **Calls for papers, scholarships, events.** A workshop that matches your thesis topic; a Deutschlandstipendium deadline; a hackathon in your city.
21. **Price and availability watches.** Train price drops for a trip you planned; a flat listing matching your criteria after May (your own rule "no viewings before May").

### J7 · People you care about
22. **Dates.** Mum asks "Denkst du an Omas Geburtstag?" → Sunday morning: "Call Oma today" (and it stays quiet if you already called: WhatsApp call log).
23. **Things people told you.** Jonas mentioned his exam on Wednesday → Thursday, at his chat: "Jonas had his exam yesterday · Ask how it went?"
24. **Drifting threads.** A friend's message unanswered for 10 days → at the chat, not as a tap.
25. **Who is this?** A message from an unknown number → "Probably Sophie from the seminar (same name in Lena's mail)".

### J8 · Ready before you need it (prep)
26. **Meeting brief.** Before Bauer: what you promised last time, what changed in the thesis, open questions you wanted to ask him.
27. **Interview brief.** Kestrel: the role, Hanna's mails, your chosen example (chapter 3), the company's recent news.
28. **Arrival brief.** Before the hackathon: travel, address, what to bring, contact person.

### J9 · Catches before mistakes
29. **Wrong person / wrong date / missing attachment** in a draft: Ali Rahman vs Ali Kaya; "attached" but nothing attached; the old interview slot.
30. **You're about to repeat a past mistake.** "Last time you booked the 16:10 you missed the connection."
31. **Contradiction with what you wrote.** Your CV in Notion says 2024, your cover letter says 2023.

### J10 · Know yourself (reflection)
32. **Your patterns, when asked or weekly if you want.** "You moved the Monday thesis block 4 weeks in a row."
33. **Your goals vs your weeks.** "Thesis: 6 hours this week against a plan of 15."

## What these jobs need from memory

| Need | Used by |
|---|---|
| Open questions (who, where else, what it blocks) | J1 |
| Promises both ways, with proof of closure | J2 |
| Plans with time and place (trips, meetings, deadlines) and what they depend on | J3, J4, J8 |
| Dated items extracted from mail (deadlines, payments, expiries) | J4, J5 |
| Goals with scouts | J6, J10 |
| People: what they told you, dates, how you talk | J7 |
| Facts labelled by source, valid-time | J3 (stale facts), J9 |
| Your own past mistakes and patterns | J9, J10 |
| Watches (pages, threads, prices) with change detection | J1, J3, J5, J6 |
| Triggers: new event, time, change on a page, absence (nothing came), place/arrival | all |

**The shape that follows:** memory is not only "facts you can retrieve". It is a **live model of your life**: things in flight (questions, promises, plans, deadlines, money, goals), each with what it depends on and what would change it. A **watcher** keeps each one current. A **judge** decides what's worth saying and when. Retrieval is how the judge gets evidence.

## Delivery (inside ADR 0018 and the owner's UI taste)
- **At the source** for most things (open Jonas's chat → the exam question).
- **One tap** only when something changes a plan, a promise is about to break, or money/deadline is due today. Learned per kind.
- **The morning line**: one pill-grown line at first unlock: "3 things today · Fjord closes Thursday · Call Oma · Thomas owes the take-home". Click grows it. Not an inbox, nothing to clear; gone when you start working. (A new option, needs a pick.)
- **Never**: nagging twice, guesses about health or relationships, telling you what you already did.

"""Synthetic alongra-style corpus and queries for the retrieval experiment.

Mixed sources (thread, Gmail, Notion, WhatsApp, Calendar, screen), English and German,
two people called Ali, a stale Notion page, superseded facts, and casual wording.
Every query names the gold document id(s) that answer it.
"""

import random

GOLD = [
    # Kestrel
    ("g1", "gmail", "2026-11-02", "From: Hanna Weiss <hanna@kestrel.ai> Subject: Interview slots. Hi! We'd love to talk about the Applied Research role. Could you do Thu 13 Nov at 15:00, Fri 14 Nov at 10:00 or Mon 17 Nov at 14:30?"),
    ("g2", "gmail", "2026-11-06", "From: Hanna Weiss <hanna@kestrel.ai> Subject: Re: Interview slots. Sorry for the shuffle, our CTO is travelling. Can we move your interview to Friday 14 Nov at 16:00 instead of Thursday?"),
    ("t1", "thread", "2026-11-02", "User: I only want interviews after 2pm, mornings are for the thesis."),
    ("t2", "thread", "2026-11-03", "User: For the teamwork question at Kestrel I want to use the example from chapter 3, the sensor-fusion group project."),
    ("n1", "notion", "2026-10-20", "Thesis · Chapter 3 · Group project: sensor fusion for indoor drones. I coordinated four people, split the work by subsystem, and we shipped the demo two days early after I reorganised the integration plan."),
    # Thesis deadline: stale Notion vs newer statement
    ("n2", "notion", "2026-03-01", "Master thesis plan. Submission deadline: 15 March 2027. Supervisor: Prof. Bauer. Chapters: 1 intro, 2 related work, 3 group project case, 4 method, 5 evaluation."),
    ("t3", "thread", "2026-11-20", "User: Bauer agreed to an extension, the thesis is now due on 30 April 2027."),
    # Ali Rahman (seminar) vs Ali Kaya (landlord)
    ("w1", "whatsapp", "2026-11-24", "Ali Rahman: hey, kannst du mir die Notizen von Dienstag schicken? Brauch sie für die Fallstudie"),
    ("w2", "whatsapp", "2026-11-25", "Ali Rahman: here's the interview with the plant manager [voice note 15:02]. can you get the key quotes into the case before Friday?"),
    ("w3", "whatsapp", "2026-11-18", "Ali Kaya: Hallo, die Nebenkostenabrechnung ist da. Bitte bis Ende des Monats 84 Euro überweisen."),
    ("t4", "thread", "2026-11-26", "User: Ali Rahman is vegetarian, keep that in mind for the seminar dinner."),
    # Mistral outreach
    ("t5", "thread", "2026-10-28", "User: Reach out to Mistral about the post-training research engineer role. Find about 8 people and draft short notes."),
    ("g3", "gmail", "2026-11-12", "From: Thomas Leclerc <thomas@mistral.ai> Subject: Re: Post-training role. Thanks for reaching out! Would Tuesday work for a quick call?"),
    # Ride Finder
    ("t6", "thread", "2026-11-28", "Ride Finder chat. User: never night buses. For Sunday the later train at 18:40 is fine, the 16:10 is too early."),
    ("s1", "screen", "2026-11-28", "DB Navigator: Munich Hbf → Augsburg Hbf, Sun 30 Nov, 16:10 RE 4012 €12.90 · 18:40 RB 57120 €9.90 · 23:55 Flixbus N880 €6.99"),
    # Seminar / Lena
    ("g4", "gmail", "2026-11-21", "From: Lena Hoffmann Subject: Case report — can you send it by Friday? The seminar slot moved to Friday 14:00. Could you send the case report beforehand?"),
    ("c1", "calendar", "2026-11-28", "Event: Strategy Cases seminar. Fri 28 Nov 14:00–16:00, Room 2.41. Attendees: Lena Hoffmann, Ali Rahman."),
    # Decisions in March
    ("t7", "thread", "2026-03-12", "User: Decision: I'll skip the Siemens summer internship and do the thesis full-time instead. Tell Nina I said no on Friday."),
    ("t8", "thread", "2026-03-19", "User: We decided to move the flat search to after the thesis, no viewings before May."),
    # Preferences / promises
    ("t9", "thread", "2026-09-04", "User: Sign off emails to professors with 'Best regards, Max'. With friends just '– M'."),
    ("g5", "gmail", "2026-11-27", "To: Lena Hoffmann (sent) Subject: Re: Case report. I'll send you the final case report by Thursday evening."),
    ("w4", "whatsapp", "2026-11-29", "Mum: Denkst du an Omas Geburtstag am Sonntag? Ruf sie bitte an."),
    ("n3", "notion", "2026-11-15", "Job search tracker. Kestrel — Applied Research — interviewing. Mistral — Post-training RE — outreach sent. Fjord — ML Engineer — deadline Thursday 4 Dec."),
]

QUERIES = [
    # (query, gold ids, kind, month filter or None)
    ("When is the Kestrel interview now?", ["g2"], "exact", None),
    ("that startup I'm interviewing with, what time did they move it to", ["g2"], "paraphrase", None),
    ("which slots did the AI company offer me first", ["g1"], "paraphrase", None),
    ("what example should I use for the teamwork question", ["t2", "n1"], "paraphrase", None),
    ("my group project where I led four people", ["n1"], "paraphrase", None),
    ("Wann muss ich die Masterarbeit abgeben?", ["t3", "n2"], "crosslingual", None),
    ("thesis extension new due date", ["t3"], "exact", None),
    ("what does Ali still need from me", ["w1", "w2"], "entity", None),
    ("Ali seminar notes from Tuesday", ["w1"], "exact", None),
    ("how much do I owe the landlord for utilities", ["w3"], "crosslingual", None),
    ("Nebenkosten Betrag", ["w3"], "exact", None),
    ("is Ali Rahman a vegetarian", ["t4"], "exact", None),
    ("food restrictions for the seminar dinner", ["t4"], "paraphrase", None),
    ("the voice note with the plant manager", ["w2"], "exact", None),
    ("who replied from the French AI lab", ["g3"], "paraphrase", None),
    ("did Thomas answer about a call", ["g3"], "exact", None),
    ("how many people should the outreach target", ["t5"], "paraphrase", None),
    ("the later ride on Sunday", ["t6", "s1"], "casual", None),
    ("cheapest train to Augsburg that is not a night bus", ["s1", "t6"], "paraphrase", None),
    ("do I avoid overnight coaches", ["t6"], "paraphrase", None),
    ("when did the seminar move to", ["g4", "c1"], "exact", None),
    ("Raum für das Seminar am Freitag", ["c1"], "crosslingual", None),
    ("what did we decide in March about the internship", ["t7"], "temporal", "2026-03"),
    ("what did we decide in March about the apartment", ["t8"], "temporal", "2026-03"),
    ("decisions from March", ["t7", "t8"], "temporal", "2026-03"),
    ("how do I sign emails to my professor", ["t9"], "paraphrase", None),
    ("what did I promise Lena and by when", ["g5"], "paraphrase", None),
    ("Omas Geburtstag", ["w4"], "exact", None),
    ("remind me what mum asked", ["w4"], "crosslingual", None),
    ("which application has a deadline this week", ["n3"], "paraphrase", None),
    ("Fjord deadline", ["n3"], "exact", None),
    ("what time of day do I prefer for interviews", ["t1"], "paraphrase", None),
    ("Vorstellungsgespräche lieber nachmittags?", ["t1"], "crosslingual", None),
    ("who is my supervisor", ["n2"], "exact", None),
    ("RB 57120", ["s1"], "identifier", None),
    ("hanna@kestrel.ai", ["g1", "g2"], "identifier", None),
    ("Room 2.41", ["c1"], "identifier", None),
    ("N880", ["s1"], "identifier", None),
]

# ---- distractors: share vocabulary with the gold docs on purpose ----
NAMES = ["Jonas", "Sophie", "Lukas", "Mia", "Felix", "Emma", "Paul", "Lea", "Ben", "Anna", "Ali Demir", "Hanna Berg"]
COMPANIES = ["Aleph Alpha", "DeepL", "Celonis", "N26", "Helsing", "Black Forest Labs", "Zalando", "SAP"]
TOPICS = ["interview", "deadline", "notes", "train", "seminar", "thesis", "report", "call", "rent", "birthday"]


def distractors(n=180, seed=7):
    rnd = random.Random(seed)
    out = []
    for i in range(n):
        kind = rnd.choice(["gmail", "whatsapp", "notion", "thread", "calendar", "screen"])
        month = rnd.choice(["2026-03", "2026-05", "2026-07", "2026-09", "2026-10", "2026-11"])
        date = f"{month}-{rnd.randint(1, 28):02d}"
        name = rnd.choice(NAMES)
        co = rnd.choice(COMPANIES)
        t = rnd.choice(TOPICS)
        templates = [
            f"From: {name} <{name.split()[0].lower()}@{co.split()[0].lower()}.com> Subject: {t.title()} next week. Hi, quick note about the {t}: could we look at Tuesday or Thursday afternoon?",
            f"{name}: hey, hast du die {t} schon gesehen? Lass uns morgen kurz telefonieren.",
            f"Notion · {co} research notes. Ideas about {t}, open questions, links to papers on retrieval and agents.",
            f"User: remind me to check the {t} with {name} sometime next month.",
            f"Event: {t.title()} with {name}. {rnd.choice(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])} {rnd.randint(8, 18)}:00, online.",
            f"Newsletter from {co}: our {t} webinar, new features, and a job opening for an ML engineer in Berlin.",
            f"{name}: the {t} is done, I put it in the shared folder. Talk Friday?",
            f"DB Navigator: Munich Hbf → {rnd.choice(['Nürnberg', 'Ulm', 'Ingolstadt', 'Regensburg'])} Hbf, {rnd.randint(6, 22)}:{rnd.choice(['10', '25', '40', '55'])} €{rnd.randint(9, 45)}.90",
            f"User: decided to postpone the {t} with {co} until after the holidays.",
            f"From: careers@{co.split()[0].lower()}.com Subject: Your application. Thank you for applying. We'll get back to you about interview slots soon.",
        ]
        out.append((f"d{i}", kind, date, rnd.choice(templates)))
    return out


def corpus():
    return GOLD + distractors()

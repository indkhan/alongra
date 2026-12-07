"""Synthetic accuracy check for identity.resolve(). NOT real data: a stand-in corpus with
deliberate traps (repeated subjects, same first names, recurring events, newsletters) and an
OCR noise model (character swaps, lost umlauts, merged words). Reports, per source, how often
the resolver is sure, and how often a sure answer is wrong.
Run: python identity_sim.py [--seed 1]
"""
import random, sys, json
from identity import Index, resolve

seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 1
rng = random.Random(seed)
FIRST = ["Lena", "Jonas", "Mia", "Paul", "Lea", "Lukas", "Anna", "Felix", "Sara", "Tim", "Jana", "Max"]
LAST = ["Weber", "Müller", "Schäfer", "Koch", "Becker", "Wagner", "Hoffmann", "Schulz"]
TOPIC = ["Projektbericht", "deadline", "Abgabe", "slides", "Mietvertrag", "Klausur", "Übung 3", "Praktikum",
         "visa appointment", "Rechnung", "Termin", "lab meeting", "Stipendium", "thesis draft", "Wohnung"]
FILL = ("ich habe die unterlagen angehängt bitte schau kurz drüber wir sehen uns morgen um zehn im büro "
        "thanks for the update i will send the revised version by friday let me know if the room works "
        "die frist endet am freitag kannst du mir die folien schicken das treffen ist verschoben").split()

def sentence(k):
    return " ".join(rng.choice(FILL) for _ in range(k))

items = {}
for i in range(400):   # gmail threads, many share subjects
    subj = rng.choice(["", "Re: ", "Fwd: ", "AW: "]) + rng.choice(TOPIC) + rng.choice(["", " " + rng.choice(LAST), " #" + str(rng.randint(1, 40))])
    items[f"g{i}"] = {"kind": "gmail", "title": subj, "text": sentence(rng.randint(25, 120)) + f" {rng.choice(FIRST)} {rng.randint(100,999)}"}
SHORT = ["ok", "danke", "ja", "nein", "bis gleich", "haha", "passt", "klar", "gute nacht", "bin da", "wo bist du", "sorry", "alles gut", "super danke"]
def chat_text():
    # half the chats are mostly short replies that many chats share
    if rng.random() < 0.5:
        return " ".join(rng.choice(SHORT) for _ in range(rng.randint(3, 15))) + " " + sentence(rng.randint(0, 6))
    return " ".join(sentence(rng.randint(4, 14)) for _ in range(rng.randint(3, 12)))
def chat_name():
    name = rng.choice(FIRST) + ("" if rng.random() < 0.5 else " " + rng.choice(LAST)[0] + ".")
    if rng.random() < 0.15:
        name = rng.choice(["Uni Gruppe", "WG", "Familie", "Lab"]) + (" " + str(rng.randint(1, 3)) if rng.random() < 0.5 else "")
    return name
for i in range(120):   # whatsapp chats: names repeat on purpose
    items[f"w{i}"] = {"kind": "whatsapp", "title": chat_name(), "text": chat_text()}
for i in range(200):   # calendar events: recurring titles, times distinguish
    items[f"c{i}"] = {"kind": "gcal", "title": rng.choice(["Lab meeting", "Sprechstunde", "Vorlesung ML", "Call " + rng.choice(FIRST), "Zahnarzt", "Übung"]),
                      "when": rng.randint(0, 30) * 86400 + rng.randint(8, 19) * 3600, "text": sentence(rng.randint(0, 12))}
for i in range(150):   # notion pages
    items[f"n{i}"] = {"kind": "notion", "title": rng.choice(TOPIC).title() + " " + rng.choice(["notes", "plan", "Ideen", "log", ""]) + (" " + str(rng.randint(1, 9)) if rng.random() < 0.3 else ""),
                      "text": sentence(rng.randint(30, 200))}
# 20% of mail threads quote another thread in full (reply chains, forwards)
gm = [r for r in items if r.startswith("g")]
for r in gm:
    if rng.random() < 0.2:
        items[r]["text"] += " " + items[rng.choice(gm)]["text"]
# items that exist on screen but NOT in the index (unsynced chat, a mail from another account, a new page)
ghosts = {}
for i in range(100):
    k = rng.choice(["gmail", "whatsapp", "notion"])
    if k == "gmail":
        ghosts[f"x{i}"] = {"kind": k, "title": rng.choice(["", "Re: "]) + rng.choice(TOPIC), "text": sentence(rng.randint(25, 120))}
    elif k == "whatsapp":
        ghosts[f"x{i}"] = {"kind": k, "title": chat_name(), "text": chat_text()}
    else:
        ghosts[f"x{i}"] = {"kind": k, "title": rng.choice(TOPIC).title() + " notes", "text": sentence(rng.randint(30, 200))}
idx = Index(items)

def ocr_noise(s, p=0.03):
    out = []
    for ch in s:
        r = rng.random()
        if ch in "äöüÄÖÜ" and r < 0.3: out.append({"ä": "a", "ö": "o", "ü": "u", "Ä": "A", "Ö": "O", "Ü": "U"}[ch]); continue
        if r < p: out.append(rng.choice("rnmil1oce")); continue
        if r < p * 1.3 and ch == " ": continue
        out.append(ch)
    return "".join(out)

def visible_slice(text, words=40):
    w = text.split()
    if len(w) <= words: return text
    st = rng.randint(0, len(w) - words)
    return " ".join(w[st:st + words])

CHROME = "Inbox Starred Snoozed Sent Drafts More Compose Search mail Reply Forward Chats Status Search or start a new chat"

def trial(ref, mode, lag=False):
    it = items.get(ref) or ghosts[ref]
    kind = it["kind"]
    title = it["title"]
    text = visible_slice(it["text"]) + " " + CHROME
    if lag:   # connector lag: half of what is on screen arrived after the last sync
        text = visible_slice(it["text"], 20) + " " + sentence(20) + " " + CHROME
    if mode == "ocr":
        title, text = ocr_noise(title), ocr_noise(text)
    if mode == "title_only":
        text = None
    if kind == "gcal":
        return resolve(idx, title=title, screen_text=text, kind=kind, when=it["when"] + rng.randint(-600, 600))
    return resolve(idx, title=title, screen_text=text, kind=kind)

res = {}
for kind in ("gmail", "whatsapp", "gcal", "notion"):
    refs = [r for r, it in items.items() if it["kind"] == kind]
    for mode in ("uia", "ocr", "title_only"):
        sure = wrong = likely = likely_right = 0
        for ref in refs:
            out = trial(ref, mode)
            if out["ref"] is not None:
                sure += 1
                wrong += out["ref"] != ref
            elif out["level"] == "likely":
                likely += 1; likely_right += out["hint"] == ref
        res[f"{kind}/{mode}"] = {"n": len(refs), "sure_pct": round(100 * sure / len(refs), 1),
                                 "wrong_when_sure_pct": round(100 * wrong / max(1, sure), 2),
                                 "likely_pct": round(100 * likely / len(refs), 1),
                                 "likely_hint_right_pct": round(100 * likely_right / max(1, likely), 1)}
for mode in ("uia", "ocr"):
    false = 0
    for ref in ghosts:
        out = trial(ref, mode)
        false += out["ref"] is not None
    res[f"absent_item/{mode}"] = {"n": len(ghosts), "false_sure_pct": round(100 * false / len(ghosts), 1)}
for kind in ("gmail", "whatsapp"):
    refs = [r for r, it in items.items() if it["kind"] == kind]
    sure = wrong = 0
    for ref in refs:
        out = trial(ref, "ocr", lag=True)
        if out["ref"] is not None:
            sure += 1; wrong += out["ref"] != ref
    res[f"{kind}/ocr+connector_lag"] = {"n": len(refs), "sure_pct": round(100 * sure / len(refs), 1),
                                         "wrong_when_sure_pct": round(100 * wrong / max(1, sure), 2)}
print(json.dumps(res))

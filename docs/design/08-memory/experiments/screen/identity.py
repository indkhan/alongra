"""Turn what is on screen into an exact item, or say "unsure".

Order of evidence, strongest first:
  1. An id in the URL (Gmail view token, Calendar eid, Notion page id, Outlook item id).
  2. A content fingerprint: visible text shingles looked up in the items the connectors hold.
  3. A name or title match (window title, chat header, event title + time), with a margin rule.
Code returns {ref, confidence, how}. Below the bar it returns ref=None and the offer stays general.
"""
import base64, re, difflib, unicodedata
from urllib.parse import urlsplit, parse_qs, unquote
import gmail_token

HEX32 = re.compile(r"([0-9a-f]{32})(?:$|[?#])")

def _b64url(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4)).decode("utf-8", "replace")

def ids_from_url(url):
    """Exact ids carried by the URL. Returns dict or None."""
    if not url:
        return None
    u = url if "://" in url else "https://" + url
    sp = urlsplit(u)
    host = sp.hostname or ""
    if host == "mail.google.com" and sp.fragment:
        tok = unquote(sp.fragment).split("/")[-1].split("?")[0]
        if re.fullmatch(r"[0-9a-f]{16}", tok):
            return {"source": "gmail", "thread_hex": tok, "how": "legacy hex id"}
        if re.fullmatch(r"[BCDFGHJKLMNPQRSTVWXZbcdfghjklmnpqrstvwxz]{20,}", tok):
            d = gmail_token.decode(tok)
            if d["api_id_hex"]:
                return {"source": "gmail", "thread_hex": d["api_id_hex"], "how": "view token decoded"}
            return {"source": "gmail", "thread_hex": None, "how": "self-sent token, no API id"}
        return None  # list views (#inbox, #search/...)
    if host == "calendar.google.com":
        eid = parse_qs(sp.query).get("eid", [None])[0]
        m = re.search(r"/r/eventedit/([A-Za-z0-9_-]+)", sp.path)
        eid = eid or (m.group(1) if m else None)
        if eid:
            ev, _, cal = _b64url(eid).partition(" ")
            return {"source": "gcal", "event_id": ev, "calendar": cal, "how": "eid decoded"}
        return None
    if host.endswith("notion.so") or host.endswith("notion.site"):
        m = HEX32.search(sp.path.replace("-", "") + ("?" if sp.query else ""))
        if m:
            return {"source": "notion", "page_id": m.group(1), "how": "page id in path"}
    if host in ("outlook.live.com", "outlook.office.com", "outlook.office365.com"):
        m = re.search(r"/id/([^/?#]+)", sp.path)
        if m:
            return {"source": "outlook", "item_id": unquote(m.group(1)), "how": "item id in path"}
    if sp.path.lower().endswith(".pdf"):
        return {"source": "pdf", "url": u, "how": "document URL (hash the bytes to match attachments)"}
    return None

# ---------- text matching ----------
def norm(s):
    s = unicodedata.normalize("NFKD", s.lower())
    s = s.replace("ß", "ss")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", re.sub(r"[^\w@.# ]", " ", s)).strip()

def shingles(text, n=3):
    w = norm(text).split()
    return {" ".join(w[i:i + n]) for i in range(max(0, len(w) - n + 1))}

class Index:
    """Stand-in for the FTS index alongra already has: item -> shingles."""
    def __init__(self, items):  # items: {ref: {"kind","title","text","when"}}
        self.items = items
        self.post = {}
        for ref, it in items.items():
            for sh in shingles(it.get("text", "")):
                self.post.setdefault(sh, set()).add(ref)

    def by_content(self, screen_text, kind=None, min_hits=5):
        q = shingles(screen_text)
        hits, informative = {}, 0
        for sh in q:
            refs = self.post.get(sh, ())
            if len(refs) > 20:      # boilerplate shared by many items carries no identity
                continue
            informative += 1        # unknown shingles count too: text we have never seen
            for r in refs:
                if kind and self.items[r]["kind"] != kind:
                    continue
                hits[r] = hits.get(r, 0) + 1
        ranked = sorted(hits.items(), key=lambda x: -x[1])
        if not ranked or ranked[0][1] < min_hits:
            return None
        top, n1 = ranked[0]
        n2 = ranked[1][1] if len(ranked) > 1 else 0
        coverage = n1 / max(1, informative)          # share of what is on screen that this item explains
        separation = (n1 - n2) / n1
        conf = round(min(0.99, coverage * 1.6) * (0.5 + 0.5 * separation), 3)
        return {"ref": top, "confidence": conf, "coverage": round(coverage, 3),
                "how": f"content: {n1}/{informative} shingles, runner-up {n2}"}

    def by_title(self, title, kind=None, when=None, window_s=None):
        t = norm(title)
        scored = []
        for ref, it in self.items.items():
            if kind and it["kind"] != kind:
                continue
            if when is not None and window_s and abs(it.get("when", 0) - when) > window_s:
                continue
            s = difflib.SequenceMatcher(None, t, norm(it["title"])).ratio()
            scored.append((s, ref))
        scored.sort(reverse=True)
        if not scored:
            return None
        s1, top = scored[0]
        s2 = scored[1][0] if len(scored) > 1 else 0
        return {"ref": top, "score": round(s1, 3), "margin": round(s1 - s2, 3), "how": "title"}

SURE = 0.9

def resolve(index, url=None, title=None, screen_text=None, kind=None, when=None):
    """The one entry point. Returns {ref|None, confidence, level, how}.
    level: sure (use it), likely (a hint for retrieval, never claimed), unsure."""
    ids = ids_from_url(url)
    if ids and any(ids.get(k) for k in ("thread_hex", "event_id", "page_id", "item_id")):
        return {"ref": ids, "confidence": 1.0, "how": ids["how"]}
    c = index.by_content(screen_text, kind) if screen_text else None
    t = index.by_title(title, kind, when, 3600) if title else None
    if c and t and c["ref"] == t["ref"] and c["coverage"] >= 0.2 and t["score"] >= 0.8:
        return {"ref": c["ref"], "confidence": max(c["confidence"], 0.95), "level": "sure", "how": "content + title agree"}
    if c and c["confidence"] >= SURE:
        return {**c, "level": "sure"}
    # A title alone is sure only when time also pins it (calendar) and nothing on screen contradicts it.
    if t and when is not None and t["score"] >= 0.92 and t["margin"] >= 0.08 and not c:
        return {"ref": t["ref"], "confidence": 0.92, "level": "sure", "how": "title + time, clear margin"}
    best = c if c and (not t or c["confidence"] >= t["score"] * 0.8) else t
    if best and (best.get("confidence") or best.get("score", 0) * 0.8) >= 0.6:
        return {"ref": None, "hint": best["ref"], "confidence": best.get("confidence", round(best.get("score", 0) * 0.8, 3)),
                "level": "likely", "how": "likely: use as a retrieval hint, never name it to the owner"}
    return {"ref": None, "confidence": 0.0, "level": "unsure", "how": "unsure: keep the offer general"}

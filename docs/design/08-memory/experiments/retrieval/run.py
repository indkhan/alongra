"""Compare retrieval lanes on the synthetic alongra corpus.

Lanes: FTS5 words (BM25), FTS5 trigram, dense embeddings (local, multilingual), hybrid RRF,
hybrid + time filter, hybrid + time + cross-encoder rerank.

Run: python run.py [embedding-model]
"""

import re
import sqlite3
import sys
import time
from collections import defaultdict

import numpy as np
from fastembed import TextEmbedding
from fastembed.rerank.cross_encoder import TextCrossEncoder

from corpus import QUERIES, corpus

EMB_MODEL = sys.argv[1] if len(sys.argv) > 1 else "intfloat/multilingual-e5-large"
RERANK_MODEL = "BAAI/bge-reranker-v2-m3-int8"
STOP = set("the a an of to in on at for is are was what which who how do did does i me my we our and or by with from that this it be when where".split())
K = 60  # RRF constant

docs = corpus()
ids = [d[0] for d in docs]
text = {d[0]: d[3] for d in docs}
date = {d[0]: d[2] for d in docs}

db = sqlite3.connect(":memory:")
db.execute("create virtual table w using fts5(id unindexed, body, tokenize='unicode61 remove_diacritics 2')")
db.execute("create virtual table g using fts5(id unindexed, body, tokenize='trigram')")
for i, _, _, body in docs:
    db.execute("insert into w values (?,?)", (i, body))
    db.execute("insert into g values (?,?)", (i, body))


def toks(q):
    return [t for t in re.findall(r"\w+", q.lower()) if t not in STOP]


def fts_words(q, n=50):
    t = toks(q)
    if not t:
        return []
    m = " OR ".join(f'"{x}"' for x in t)
    return [r[0] for r in db.execute("select id from w where w match ? order by bm25(w) limit ?", (m, n))]


def fts_trigram(q, n=50):
    t = [x for x in toks(q) if len(x) >= 3]
    if not t:
        return []
    m = " OR ".join(f'"{x}"' for x in t)
    return [r[0] for r in db.execute("select id from g where g match ? order by bm25(g) limit ?", (m, n))]


t0 = time.time()
emb = TextEmbedding(EMB_MODEL)
e5 = "e5" in EMB_MODEL
P = np.array(list(emb.embed([("passage: " if e5 else "") + text[i] for i in ids])))
P /= np.linalg.norm(P, axis=1, keepdims=True)
print(f"embedded {len(ids)} docs with {EMB_MODEL} in {time.time() - t0:.1f}s")


def dense(q, n=50):
    v = np.array(list(emb.embed([("query: " if e5 else "") + q])))[0]
    v /= np.linalg.norm(v)
    s = P @ v
    return [ids[j] for j in np.argsort(-s)[:n]]


def rrf(*lists, n=50, w=None):
    sc = defaultdict(float)
    for li, L in enumerate(lists):
        for r, i in enumerate(L):
            sc[i] += (w[li] if w else 1) / (K + r + 1)
    return [i for i, _ in sorted(sc.items(), key=lambda x: -x[1])][:n]


def time_filter(L, month):
    if not month:
        return L
    inside = [i for i in L if date[i].startswith(month)]
    return inside + [i for i in L if i not in inside]


reranker = TextCrossEncoder(RERANK_MODEL)


def rerank(q, L, n=30):
    head = L[:n]
    s = list(reranker.rerank(q, [text[i] for i in head]))
    return [i for i, _ in sorted(zip(head, s), key=lambda x: -x[1])] + L[n:]


lanes = {
    "fts_words": lambda q, m: fts_words(q),
    "fts_trigram": lambda q, m: fts_trigram(q),
    "fts_both": lambda q, m: rrf(fts_words(q), fts_trigram(q)),
    "dense": lambda q, m: dense(q),
    "hybrid": lambda q, m: rrf(fts_words(q), fts_trigram(q), dense(q)),
    "hybrid+time": lambda q, m: time_filter(rrf(fts_words(q), fts_trigram(q), dense(q)), m),
    "hybrid+time+rerank": lambda q, m: rerank(q, time_filter(rrf(fts_words(q), fts_trigram(q), dense(q)), m)),
    "dense+rerank": lambda q, m: rerank(q, dense(q)),
    "weighted_hybrid": lambda q, m: time_filter(rrf(fts_words(q), fts_trigram(q), dense(q), w=[0.5, 0.5, 2.0]), m),
    "weighted+rerank": lambda q, m: rerank(q, time_filter(rrf(fts_words(q), fts_trigram(q), dense(q), w=[0.5, 0.5, 2.0]), m)),
}


def score(L, gold):
    hit3 = any(g in L[:3] for g in gold)
    all5 = all(g in L[:5] for g in gold)
    rr = 0.0
    for r, i in enumerate(L[:10]):
        if i in gold:
            rr = 1 / (r + 1)
            break
    return hit3, all5, rr


res = {name: defaultdict(list) for name in lanes}
misses = defaultdict(list)
for q, gold, kind, month in QUERIES:
    for name, f in lanes.items():
        L = f(q, month)
        h, a, rr = score(L, gold)
        res[name][kind].append((h, a, rr))
        res[name]["ALL"].append((h, a, rr))
        if not h and name in ("hybrid+time+rerank", "dense+rerank"):
            misses[name].append((q, gold, L[:3]))

kinds = ["ALL"] + sorted({k for _, _, k, _ in QUERIES})
print(f"\n{len(QUERIES)} queries, {len(docs)} docs. hit@3 / all-gold@5 / MRR@10\n")
print(f"{'lane':22}" + "".join(f"{k:>16}" for k in kinds))
for name in lanes:
    row = f"{name:22}"
    for k in kinds:
        v = res[name][k]
        h = sum(x[0] for x in v) / len(v)
        a = sum(x[1] for x in v) / len(v)
        m = sum(x[2] for x in v) / len(v)
        row += f"{h:5.0%}/{a:4.0%}/{m:4.2f}".rjust(16)
    print(row)

for name in ("hybrid+time+rerank", "dense+rerank"):
    print(f"\nMisses ({name}):")
    for q, gold, top in misses[name]:
        print(f"  {q!r}: wanted {gold}, got {top}")

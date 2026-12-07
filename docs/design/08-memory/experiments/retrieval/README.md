# Retrieval experiment (2026-12-07)

Tests the council's biggest bet: hybrid retrieval instead of text-only search.

- **Corpus** ([corpus.py](corpus.py)): 23 alongra-style documents (thread, Gmail, Notion, WhatsApp, Calendar, screen; English and German; two people called Ali; a stale Notion deadline and its newer correction; March decisions) plus 180 distractors that share vocabulary on purpose. 38 queries in 7 kinds.
- **Lanes** ([run.py](run.py)): SQLite FTS5 words (BM25), FTS5 trigram, dense embeddings (`intfloat/multilingual-e5-large`, local; a lower bound for the cloud embeddings the council chose), reciprocal-rank fusion (equal and weighted), a month filter, and a cross-encoder reranker (`BAAI/bge-reranker-v2-m3`, int8).
- **Metrics**: hit@3 (a gold document in the top 3), all-gold@5, MRR@10. Full output: [results-e5-large.txt](results-e5-large.txt).

## Results (hit@3)

| Lane | All | Cross-lingual | Entity | Identifier | Paraphrase | Temporal |
|---|---|---|---|---|---|---|
| Text only (FTS words + trigram) | **68 %** | 20 % | 0 % | 100 % | 77 % | 33 % |
| Dense only | 92 % | 80 % | 100 % | **75 %** | 100 % | 100 % |
| Hybrid, equal-weight RRF | 79 % | 40 % | 0 % | 100 % | 85 % | 100 % |
| Hybrid, weighted RRF (dense ×4) | 89 % | 60 % | 0 % | 100 % | 100 % | 100 % |
| **Hybrid + rerank** | **97 %** (MRR 0.96) | 80 % | 100 % | 100 % | 100 % | 100 % |
| Dense + rerank | 97 % (MRR 0.93) | 80 % | 100 % | 100 % | 100 % | 100 % |

## What it means for the design

1. **The old "no embeddings in v1" plan would have failed.** Text-only search found the right item in the top 3 only 68 % of the time. It failed on every German↔English question but one, and on "what does Ali still need from me" (0 %).
2. **Text search is still needed.** Dense search alone missed exact identifiers (train numbers, room numbers) that FTS always found.
3. **Naive fusion hurts.** Equal-weight RRF (79 %) was *worse* than dense alone (92 %), because noisy keyword hits push good semantic hits down. Fusion must be weighted, and **the reranker is not optional**: it lifts hybrid to 97 % and gives the best ranking (MRR 0.96).
4. **The entity lane is needed.** The only remaining miss is "remind me what mum asked" against a German message from "Mum": an alias/identity lookup fixes this; text and vectors don't.
5. **"All gold in top 5" stays low** for two-part answers (Ali's two requests, the ride rule + the timetable). Answers that need several pieces should expand from the top hit along entity and thread links, as the design's graph lane does.
6. **The month filter showed no gain here** because dense search already placed the March decisions; this corpus has too few March items to test it. Keep it, and test it on alongra-bench at scale.

Caveats: a small synthetic corpus (203 documents), one local embedding model, one reranker. The real decision on providers comes from alongra-bench with cloud models.

## Run it

```
python -m venv .venv && .venv/Scripts/pip install fastembed
.venv/Scripts/python run.py intfloat/multilingual-e5-large
```

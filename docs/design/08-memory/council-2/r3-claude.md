# Round 3 · Claude (chair)

| # | Pick | Reason |
|---|---|---|
| B1 | **a** | "you accepted" is worded differently in the Used line than "you said"; keep it its own grade. |
| B2 | **a** | Exact as-of quotes forever is the whole point of "what did we decide in March". Disk is cheap. |
| B3 | **a** | Theft protection for the owner at small cost; fall back to (b) only if our latency targets fail. |
| B4 | **b** | A wrong merge leaks one person's context into another's drafts; soft matches are still used as recall hints. |
| B5 | **b** | Salient people deserve pages; one-off mentions are noise. |
| B6 | **a** | Two edits are too few to make a rule; style is safe to learn automatically. |
| B7 | **c** | Recall upgrade with no downside under rule 5. |
| B8 | **b** | Known contacts' voice notes are high value (UC2); strangers' are noise. |
| B9 | **b** | 7 days is too short for slow facts; never decaying lets stale observations pile up. |
| B10 | **a** | One user who wants everything kept; a setting adds nothing. |
| B11 | **b** | "I'm vegetarian" said to Ride Finder should reach everyone; Crew rules stay with the Crew member. |
| B12 | **a** | Full-history sync needs reliable delta APIs; size is no constraint. |
| B13 | **b** | Useful for people who want it, never in the way. |

**B14.** Add to the agreed list: (1) the eval harness gates every memory change (BEAM 10M, LongMemEval, LoCoMo, alongra-bench, forget-leak and poisoning tests); (2) a feasibility check that WhatsApp Web can deliver a full text history, since "full local copy" depends on it.

**Worries**
1. Observed-fact precision: the ≥ 97% bar must be measured on real data before observed facts appear in Used lines.
2. Build order: the design is big; the first usable slice (thread + commitments + beliefs + hybrid recall + Used line) must ship before sleep-time and pages.
3. Cost of full-history extraction across years of mail; it needs batching and the cheapest model that meets the precision bar.

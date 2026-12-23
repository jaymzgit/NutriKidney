# Retrieval Recall@5 — test split, 2026-12-23

Test-split SHA-256: `2975e32e92138265578e9aa94b2ea40c4e5747cb3589cff80b68119dd0e6591a`

| Mode | n | Recall@1 | Recall@5 | MRR | p50 ms | p95 ms |
|---|---|---|---|---|---|---|
| bm25 | 40 | 0.725 | 0.875 | 0.772 | 190 | 279 |
| dense | 40 | 0.650 | 0.850 | 0.726 | 245 | 285 |
| hybrid | 40 | 0.725 | 0.875 | 0.787 | 242 | 294 |
| hybrid+rerank | 40 | 0.800 | 0.875 | 0.838 | 952 | 1608 |

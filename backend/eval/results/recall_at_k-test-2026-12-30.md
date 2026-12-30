# Retrieval Recall@5 — test split, 2026-12-30

Test-split SHA-256: `2975e32e92138265578e9aa94b2ea40c4e5747cb3589cff80b68119dd0e6591a`

| Mode | n | Recall@1 | Recall@5 | MRR | p50 ms | p95 ms |
|---|---|---|---|---|---|---|
| bm25 | 40 | 0.800 | 0.975 | 0.860 | 0 | 0 |
| dense | 40 | 0.875 | 0.950 | 0.908 | 111 | 160 |
| hybrid | 40 | 0.800 | 0.975 | 0.867 | 112 | 139 |
| hybrid+rerank | 40 | 0.925 | 1.000 | 0.955 | 685 | 954 |

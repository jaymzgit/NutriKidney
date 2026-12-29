# Load test

Everything runs on one computer. Supabase, its sign-in keys and the LLM are stubs (`stub.py`), so no real service is contacted and no `.env` is read. The API code, token checks, search models and food detector are real.

```bash
backend/loadtest/run.sh                          # 1, 2 and 3 replicas, then the replica checks
backend/loadtest/run.sh /path/to/older/backend   # also measures an older version first
```

## Setup of the run on 2026-12-29

- Laptop: AMD Ryzen 7 5800H (8 cores, 16 threads), 15 GB RAM, Linux, Docker 29.
- Each replica is pinned to 4 threads (2 cores) with 2 GB RAM. nginx, Redis and the stub share the last 4 threads.
- 32 clients, each sending the next request as soon as the last one is answered, 15 seconds per row.
- Delays in the stub: 20 ms per database call, 500 ms per LLM answer.
- "Before" is the backend from before this work, run in the same image: the earlier `nutrikidney-api` build plus the `redis` package. A fresh build stopped at the model download because Hugging Face answered 429 (too many requests).

## 32 clients at once

| Scenario | Version | Requests/s | p50 ms | p95 ms | Errors | DB calls | LLM calls |
|---|---|---|---|---|---|---|---|
| meals list | before, 1 replica | 27.6 | 1155 | 1199 | 0/446 | 446 | 0 |
| chat, 20 common questions | before, 1 replica | 2.7 | 11014 | 13882 | 0/64 | 128 | 64 |
| chat, every question new | before, 1 replica | 2.6 | 10915 | 13830 | 0/64 | 128 | 64 |
| scan a photo | before, 1 replica | 9.0 | 3471 | 3876 | 0/165 | 0 | 0 |
| meals list | after, 1 replica | 237.0 | 104 | 319 | 0/3572 | 3572 | 0 |
| chat, 20 common questions | after, 1 replica | 427.6 | 48 | 233 | 0/6433 | 0 | 0 |
| chat, every question new | after, 1 replica | 2.4 | 11922 | 15189 | 0/60 | 61 | 60 |
| scan a photo | after, 1 replica | 16.1 | 1977 | 2037 | 0/272 | 0 | 0 |
| meals list | after, 2 replicas | 248.9 | 43 | 565 | 0/3757 | 3757 | 0 |
| chat, 20 common questions | after, 2 replicas | 482.9 | 42 | 203 | 0/7262 | 0 | 0 |
| chat, every question new | after, 2 replicas | 3.7 | 8128 | 9535 | 0/65 | 66 | 65 |
| scan a photo | after, 2 replicas | 20.5 | 1568 | 1886 | 0/333 | 0 | 0 |
| meals list | after, 3 replicas | 264.8 | 43 | 496 | 0/3996 | 3996 | 0 |
| chat, 20 common questions | after, 3 replicas | 418.4 | 49 | 233 | 0/6296 | 0 | 0 |
| chat, every question new | after, 3 replicas | 2.9 | 10241 | 12381 | 0/64 | 67 | 64 |
| scan a photo | after, 3 replicas | 23.8 | 1307 | 1594 | 0/385 | 0 | 0 |

## One client

This is closer to what a patient feels when the server is quiet.

| Scenario | Version | Requests/s | p50 ms | p95 ms | Errors | DB calls | LLM calls |
|---|---|---|---|---|---|---|---|
| meals list | before, 1 replica | 25.7 | 37 | 56 | 0/386 | 386 | 0 |
| chat, 20 common questions | before, 1 replica | 0.5 | 1754 | 2212 | 0/9 | 18 | 9 |
| chat, every question new | before, 1 replica | 0.5 | 1840 | 2033 | 0/9 | 18 | 9 |
| scan a photo | before, 1 replica | 8.9 | 110 | 131 | 0/134 | 0 | 0 |
| meals list | after, 1 replica | 36.5 | 27 | 29 | 0/547 | 547 | 0 |
| chat, 20 common questions | after, 1 replica | 1.1 | 923 | 1052 | 0/17 | 17 | 17 |
| chat, every question new | after, 1 replica | 1.1 | 905 | 945 | 0/17 | 17 | 17 |
| scan a photo | after, 1 replica | 12.8 | 77 | 86 | 0/193 | 0 | 0 |

## What the numbers say

- **Meals list: 27.6 to 237 requests a second** on one replica. The old code opened a new Supabase client for every request and blocked the server while waiting. The mobile app reads meals straight from Supabase, so it does not use this route today.
- **Repeated questions: 2.7 to 428 a second**, because they come from the cache and skip the search and the LLM. The row shows a full cache. Real users repeat themselves less, so expect less.
- **New questions: no higher throughput** (2.6 before, 2.4 after). Reranking the search results uses all the CPU of the replica. A single new question did get faster, 1.8 s to 0.9 s, because the models no longer start more threads than the container has CPUs.
- **Photo scans: 9.0 to 16.1 a second**, from running the detector on 2 threads. The output is identical.
- **More replicas help the CPU-heavy work, but not in proportion.** Scans went 16.1, 20.5, 23.8. New questions went 2.4, 3.7, 2.9. The replicas share one laptop's memory and power budget, and the new-question rows hold only about 60 requests each, so 2.9 against 3.7 is not a reliable difference. The two fast rows barely move after the first replica. The likely limit there is the Python load generator and stub, which was not measured separately.

If new questions need to scale, the choices are more CPU, or fewer candidates for the reranker (`RAG_CANDIDATES`), which has to be checked with `eval/run_eval.py` first.

## Replica checks

`check.py` ran against 2 replicas and passed:

- Rate limit of 20 an hour, 40 calls at the same moment: exactly 20 answered and 20 refused, by both replicas together.
- An import job started on one replica was readable from both.
- With Redis stopped, all 10 chat requests were still answered.

## Not covered

- The real Supabase, LLM and hosting. Their delays and quotas are different, and the free LLM quota runs out long before these rates.
- Memory over many hours, slow phone networks, and HTTPS.

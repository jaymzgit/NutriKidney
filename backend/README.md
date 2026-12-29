# NutriKidney backend

FastAPI service. Setup and deployment are in the [main README](../README.md). This file covers the parts the app and the host need to know about.

## Recipe import in the background

`POST /recipes/import` waits for someone else's website, up to 25 seconds. The two routes below do the same work without holding the request open. The old route still works and is unchanged.

Both need `Authorization: Bearer <Supabase access token>`.

### 1. Start: `POST /recipes/import/jobs`

```json
{ "url": "https://example.com/mee-goreng" }
```

Answer, `202 Accepted`:

```json
{ "job_id": "0f3c5a…32 hex characters", "status": "queued", "result": null, "error": null }
```

| Status | Meaning | What the app should do |
|---|---|---|
| 401 | Not signed in, or the token expired | Same as every other route |
| 422 | `url` missing, shorter than 8 or longer than 2000 characters | Show the message under the field |
| 429 | Hourly limit reached (20, shared with chat) | Ask the user to try later |
| 503 | This server already has 16 imports waiting (`Retry-After: 10`) | Offer Retry |

### 2. Poll: `GET /recipes/import/jobs/{job_id}`

Poll about once a second. Polling does not count toward the hourly limit. The answer is always `200` while the job is known. `status` is one of:

| `status` | `result` | `error` |
|---|---|---|
| `queued` | `null` | `null` |
| `running` | `null` | `null` |
| `done` | the recipe, exactly what `POST /recipes/import` returns | `null` |
| `error` | `null` | `{ "status": number, "detail": string }` |

Done:

```json
{
  "job_id": "0f3c5a…",
  "status": "done",
  "result": {
    "title": "Mee Goreng Mamak",
    "url": "https://example.com/mee-goreng",
    "servings": "4 servings",
    "ingredients": ["200 g yellow noodles", "1 tsp salt"],
    "steps": ["Boil the potato.", "Fry everything."],
    "nutrition": {
      "calories": 520, "sodium_mg": 1200, "protein_g": 18, "carbs_g": null, "fat_g": null,
      "potassium_mg": null, "phosphorus_mg": null
    },
    "flags": [{ "nutrient": "sodium", "ingredient": "1 tsp salt", "tip": "Use herbs, lemon or our salt-free blend instead; halve sauces." }]
  },
  "error": null
}
```

Failed (`error.status` is what the old route would have answered: 400 address not allowed or not found, 413 page too large, 422 no recipe on the page, 502 website failed or too slow; 500 and 504 are ours):

```json
{ "job_id": "0f3c5a…", "status": "error", "result": null,
  "error": { "status": 422, "detail": "No recipe found on that page. Try the recipe's own page." } }
```

`404` means the job is unknown, expired, or belongs to someone else. Start a new one.

There is no cancel route. To cancel, stop polling: the job ends by itself within 25 seconds of starting.

### What this does not promise

It is not a durable queue.

- The server that accepted the job does the work. If it restarts, the job is lost and the poll answers `error` with status 504 once the job is 3 minutes old.
- Results are kept for 15 minutes.
- Without `REDIS_URL`, only the process that accepted the job knows about it. Run one process, or set `REDIS_URL`.
- If Redis goes down while a job is running, the poll may answer 404.

Chat and photo scans stay as ordinary requests. A scan takes well under a second, and a chat job would mean storing the user's health question in the shared cache.

## Cache, rate limit and Redis

`cache.py` uses Redis when `REDIS_URL` is set and process memory when it is not. If Redis fails, requests carry on with process memory and Redis is tried again after 10 seconds. During that time each replica counts the rate limit on its own.

| Stored | Kept for | Key is an HMAC of |
|---|---|---|
| Chat answers, only when the request has no history | 1 hour | question, CKD stage, provider, model, prompt version, knowledge base version |
| Search results for chat | 1 hour | question, search settings, knowledge base version |
| Rate limit counters | 1 hour | user id |
| Import jobs | 15 minutes | job id |

Keys never contain the question or the user id. The stored answers are readable to anyone who can read Redis, so keep it on a private network or use `rediss://` with a password.

The safety rules in `rag/guardrails.py` run on every message before the cache. Refusals, emergency replies and answers from the backup LLM are never stored.

After `python -m rag.ingest` or `rag.ingest_foods`, every server notices the new knowledge base within 60 seconds and stops using the old answers. A manual `UPDATE` on `kb_chunks` in SQL is not noticed: restart the servers.

### Run Redis on your computer

Needs Docker. Redis is optional: the backend works without it.

```bash
docker run -d --name nutrikidney-redis -p 127.0.0.1:6379:6379 redis:7-alpine   # first time only
docker start nutrikidney-redis                                                # after a restart
docker exec nutrikidney-redis redis-cli ping                                  # answers PONG
```

Add `REDIS_URL=redis://localhost:6379/0` to the `.env` file in the repo root and restart the backend. `http://localhost:8000/health` then shows `"cache":"redis"`. Remove the line to go back to process memory.

On a cloud host, use a hosted Redis and set its `rediss://` address as the `REDIS_URL` secret.

## More than one server

```bash
cd backend
docker compose --profile scale up --build redis api-replica lb   # http://localhost:8080
```

This starts Redis and two replicas behind nginx. Add `--scale api-replica=4` for more. Measured numbers are in [`loadtest/README.md`](loadtest/README.md).

## Limits

| What | Limit | Answer |
|---|---|---|
| Photo upload | 15 MB, 64 megapixels | 413 |
| Any other request body | 1 MB | 413 |
| `GET /logs/meals` | `limit` 1 to 500 (default 200), `offset` | 422 outside the range |
| Chat, imports and `/rag/query` | 20 an hour per user (`CHAT_RATE_LIMIT`) | 429 |
| LLM use in `/food/parse` | the same number, counted separately | falls back to the built-in parser |

## Database changes

`schema.sql` deletes all user data and is only for a new project. It stops if it finds any. To change a live database, use the files in `migrations/`, in order.

`migrations/004_indexes_rls.sql` has not been run on the live database. Test results: [`migrations/test/RESULTS.md`](migrations/test/RESULTS.md).

## Tests

```bash
venv/bin/python -m unittest discover tests
TEST_REDIS_URL=redis://localhost:6379/0 venv/bin/python -m unittest discover tests   # also checks a real, throwaway Redis
venv/bin/python -m eval.redteam
migrations/test/run.sh > plans.txt      # needs Docker
loadtest/run.sh                         # needs Docker
```

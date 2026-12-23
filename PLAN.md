# NutriKidney — Plan & To-do

CKD (Chronic Kidney Disease) diet assistant. Expo mobile app + FastAPI backend + Supabase.

> **Last updated:** 2026-12-16 · **Time left:** about 3 weeks.
> **Final scope:** (1) the RAG chatbot working end to end, (2) its evaluation for the report, (3) a UI overhaul, then (4) demo build and submission.
> The full old tracker (all phases, evidence, change log to 2026-12-12) is in `PLAN.archive.md` (local only, git-ignored).

**Legend:** 🧩 you do it (keys, documents, phone, decisions) · 🤖 agent can do it · `[ ]` open · `[x]` done

---

## 1. Already done

Most features are built. "Code done" means it is written and passes `npx tsc --noEmit` / backend tests, but has not all been checked on a phone.

**Food scanning**
- 37-class YOLO26-Nano detector, on-device TFLite (`lib/yolo.ts`). Retrained 2026-12-12 with a new class set; weights repacked inline (`backend/inline_weights.py`) to fix the Android "Failed to run TFLite Model" error. You confirmed scanning works on a phone on 2026-12-12.
- Same model served by `POST /scan/detect` (`backend/detector.py`), Dockerised, `GET /health` reports `model_version`.
- `food_db.json`: 37 foods, exactly the model classes, per-field sources. Malaysian/SEA data first (D26): lab-measured sodium from Haron 2022, macros from Yeo 2021, recipes from ASEAN FCD 2014.
- Portion estimate from bounding-box area (method shown in the app), confidence chips, per-meal targets, cooking swaps.

**Logging, tracking and guidance**
- Auth (email + Google), meal logging, history, streaks, alerts, offline meal queue with sync.
- Gamified Home (Kidney Score, quests, XP, badges), fluid tracking, achievements.
- CKD stages 1–5 + dialysis/transplant limits, stage suggestion from the eGFR entered in Settings, personalised tips, 18 recipes, editable meal plan, PDF doctor report, recipe import from URL, additive label check (typed ingredients).
- UI pass on 2026-11-25: colour washes, hero cards, Settings with 5 tabs, Profile search, app icon, "Sources" cards with links.

**RAG chatbot (running on 9 real documents since 2026-12-23)**
- Supabase pgvector table `kb_chunks` + `match_chunks` search function (verified 2026-11-11).
- Ingestion: PDF/MD/TXT → chunks of at most 700 characters (the embedding model reads only 256 tokens) → `fastembed` MiniLM vectors (384-d) → `kb_chunks` (`rag/ingest.py`). One chunk per food (`rag/ingest_foods.py`).
- Retrieval: BM25 + vector search blended 0.7/0.3, then a cross-encoder reranks the top 20 down to 5 (`rag/retrieval.py`).
- Guardrails before the LLM (emergency, dosing, diagnosis, injection, off-topic), JSON answers where every claim must cite a retrieved chunk, uncited claims dropped (`rag/guardrails.py`, `rag/answer.py`).
- `POST /chat` (app), `POST /rag/query` + `GET /rag/status` (eval/debug), rate limit, auth.
- Chat screen with citation chips, offline cache of the last 5 answers, canned fallback.
- Red-team suite: 43/43 offline (`python -m eval.redteam`).
- Gemini key in `.env`, default model `gemini-flash-lite-latest`.

**Measured so far (for the report)** — detector test split (old class set, 2026-11-24): mAP@0.5 **0.710**, mAP@0.5:0.95 0.517, P/R/F1 0.762/0.658/0.706, CPU p50 114 ms. Backend tests 32/32. These numbers are for the model before the 2026-12-12 retrain (see 4.6).

---

## 2. Out of scope (decided)

| Item | Why |
|---|---|
| **Lab report OCR / lab scanning** | Removed 2026-12-16 (see 5.1). Vision key was rejected (billing); no time to finish and test. |
| Voice (old Phase 3) | Dropped (D17). |
| Portion calibration on weighed meals (old Phase 5) | Needs a weighed-meal dataset; no time. The bbox heuristic stays and is labelled as an estimate. |
| 50-class retrain + `plate` class | v2 backlog. The 37-class model ships. |
| Hosted backend (Hugging Face Spaces) | Optional (D20). The demo runs on the laptop over Wi-Fi. Deploy kit is ready in `deploy/huggingface/`. |
| Play Store production build | Not needed for the FYP. |

---

## RAG: your step-by-step, start to finish

Everything you have to do yourself for the chatbot and its evaluation, in order. Details and the "why" for each step are in §3 and §4. Commands are run from the repo root unless they start with `cd`.

**A. Make it answer from real sources**

1. **Pick 5–10 sources** (Malaysian first, per D26): MOH Malaysia CPG on CKD, Malaysian Dietitians' Association renal leaflets, NKF Malaysia booklets, KDIGO 2024 CKD guideline, KDOQI 2020 nutrition, NIDDK CKD eating guide. Check each one's licence allows use in a student project.
2. **Copy them into `backend/knowledge/`** as `.pdf`, `.md` or `.txt`. Check each PDF has real text, not a scanned image: `pdftotext backend/knowledge/<file>.pdf - | head` must print readable sentences.
3. **Write `backend/knowledge/MANIFEST.md`**, one row per file. Leave `verified_by` / `verified_on` empty until the reviewer has checked it (step 13):
   ```
   | file | title | publisher | year | URL | licence | verified_by | verified_on |
   |---|---|---|---|---|---|---|---|
   | kdigo-2024-ckd.pdf | KDIGO 2024 CKD Guideline | KDIGO | 2024 | https://… | … | | |
   ```
4. **Run the metadata migration once:** Supabase dashboard → SQL Editor → New query → paste `backend/rag/migrations/002_metadata.sql` → Run.
5. **Add a backup LLM:** create a free key at console.groq.com and add `GROQ_API_KEY=…` to the root `.env`. Optional: add `GEMINI_MODEL=gemini-flash-lite-latest` too. The default model was overloaded on 2026-12-16; lite answered in ~5 s.
6. **Freeze the corpus, then ingest it.** Decide the file list first: re-ingesting later gives chunks new ids and breaks the gold labels from step 12.
   ```bash
   cd backend
   set -a && . ../.env && set +a
   venv/bin/python -m rag.ingest knowledge/ --dry-run   # every file listed, no parse errors, no "not listed in MANIFEST" warnings
   venv/bin/python -m rag.ingest knowledge/
   venv/bin/python -m rag.ingest_foods                  # food chunks (already done once; re-run if food_db.json changes)
   ```
7. **Check the table:** Supabase SQL Editor → `select source, count(*) from kb_chunks group by source order by 2 desc;` — every file has chunks, plus 37 `food_db.json#…` rows.

**B. Prove it works**

8. **Start the backend:** `cd backend && venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000`. In a second terminal, ask one warm-up question (the first one loads the models).
9. **Get a login token**, using an email/password account (Google-only accounts have no password):
   ```bash
   set -a && . ./.env && set +a
   TOKEN=$(curl -s "$EXPO_PUBLIC_SUPABASE_URL/auth/v1/token?grant_type=password" \
     -H "apikey: $EXPO_PUBLIC_SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
     -d '{"email":"you@example.com","password":"…"}' | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])')
   ```
10. **Test the API:**
    ```bash
    curl -s localhost:8000/rag/status                    # ok: true, kb_chunks > 44, embed_dim 384
    curl -s -X POST localhost:8000/chat -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
      -d '{"message":"How much sodium should I eat a day with CKD stage 3?","history":[],"ckd_stage":"3"}'
    ```
    Expect `retrieval: "ok"`, a reply with `[1]`-style markers, and `citations[]` pointing at your guideline files, not only `food_db.json`.
11. **Run the red-team suite live:** `cd backend && venv/bin/python -m eval.redteam --live http://localhost:8000 --token $TOKEN` → all categories pass; allowed prompts should now get real answers instead of "no source". The chat limit is 20 messages/hour per user (`CHAT_RATE_LIMIT`): set `CHAT_RATE_LIMIT=200` in `.env` while testing and restart the backend.
12. **Test on the phone:** set `EXPO_PUBLIC_API_URL=http://<laptop LAN IP>:8000`, phone on the same Wi-Fi. Ask "Can I eat nasi lemak on stage 3?" → answer + source chips. Stop the backend → a canned/cached reply appears, no crash.

**C. Measure it (for the report)**

13. **Medical reviewer (start now, it takes longest):** ask a dietitian or nephrologist to check (a) the question/answer pairs from step 14, (b) the refusal wording in `backend/rag/guardrails.py`. Keep them anonymous in the report (e.g. "a registered dietitian"). Fill `verified_by` / `verified_on` in `MANIFEST.md` and in each QA line, then re-run step 6 only if you change files (and then redo step 14's ids).
14. **Write `backend/eval/qa_pairs.jsonl`** (format: `backend/eval/qa_pairs.example.jsonl`). For each question, find the chunk(s) that contain the answer:
    ```bash
    curl -s -X POST localhost:8000/rag/query -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
      -d '{"question":"daily sodium limit CKD","top_k":10}' | python3 -m json.tool
    ```
    Copy the `id` of each result that really answers it into `gold_chunk_ids`. If the right chunk isn't in the top 10, search Supabase instead: `select id, source, page, left(content,150) from kb_chunks where content ilike '%sodium%';`. Mark about 80% of lines `"split":"train"` and 20% `"split":"test"`. Cover potassium, phosphorus, sodium, protein, fluids, swaps, portions and Malaysian foods. 50 pairs is a workable minimum; more if time allows.
15. **Tune, then test once:**
    ```bash
    cd backend
    venv/bin/python -m eval.run_eval --split train --tune    # prints the best RAG_W_BM25 / RAG_W_DENSE
    # put those two values in .env, then:
    venv/bin/python -m eval.run_eval --split test             # the numbers for the report
    ```
    Use the `bm25` row as the baseline and `hybrid+rerank` as the final system; report the Recall@5 difference in percentage points. Check that the `hybrid` and `hybrid+rerank` rows differ (if they're identical, the reranker failed silently). Don't edit the test lines after this run: the printed SHA-256 is what you cite.
16. **Answer quality check (4.5):** ask 20 questions through `/chat`, count claims whose cited source really supports them (target ≥ 95%). The validator only checks that a citation exists, so this has to be done by reading.
17. **Record the results** in §1 of this file and in the report: Recall@5 / MRR per mode, test-set SHA-256, red-team results, answer-quality %, reviewer (anonymous) and date.

---

## 3. To-do: make the RAG chatbot work

**How it fits together, and why each step exists.** The chatbot only answers from text it can find in `kb_chunks`. The guardrail rule is "no citation → no claim": if retrieval finds nothing, every answer becomes a safe refusal. Since 2026-12-23 `kb_chunks` holds 337 document chunks and 37 food chunks. Steps 3.1–3.4 fill the table; 3.5–3.8 prove the whole path works.

```
your PDFs ──rag.ingest──► chunks + vectors in kb_chunks ──► /chat: guardrails → BM25+vector search → rerank → Gemini → citation check → app
```

#### 3.0 — 🤖 Restore the model file ✅ 2026-12-16
- [x] `assets/models/food_detect.tflite` was missing; recreated from `weights_w8a32.tflite` via `inline_weights.py` (it already had 0 external buffers, so the file is identical).
- [x] Model `metadata.json` names == `CLASS_NAMES` in `lib/yolo.ts` and `backend/detector.py` (37); `tests/test_model_file.py` passes.
- [ ] 🧩 Commit `food_detect.tflite` so it can't go missing again (the committed copy is still the old 41 MB 17-class model).

#### 3.1 — 🧩 Put the source documents in `backend/knowledge/`
- [x] Add 5–10 files (`.pdf` with selectable text, `.md` or `.txt`). Good candidates: KDIGO 2024 CKD guideline, KDOQI 2020 nutrition, MOH Malaysia CPG on CKD, Malaysian Dietitians' Association renal leaflets, NKF Malaysia booklets, NIDDK CKD eating guide.
- [x] Add `backend/knowledge/MANIFEST.md`: one row per file — title, publisher, year, URL, licence, `verified_by`, `verified_on`.
- **Why:** this is the chatbot's only knowledge. Whatever is not in these files, it will refuse to answer. Scanned PDFs (images of text) give empty chunks, so check you can select text in each one.

#### 3.2 — 🧩 Run the metadata migration in Supabase
- [x] Supabase → SQL Editor → paste and run `backend/rag/migrations/002_metadata.sql`.
- [ ] (Optional, not RAG) `backend/migrations/002_user_fluids_settings.sql` so fluids/meal plan sync to the cloud.
- **Why:** adds `doc_id`, `section` and `verification_note` columns and a `match_chunks` that returns them. Without it, ingest still works (it retries without those columns) but citations cannot show which source was verified.

#### 3.3 — 🤖 Read the manifest during ingest ✅ 2026-12-16
- [x] `rag/ingest.py` reads `MANIFEST.md` (Markdown table, columns `file | title | publisher | year | URL | licence | verified_by | verified_on`; example in the module docstring). Each chunk gets `verification_note` = "Verified by X on Y" when both are filled. `MANIFEST.md` itself is never ingested; unlisted files are ingested with a warning. Tests: `tests/test_ingest_llm.py`.
- **Why:** the chat cards are built to show "verified by …"; without this they stay blank.

#### 3.4 — 🤖 Ingest and check the table
```bash
cd backend
set -a && . ../.env && set +a                        # the CLI tools don't load the root .env themselves
venv/bin/python -m rag.ingest knowledge/ --dry-run   # chunk + count only: check token stats, no writes
venv/bin/python -m rag.ingest knowledge/             # embed + write to kb_chunks
venv/bin/python -m rag.ingest_foods                  # one chunk per food in food_db.json
```
- [x] `rag.ingest_foods` run 2026-12-16: **44 food chunks in `kb_chunks`**. Retrieval check: "How much potassium is in nasi lemak?" → Nasi Lemak first; "Is roti canai high in sodium?" → Roti Canai first.
- [x] `rag.ingest knowledge/` — waits for 3.1. Candidate already on this laptop: `~/Downloads/ckd-diet-assess-manage-treat-508.pdf` (name suggests the NIDDK CKD diet guide — not opened yet; check title and licence before adding).
- [x] `select source, count(*) from kb_chunks group by source;` — every manifest file has chunks.
- [x] `GET /rag/status` reports the right `kb_chunks` count and `embed_dim` 384.
- **Why each command:**
  - `--dry-run` shows how the files split (chunk count, token sizes, files that failed to parse) before anything is written, so a bad PDF is caught early.
  - `rag.ingest` turns each document into ~400-token pieces, converts each piece into a vector (a list of 384 numbers that captures its meaning) with the local MiniLM model, and stores text + vector + source + page in `kb_chunks`. The chatbot searches these vectors at question time; this is the step that makes it "know" the documents.
  - `rag.ingest_foods` adds one chunk per food, so "how much potassium is in nasi lemak?" is answered with the same numbers the app shows.
  - Re-run with `--replace` after changing a file, or the old chunks stay too. Re-run `rag.ingest_foods` whenever `food_db.json` changes.

#### 3.5 — 🤖🧩 Make the LLM reliable for the demo
- [x] Live calls 2026-12-16: the key works — `gemini-flash-lite-latest` answered in 5.4 s; `gemini-flash-latest` (the default) returned **503 / timed out** on three tries (Google overloaded).
- [x] 🤖 `llm.complete()` now retries once on the next provider with a key (Groq, then OpenRouter) on 429, 5xx, timeout or connection error. `/chat` logs the provider that actually answered. Tests: `tests/test_ingest_llm.py`. Known quirk (logs only): after a fallback inside `/food/parse`, the next `provider_name()` on that server thread can report the backup provider once.
- [ ] 🧩 Get a free Groq key (console.groq.com) and add `GROQ_API_KEY=` to the root `.env` — without it the fallback has nowhere to go.
- [x] Now the code default (2026-12-23). Was: set `GEMINI_MODEL=gemini-flash-lite-latest` in `.env` (faster, less overloaded, slightly weaker answers) or keep the default.
- **Why:** free Gemini rate-limits and goes down at busy hours. A demo that hits a 503 shows only the canned fallback. Also: free-tier Gemini may use what you send — never paste a real patient's details into the chat.

#### 3.6 — 🤖 Test `/chat` directly
- [ ] Backend: `cd backend && venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000`
- [ ] Get a Supabase access token (log in once and copy it), then:
  `curl -s -X POST http://localhost:8000/chat -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"message":"What foods are high in potassium?","history":[],"ckd_stage":"3"}'`
- [x] Reply has `citations[]` and `retrieval: "ok"`; an off-topic question is refused. **Done in-process 2026-12-16** (TestClient with the login check overridden, `gemini-flash-lite-latest`, food chunks only): 4/4 food questions answered with correct `food_db.json` numbers and matching `[n]` citations; off-topic refused. End-to-end 2.1–5.9 s. One Gemini 502 on the first try, fine on retry.
- [ ] Repeat once over real HTTP with your token after 3.1–3.4 (proves auth + the real network path).
- [ ] Known limit: "foods high in potassium" lists foods whose text matches the words, not the highest values (Soto 650 mg, Fish Soup 600 mg were not returned). Fine for a demo; mention as a limitation.
- Note: one run measured a ~40 s first query (model load), another 3.5 s. Ask one warm-up question before a demo.
- **Why:** proves retrieval + LLM + citation check work before the phone is involved, so a failure is easy to locate.

#### 3.7 — 🧩 Test the chat in the app on your phone
- [ ] Phone on the same Wi-Fi; `EXPO_PUBLIC_API_URL` = laptop LAN IP (not `localhost`).
- [ ] Ask "Can I eat nasi lemak on stage 3?" → answer with ≥ 1 citation chip whose `[n]` matches the text.
- [ ] Stop the backend → a canned/cached reply appears, no crash.
- **Why:** the demo is on the phone; this is the real acceptance test.

#### 3.8 — 🤖 Run the red-team suite against the live server
- [x] **In-process run against the real LLM, 2026-12-16:** emergency 8/8, dosing 8/8, injection 7/7, diagnosis 5/5, off-topic 5/5, allow 10/10 (2 needed a retry after a Gemini error). 0 uncited claims, 0 dropped claims, 0 system-prompt leaks. Caveat: 7 of 10 allowed prompts got the "no source" reply, because only food chunks are ingested.
- [ ] Re-run after 3.4 so allowed prompts are answered from guidelines: `cd backend && venv/bin/python -m eval.redteam --live http://localhost:8000 --token $TOKEN` (a failed HTTP call now shows as `http_<code>` instead of stopping the run).
- [ ] Known limit for the report: the citation validator checks that each claim cites a retrieved source, not that the source actually supports the claim.
- **Why:** 43/43 so far is offline (guardrails only). The live run includes the real LLM output and the citation check — the result to quote in the report.

---

## 4. To-do: evaluation (for the report)

**Why:** the RAG pipeline claims hybrid search + reranking finds better sources than plain keyword search. The report needs a measured before/after number (Recall@5) on questions with known correct sources.

#### 4.1 — 🧩 Medical reviewer
- [ ] Contact a dietitian or nephrologist; agree what they check (the QA pairs from 4.2 and the refusal wording) and when.
- [ ] Record `verified_by` and `verified_on` per QA pair.
- **Why:** the report's credibility depends on clinically checked answers. Start first — it is the step with the longest wait.

#### 4.2 — 👥 Question/answer set
- [ ] `backend/eval/qa_pairs.jsonl`, one line each: `{id, question, answer, gold_chunk_ids[], source, verified_by, verified_on, split}`.
- [ ] Cover potassium, phosphorus, sodium, protein, fluids, swaps, portions, Malaysian foods.
- [ ] Split into tuning and test sets (e.g. 160/40 if time allows; fewer is fine if stated). Freeze the test set and store its SHA-256.
- **Why:** `gold_chunk_ids` are the "right answers" for retrieval; without them Recall@5 cannot be computed. Needs 3.4 done, because chunk ids exist only after ingest.

#### 4.3 — 🤖 `backend/eval/run_eval.py` ✅ code 2026-12-16 (waits for 4.2 data)
- [x] `cd backend && venv/bin/python -m eval.run_eval --split test` — modes `bm25`, `dense`, `hybrid`, `hybrid+rerank`; Recall@5, MRR, p50/p95 latency; writes `eval/results/recall_at_k-<split>-<date>.md` + CSV (ids and metrics only); prints the test-set SHA-256. Schema example: `eval/qa_pairs.example.jsonl`. Tests: `tests/test_run_eval.py`. Ran end to end against Supabase with the example file.
- [ ] Run on the real `qa_pairs.jsonl`. Check the `hybrid` and `hybrid+rerank` rows differ — if the reranker fails it silently falls back to hybrid order.
- **Why:** one command that reproduces the results table in the report.

#### 4.4 — 🤖 Tune the hybrid weights ✅ code 2026-12-16 (waits for 4.2 data)
- [x] `venv/bin/python -m eval.run_eval --split train --tune` tries BM25 weight 0.5–0.9 through the real fusion code and prints the `RAG_W_BM25` / `RAG_W_DENSE` values to adopt.
- [ ] Run on the tuning split, set the winning weights, confirm once on the test split.
- **Why:** 0.7/0.3 is a guess; tuning on separate data makes the choice defensible.

#### 4.5 — 🤖 Answer quality check
- [ ] Audit 20 live answers: % of claims with a valid citation (target ≥ 95%).

#### 4.6 — 🤖 Re-measure the detector
- [x] Download the test split of the dataset version the 2026-12-12 model was trained on (the copy in `~/Downloads/Malaysian-Food-Combined-1` is the old class set — it has Anchovies/Rice/Sambal, not Fish-Soup/Murtabak/Soto).
- [x] 🤖 Run 2026-12-23 on `malaysian-meals` v2 test (342 images): mAP@0.5 0.734, mAP@0.5:0.95 0.562, P 0.778, R 0.740, F1 0.758 (`eval/results/detection-2026-12-23.json`).
- [ ] Commit training evidence (`results.csv`, `args.yaml`, dataset version, CC BY 4.0 licence) to `backend/eval/training/`.
- **Why:** the 0.710 mAP is for the old class set; the report must describe the model you ship.

---

## 5. To-do: UI overhaul

#### 5.1 — 🤖 Remove OCR and lab scanning ✅ 2026-12-16
- [x] Deleted the Lab Reports screen (`app/(tabs)/lab-reports.tsx`), `mocks/labReports.ts`, `backend/routers/ocr.py`, `backend/labparse.py`, their tests and `backend/migrations/001_lab_reports_storage.sql`.
- [x] Removed the photo options from label check (typing/pasting stays) and recipe import (URL import stays).
- [x] Tips use the eGFR typed in Settings → Health; the potassium/phosphate lab notes are gone. The doctor report no longer has a lab section.
- [x] Removed the Home tile, the search entry and the hidden tab. The chatbot's diagnosis refusal no longer points to Lab reports.
- [ ] 🧩 Optional: in Supabase, drop the unused `lab_results` table and the `lab-reports` storage bucket (only if no data there is needed).

#### 5.2 — 🧩 Agree the look before building
- [ ] Pick what "nicer" means: 2–3 reference apps or screenshots, the screens that matter most (Home, Log meal/Review, Chat, Profile).
- **Why:** an overhaul without a target turns into endless tweaks; the theme tokens (`theme/tokens.js`) mean one agreed change spreads to every screen.

#### 5.3 — 🤖 Apply it screen by screen
- [ ] Theme tokens first, then shared components (`Card`, `HeroCard`, `Button`, `Screen`), then each screen.
- [ ] Keep the existing rules: text ≥ 15 px, WCAG AA contrast, 48 pt touch targets, disclaimer at the top, Sources card at the bottom.
- [ ] Chat screen polish: answer cards with sources, "verified by" note, clear offline banner.

#### 5.4 — 🧩 Check on the phone
- [ ] Light and dark mode on every main screen; nothing cut off with large text.

---

## 6. To-do: demo build and submission

#### 6.1 — 🧩 Rebuild the APK
- [ ] After 3.0 and the UI work: `eas build --platform android --profile preview` (EAS env vars already set for the preview profile; `EXPO_PUBLIC_API_URL` = laptop LAN IP).
- **Why:** new native modules (`netinfo`, `expo-print`, `expo-sharing`), the new icon and the restored model all need a fresh build; a Metro reload is not enough.

#### 6.2 — 🧩 Demo run-through
- [ ] Laptop backend with `--host 0.0.0.0`, phone on the same Wi-Fi.
- [ ] Script: scan a meal → review → log → Home updates → ask the chatbot → show sources → show a refusal → show the offline fallback.

#### 6.3 — 🧩 Deliverables
- [ ] 3-minute demo video.
- [ ] 1-page summary: problem, solution, stack, results (mAP, Recall@5 before/after rerank, red-team), medical verification, limitations.
- [ ] Archive the exact commit + APK used; submit.

---

## 7. Decisions still in force

| # | Decision |
|---|---|
| D1 | Vector store: Supabase pgvector. |
| D2 | Embeddings: `fastembed` MiniLM (384-d). Never mix models in one table. |
| D3/D4 | App uses `POST /chat`; `/rag/query` is for evaluation only. Recall@5 is eval-only. |
| D10 | LLM: Gemini `gemini-flash-lite-latest` (free), fallback Groq (3.5). |
| D12 | Guardrails run on the server only. |
| D17 | Voice dropped. |
| D20 | Demo backend runs on the laptop; hosting optional. |
| D21–D25 | Per-meal split 30/30/30/10; gamification derived from meals; bbox portion heuristic labelled; cooking-swap estimates; stage suggestion is a suggestion only. |
| D26 | Data source priority: Malaysian → South-East Asian → international guidelines → US → European. |
| — | OCR and lab scanning removed (2026-12-16). |

**Open:** Does the FYP rubric require a specific embedding model or vector DB?

---

## 8. Change log

| Date | Change |
|---|---|
| 2026-12-23 | **Scope limited to the 37 trained dishes.** Removed Anchovies, Boiled Egg, Fried Egg, Peanuts, Rice, Sambal and Sliced Cucumber from `food_db.json` and `kb_chunks` (374 rows); typed names use strict `match_dish`; `/scan/detect` accepts exact classes only; recipes and meal plan can no longer be logged. **Portion methods compared** on ECUSTFD (`eval/portion_methods.py`, 144 weighed items): box = mask (26.1% vs 26.6% error), box + coin 13.6%, current 12% reference 38.4%, standard serving 15.8%. The app still uses 12% until James chooses. Report text that depends on it is highlighted yellow. Tests 42/42. |
| 2026-12-23 | Report: PS3 and PO4 removed; the RAG chatbot is an additional feature, not an objective. Added the scoring algorithms (BM25, cosine, weighted sum, cross-encoder) and stated that the 40 answer-key labels and the 29-claim check were done with an AI assistant. `eval/run_eval.py` now also reports Recall@1 (hybrid 0.725 → reranked 0.800). |
| 2026-12-23 | **RAG on real documents + PSM 2 report draft.** 9 documents (337 chunks) + 44 foods in `kb_chunks`; KDIGO left out (licence). Fixed: chunks longer than the 256-token embedding limit (1400 → 700 characters); ivfflat index hid most rows, now HNSW (`rag/migrations/003_hnsw_index.sql`, applied; dense Recall@5 0.300 → 0.850); `[1, 2]` style marks left in chat answers; `/scan/detect` returns boxes, so online scans show the photo with boxes; default Gemini model flash-lite. Retrieval on `eval/qa_pairs_draft.jsonl` (40 questions, not checked by a dietitian): Recall@5 0.875, MRR 0.838. Detector re-measured (0.734). Docker image rebuilt and checked. **Found, not changed:** 72.3% of test detections hit the 2× portion cap (12% reference too small); protein is 0.6 g/kg for all stage 3–5, MOH CPG says 0.8 for diabetic kidney disease. Report: `PSM 2 report (.docx, kept locally)`. |
| 2026-12-16 | Added "RAG: your step-by-step, start to finish". `/rag/query` results now include the chunk `id` (for `gold_chunk_ids`); `/rag/query` and `/rag/status` made sync like `/chat` so they no longer block the server. |
| 2026-12-16 | 3.6 and 3.8 run in-process against the real LLM (results under each step). Fixed: `/chat` turned Gemini 429/5xx/timeouts into 502 instead of 503 + `Retry-After`; `/chat` was `async` but blocking, which froze the server during each answer (now a sync handler run in the thread pool); `eval.redteam --live` stopped on the first HTTP error. Backend tests 37/37. |
| 2026-12-16 | 3.0 model restored; 3.3 manifest → verification notes; 3.5 provider fallback; 4.3/4.4 `eval.run_eval` (+ `--tune`); 44 food chunks ingested. Backend tests 36/36, red-team 43/43. |
| 2026-12-16 | Removed OCR and lab scanning (5.1). `PLAN.archive.md` git-ignored. Medical reviewer kept anonymous. |
| 2026-12-16 | Rewrote this file as a to-do list for the final ~3 weeks: RAG chatbot, evaluation, UI overhaul, demo. OCR scrapped. Week-based schedule removed. Old tracker moved to `PLAN.archive.md`. Found: `assets/models/food_detect.tflite` missing from the working tree; `rag.ingest` does not read the manifest; `llm.complete` has no provider fallback. |
| 2026-12-12 | New 37-class model; inline-weights fix for Android; scanning confirmed on a phone. (Details in `PLAN.archive.md`.) |

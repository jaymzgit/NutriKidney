# NutriKidney — Unified Plan & Progress Tracker

CKD (Chronic Kidney Disease) smart diet assistant. Expo mobile app + FastAPI backend.

> **Single source of truth** for delivery and progress.
> **Last updated:** 2026-11-17 · **Next review:** end of the pilot gate (1.6).
> **Supersedes:** the 2026-11-11 revision (recoverable via `git show 8fc8f91:PLAN.md`).
> **Tracked in git** — this file is versioned; every update is a commit.

## 📍 Status board (read this first)

| Field | Value |
|---|---|
| **As of** | 2026-11-17 |
| **Overall progress** | **8.1%** of Track A — 4 done · 3 partial · 61 not started |
| **FYP schedule** | Week 2 of 7 (Week 1 = w/c 2026-11-11) |
| **Current gate** | **1.6 Pilot gate** — 4-class model exported to TFLite and running on a physical device |
| **Next action (you)** | **1.2** — set `ROBOFLOW_API_KEY`, download source datasets, record licences |
| **Next action (agent)** | **1.4/1.5** — merge, dedupe, split (blocked on 1.2) |
| **Blocked / undecided** | D7 (is OCR in FYP scope?) · Q5 (Roboflow edit access) · W1.2 (medical reviewer not yet contacted) |
| **Biggest risk** | Medical sign-off takes 1–2 weeks and has **not been started** |
| **Hard rules** | No model class added after 1.3 · no training before the 1.6 pilot passes · no ✅ without an evidence line |
| **What is verified** | Only the 4 ✅ steps below. Everything else is unstarted — see §0 |

**Priority order:** retrain the food detector **once**, prove it works **offline on-device**, serve the *same* model from a Dockerised FastAPI service, then calibrate portions on weighed meals. RAG chat, guardrails, voice and OCR follow.

**What changed in this revision (2026-11-17):**

1. **One retrain, not two.** The old plan trained a box detector (`1.4`) and *then* a segmentation model (`5A.3`). Both are now a **single YOLO26-nano detection run** with a `plate` class. A `plate` bounding box is a valid distance reference, so plate normalization no longer requires masks.
2. **50 classes, sourced from Roboflow.** The class list is frozen up front and built by *curating* public Roboflow Universe datasets instead of annotating 7,500 images by hand.
3. **Phase 5 shrinks** from 21 steps to 9. It consumes the Phase 1 model and only does calibration, regression, and UI.
4. **Git repaired** (1.1) — the repo had a 0-byte object that blocked every commit.

---

## 0. How to Read and Update This File

**Status legend**

| Symbol | Meaning | Checklist rule |
|--------|---------|----------------|
| ✅ | Done and verified | All child boxes `- [x]` |
| 🔄 | Partial / code exists but not verified | Some boxes checked, step not closed |
| ⏳ | Pending | No boxes checked |
| ⛔ | Blocked (reason recorded) | No boxes checked |
| 🧩 | Needs you (physical work, keys, decisions) | — |
| 🤖 | Agent can do end-to-end | — |

**Owner legend:** 🧩 You · 🤖 Agent · 👥 Shared

**Update rules**

1. Tick child boxes as work actually completes; never tick a box without evidence.
2. A step is ✅ only when **all** child boxes are ticked and its *Done when* line is true.
3. Use 🔄 when code exists but has not been run/verified end-to-end.
4. Record the evidence (command output, screenshot path, metric, commit) in the **Evidence** line or the Change Log.
5. Update the dashboard numbers and Change Log in the same edit. Never delete a step; mark it superseded with a note.
6. Do not sum the two tracks in §2 — Track B is the FYP delivery schedule for overlapping work.
7. **Guardrails are server-side acceptance criteria.** A guardrail that exists only in the app is not done.
8. **Do not add a model class after 1.3.** That is the whole cost of "retrain once".

**Progress formula**

`Weighted % = (Done steps + 0.5 × Partial steps) ÷ Total steps`

---

## 1. Snapshot: What Exists Today (audit 2026-11-17)

| Area | Implemented | Evidence | Gap |
|------|-------------|----------|-----|
| Auth + profiles | ✅ | `lib/AuthContext.tsx`, `app/(auth)/*`, `backend/routers/auth.py` | — |
| Food DB | 🔄 17 entries | `backend/data/food_db.json` | Needs 50 rows to match the model classes |
| On-device detector | 🔄 boxes only, 17 classes | `lib/yolo.ts`, `assets/models/food_detect.tflite` (40 MB), 17 `CLASS_NAMES` | No `plate` class, no reproducible training record |
| Training provenance | ✅ identified | Roboflow Universe → **"Malaysian Food Recognition 2"** (object detection, 757 images, 17 classes, identical spelling) | Still no local metadata; confirm licence |
| Retrained model | ❌ | No checkpoint, dataset version, or metrics in the repo | Phase 1 |
| Hosted inference | ❌ Roboflow only | `backend/routers/scan.py` calls `serverless.roboflow.com`; no `Dockerfile` | Phase 1.16 |
| Portion estimation | 🔄 heuristic | `app/(tabs)/scan.tsx` (`areaFraction / 0.12`), `backend/routers/scan.py` (`REFERENCE_AREA_FRACTION`) | No plate normalization, no calibration |
| Meal logging | ✅ | `app/(tabs)/scan.tsx`, `backend/routers/logs.py` | — |
| Dashboard / history / streaks | ✅ | `app/(tabs)/index.tsx`, `history.tsx`, `app/streak.tsx` | — |
| RAG ingestion pipeline | 🔄 | `backend/rag/{chunking,embed,ingest,store,llm,prompts}.py` | `backend/knowledge/` empty; no BM25/reranker; no verification metadata |
| pgvector schema | ✅ | Supabase `kb_chunks` responds HTTP 200, count `0` | Needs documents ingested |
| Chat endpoint | 🔄 dense only | `backend/routers/chat.py` | Default LLM model retired (P0.9); no hybrid retrieval, no reranker |
| Chat UI | 🔄 | `app/(tabs)/chat.tsx`, `mocks/chat.ts` | Calls `/chat`; canned fallback works; no last-5 cache |
| Guardrails | ❌ | No server-side moderation, scope classifier, or output validator | Phase 2 |
| Voice | ❌ | No STT/TTS dependency | Phase 3 |
| LLM key | ⚠️ valid, wrong model | `.env` has a working `GEMINI_API_KEY`, `CHAT_PROVIDER=gemini` | `DEFAULT_MODELS["gemini"]` 404s; fix in P0.9 |
| OCR endpoint | ❌ placeholder | `backend/routers/ocr.py` returns empty result | Phase 4 |
| OCR frontend | 🔄 mock | `mocks/labReports.ts` — in-memory only | Phase 4 |
| Vision key | ❌ placeholder | `.env` `GOOGLE_VISION_API_KEY` is 15 chars (placeholder) | P0.7/P0.8 |
| Roboflow key | ❌ empty | `.env` `ROBOFLOW_API_KEY` = 0 chars | Needed for dataset download + SDK fallback |
| Offline queue | ❌ | — | Phase 6 |
| Backend CORS | ⚠️ open | `backend/main.py` `allow_origins=["*"]` | Phase 6.5 |
| Git repo | ✅ repaired | commit `b24e796`; working tree clean | Reflog prune pending; `.git.bak/` (74 MB) now git-ignored |
| This file | ✅ tracked | `PLAN.md` removed from `.gitignore`; commits are the evidence trail | — |

**Hard truths**

- There is **no local training artifact**. The 40 MB `food_detect.tflite` came from a public Roboflow dataset; the licence for that dataset must be recorded before it goes in an FYP report.
- `backend/routers/scan.py` is a **Roboflow cloud fallback**, not a model you control. `SCAN_PROVIDER=local` does not exist yet.
- `backend/knowledge/` is empty — RAG cannot answer grounded questions until P0.2/P0.3 are done.
- `GEMINI_API_KEY` is valid, but `backend/rag/config.py` defaults to `gemini-2.5-flash`, which Google rejects with 404. `/chat` fails until P0.9.
- **There is no guardrail layer today.** Prompts alone are not a control.
- **Free-tier Gemini content may be used to improve Google products.** Never send identifiable patient data to a free-tier endpoint.
- `/chat` requires a Supabase bearer token (`Depends(get_current_user)`); every curl test needs a valid JWT.
- **Your machine is RAM-constrained** (15 GB total, ~3 GB available). Close everything before training, or use Kaggle. Python here is **3.14** — create a dedicated **3.12** venv for Ultralytics. GPU is an RTX 3050 Laptop (**4 GB VRAM**) → `batch=4`.

---

## 2. Progress Dashboard

### Track A — Product phases

| Phase | Steps | ✅ | 🔄 | ⏳ | Weighted % | Exit gate |
|-------|------:|---:|---:|---:|-----------:|-----------|
| 0. One-time setup | 9 | 3 | 0 | 6 | 33.3% | `kb_chunks` ingested + `/chat` answers |
| 1. One retrain: 50 classes + plate + device proof | 17 | 1 | 1 | 15 | 8.8% | Airplane-mode detection on a physical device |
| 2. RAG chat + guardrails | 9 | 0 | 2 | 7 | 11.1% | Grounded answer with citations; red-team passes |
| 3. Voice | 9 | 0 | 0 | 9 | 0% | Spoken grounded answer + spoken refusal |
| 4. OCR lab reports | 8 | 0 | 0 | 8 | 0% | Photo → values → saved → visible after reload |
| 5. Portion calibration | 9 | 0 | 0 | 9 | 0% | Baseline → calibrated; alert correctness improved |
| 6. Offline + polish | 7 | 0 | 0 | 7 | 0% | Offline queue + locked CORS + deployed backend |
| **Track A total** | **68** | **4** | **3** | **61** | **8.1%** | Sprint DoD (§10) |

### Track B — FYP 7-week delivery (Week 1 = w/c 2026-11-11 → now in Week 2)

| Week | Steps | ✅ | 🔄 | ⏳ | Weighted % | Milestone |
|------|------:|---:|---:|---:|-----------:|-----------|
| 1. Corpus & verification | 4 | 0 | 1 | 3 | 12.5% | M1 signed QA corpus |
| 2. Vector DB & ingest | 4 | 0 | 3 | 1 | 37.5% | M2 data in pgvector |
| 3. Embeddings & hybrid retrieval | 4 | 0 | 1 | 3 | 12.5% | M2 hybrid baseline |
| 4. Reranker & evaluation | 4 | 0 | 0 | 4 | 0% | M3 Recall@5 delta |
| 5. API & reporting | 3 | 0 | 0 | 3 | 0% | `/rag/query` + `/rag/status` |
| 6. RN/Expo UI | 3 | 0 | 3 | 0 | 50.0% | M4 chat screen + fallback |
| 7. Polish & submission | 6 | 0 | 0 | 6 | 0% | M5 demo + HR summary |
| **Track B total** | **28** | **0** | **8** | **20** | **14.3%** | FYP submitted |

**Critical path:** 1.3 freeze classes → 1.4 merge datasets → **1.6 pilot gate** → 1.9 freeze dataset → 1.10 train once → 1.11 export → 1.15 airplane-mode proof. Phase 0.2/0.3 runs in parallel. Phase 5 cannot start before 1.15.

---

## 3. Decisions & Open Questions

| # | Decision | Options | Recommendation | Status |
|---|----------|---------|----------------|--------|
| D1 | Vector store | Supabase pgvector vs Docker `pgvector/pgvector:pg16` | Keep Supabase; add Docker Compose only for reproducible eval | 🔄 W2.1 |
| D2 | Embedding backend | `fastembed` vs `sentence-transformers` | Keep `fastembed` unless the rubric demands otherwise | 🔄 W3.1 |
| D3 | Chat API shape | `POST /chat` vs `POST /rag/query` | Add `/rag/query` for eval; UI keeps `/chat` | 🔄 W5.1 |
| D4 | `recall_at_5` in production | Per query vs eval-only | Eval-only (needs gold labels) | 🔄 W5.1 |
| D5 | OCR provider | Google Vision vs Baidu vs ML Kit | Google Vision REST | ✅ |
| D6 | OCR persistence | In-memory vs Supabase `lab_results` | Supabase `lab_results` (schema exists) | 🔄 P4.8 |
| D7 | OCR in FYP scope | Parallel vs post-FYP | **Still undecided — core loop wins** | ⛔ Your call |
| D8 | Portion target | RMSE < 15 g vs alert correctness | Report both; **alert correctness is the ship gate** | ✅ |
| D9 | Model serving | Roboflow vs Docker FastAPI | Self-host in Docker; Roboflow = emergency fallback | ✅ |
| D10 | Free text LLM | Gemini / Groq / OpenRouter / Ollama | Gemini `gemini-flash-latest` first | ✅ |
| D11 | Voice architecture | Turn-based vs Gemini Live | Turn-based first; Live behind a flag | ✅ |
| D12 | Guardrail enforcement | Client vs FastAPI | **Server-side only** | ✅ |
| **D13** | **Detection vs segmentation** | Box detector vs YOLO26-seg | **Detection (boxes).** ~90% of available Roboflow data is bbox; polygons→boxes export is free but not vice versa. A plate *bbox* is mathematically sufficient for scale. | ✅ 2026-11-17 |
| **D14** | **Class count** | 20 vs 50 | **50, built by curating Roboflow Universe.** Floor of 80 images/class; anything below drops to a v2 backlog. | ✅ 2026-11-17 |
| **D15** | **Portion method** | Mask ratio vs plate-bbox ratio | **Plate-bbox ratio + per-class `k`/`b` regression.** Distance-invariant, no mask decoding, works with bbox datasets. | ✅ 2026-11-17 |
| **D16** | **Class naming** | Title-Hyphen (`Boiled-Egg`) vs snake_case (`boiled_egg`) | **snake_case everywhere** — `data.yaml` `names`, `CLASS_NAMES`, `food_db.class_label`. Removes the fuzzy-match bridge from the model path. | ✅ 2026-11-17 |

**Open questions**

- Q1: Does the FYP rubric require a specific embedding model or vector DB?
- Q2: Will the medical reviewer sign off on the guardrail refusal wording? (Phase 2.7)
- Q3: Is a paid Gemini tier available for the demo? If not, de-identify everything.
- Q4: Does the demo phone handle a 50-class model + voice buffers? (1.15 / 3.2)
- **Q5: Does your Roboflow account have edit access to "Malaysian Food Recognition 2", or only download rights?** This decides whether 1.4 is a merge or a fork.
- **Q6: Commercial/research use clarity on each downloaded dataset.** Needed for the FYP report and `LICENCES.md`.

---

## 4. Roadmap at a Glance

| Week | Priority work | Phases | Exit gate |
|------|---------------|--------|-----------|
| W2 (now) | Audit + freeze 50 classes, licence record, merge datasets, **pilot gate** | P1.2–1.6, P0.2–0.3 | Pilot TFLite loads and detects a `plate` on a device |
| W3 | Capture missing classes, weigh meals, freeze dataset v1 | P1.7–1.9, P5.1 | Dataset hash + ≥80 images/class |
| W3–W4 | Train once, export, food DB 50 rows, wire app | P1.10–1.14 | on-device 50-class detection |
| W4 | Airplane-mode proof + Docker parity | P1.15–1.17 | 18/20 parity, zero network in airplane mode |
| W4–W5 | Gemini fix, RAG chat, citations, guardrails | P0.4–0.9, P2.1–2.9 | Grounded answer + red-team pass |
| W5–W6 | Portion calibration + plate selector | P5.2–5.9 | Alert correctness improves |
| W6–W7 | Voice, OCR (if D7 says in scope), polish, submission | P3, P4, P6, P7 | Demo + submitted report |

### Immediate Next Actions (in order)

1. **You — 1.2:** open Roboflow Universe, download/count the 9 source datasets, record each licence. *(1–2 days; this gates everything else.)*
2. **You — 1.3:** approve the frozen 50-class list and the 5-spelling mapping table. *(2 h; after this no new classes.)*
3. **Agent — 1.4/1.5:** merge, dedup, split, emit `data.yaml` + coverage report. *(1–2 days; needs 1.2.)*
4. **You + Agent — 1.6 PILOT GATE:** 5 classes + `plate`, 20 epochs, export TFLite, load on device. *(1 day; aborts the plan cheaply if TFLite export fails.)*
5. **You — 1.7:** capture the ~8 classes Roboflow doesn't have, while weighing meals (feeds 5.1 simultaneously).
6. **You — P0.2:** drop 5–10 CKD PDFs into `backend/knowledge/` (parallel, non-blocking).
7. **Agent — P0.3/P0.9:** ingest corpus, fix the retired Gemini default. `/chat` is dead until then.
8. **Shared — D7/Q1–Q6.**

### Pilot gate — the next 5 working days (the current commitment)

Everything else waits. This proves the export path **before** any bulk work, so a dead end costs a day instead of a month.

| Day | Task | Artifact produced |
|---|---|---|
| **1** | 1.2 — set `ROBOFLOW_API_KEY`, download MFR2 + MFDS + Plates, record licences | `backend/eval/LICENCES.md` + dataset dirs |
| **2** | 1.3/1.4 — `taxon_map.yaml`, merge down to 4 classes (`rice`, `fried_chicken`, `sambal`, `plate`) | `coverage.csv` (~300 images) |
| **3** | 1.6 — Python 3.12 venv, train 20 epochs (`batch=4`) | `runs/pilot/results.csv` |
| **4** | 1.6 — export TFLite, print tensor shapes | `best_float16.tflite` + shape output |
| **5** | 1.6 — load on device, detect a plate | screenshot + `adb logcat` line |

**If day 3 or 4 fails:** stop the model track and fix the export path before anything else. Do not start 1.7 (bulk capture) until this passes.

---

## 5. Reference Setup: Free LLM, Voice & Guardrails

Guidance, not a substitute for the step-level work. Verify model IDs before a demo — Google retires aliases.

### 5.1 Text LLM (free)

| Option | Model | Free tier | Use |
|--------|-------|-----------|-----|
| **Gemini** (preferred) | `gemini-flash-latest` (alias) | Yes, rate-limited; **content may train Google products** | Primary |
| Groq | Llama-family fast models | Generous RPM | Fallback on 429 |
| OpenRouter | `:free` variants | Shared pool | Second fallback |
| Ollama | `llama3.1:8b` / `qwen2.5:7b` | Free, offline | Demo without internet |

**Rules:** keep `CHAT_PROVIDER` + `GEMINI_MODEL` in env; on 404 the model was retired — switch to a `-latest` alias, never silently randomise; on 429 retry once with jitter then use the canned fallback; **never send identifiable patient data to a free tier**.

### 5.2 Voice (free) — turn-based first

```
mic → expo-audio records 16 kHz mono WAV
    → POST /voice/transcribe (STT)
    → POST /voice/answer (reuses /chat RAG + guardrails)
    → expo-speech on-device TTS (default)
    → phone plays audio
```

Full-duplex Gemini Live is an optional spike behind `VOICE_MODE=live`. Proxy through FastAPI so the key stays server-side. Live API does **not** support structured output — validate post-hoc. Audio: in 16 kHz PCM16 LE, out 24 kHz PCM16 LE.

### 5.3 Guardrails (server-side)

| Layer | Where | Minimum acceptance |
|-------|-------|--------------------|
| Input scope gate | FastAPI before retrieval | Off-topic + injection never reach the LLM |
| Retrieval grounding | `chat.py` | No citation → no factual claim |
| Provider safety settings | Gemini request | Set explicit values; defaults are Off for 2.5+ |
| Output validator | FastAPI after generation | Reject diagnoses, dosing, "stop dialysis" |
| Citation validator | FastAPI + UI | Every `[n]` maps to a retrieved chunk |
| PII / secret scrubber | Logging | No message text or keys in logs |
| Rate limit / abuse | Middleware | 429 with a client fallback |
| Voice guardrail | Voice router | TTS never speaks an unvalidated answer |
| Audit trail | Supabase | Decision, category, model, latency — not raw text |

**Refusal pattern (draft, needs reviewer sign-off):**

> "I can't safely answer that from the sources I have. Please check with your nephrologist or dietitian. If this is an emergency, contact emergency services now."

**Emergency escalation:** chest pain, difficulty breathing, severe swelling, confusion, or "I stopped dialysis" → refuse diet advice, show emergency guidance immediately.

---

## 📋 Phase 0 — One-Time Setup

**Goal:** unblock the knowledge base, LLM, and OCR keys without delaying model work.
**Exit criteria:** `kb_chunks` has > 0 rows; `/chat` returns a grounded answer; the Vision key works.

#### 0.1 — Run `backend/rag/schema.sql` in Supabase
- **Status:** ✅ Done · **Owner:** 🧩 You · **Estimate:** 5 min
- [x] Open Supabase → SQL Editor → New query.
- [x] Paste `backend/rag/schema.sql` and run it.
- [x] Verify the table exists: `select count(*) from kb_chunks;` → `0`.
- [x] Verify the RPC exists: `POST /rest/v1/rpc/match_chunks` → HTTP 200.
- **Evidence:** Supabase REST returned `Content-Range */0`; RPC returned `[]` (2026-11-11).

#### 0.2 — Add source documents to `backend/knowledge/`
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** — · **Estimate:** 1–2 h
- [ ] Create `backend/knowledge/` and `backend/knowledge/MANIFEST.md`.
- [ ] Add 5–10 PDFs/MDs: KDIGO/KDOQI, MOH CPG CKD, MyFCD tables, NKF booklets, UTeM FAQ.
- [ ] Per file record: title, publisher, year, URL, licence, `verified_by`, `verified_on`, allowed use.
- [ ] Confirm every file has selectable text (not scanned images).
- **Done when:** `find backend/knowledge -type f` lists ≥ 5 supported files, each with a manifest row.

#### 0.3 — Run ingestion and verify chunks
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 0.1, 0.2 · **Estimate:** 20–40 min
- [ ] `cd backend && source venv/bin/activate`
- [ ] `python -m rag.ingest knowledge/ --dry-run`
- [ ] `python -m rag.ingest knowledge/`
- [ ] `select count(*) from kb_chunks;` (expect > 0).
- [ ] Spot-check 3 rows for `source`, `page`, `heading`, readable `content`.
- **Done when:** count > 0 and a `match_chunks` search for "potassium" returns a relevant chunk.

#### 0.4 — Get a free LLM API key
- **Status:** ✅ Done · **Owner:** 🧩 You · **Estimate:** 15 min
- [x] Create a Google AI Studio key.
- [x] Keep the key out of git.
- **Evidence:** `.env` has a 53-char `GEMINI_API_KEY`; `CHAT_PROVIDER=gemini`.

#### 0.5 — Add LLM settings to `.env`
- **Status:** ✅ Done · **Owner:** 🧩 You · **Estimate:** 5 min
- [x] Add `GEMINI_API_KEY=...`
- [x] Add `CHAT_PROVIDER=gemini`
- [x] Restart the backend after editing.
- **Evidence:** `rag.config.resolve_provider()` returns `("gemini", <key>)`.

#### 0.6 — Test chat in the app
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 0.3, 0.5, 0.9 · **Estimate:** 20 min
- [ ] `cd backend && uvicorn main:app --reload --port 8000`
- [ ] `npx expo start` (phone on the same LAN; check `EXPO_PUBLIC_API_URL`)
- [ ] Log in → Chat tab → "What foods are high in potassium?"
- [ ] Confirm a grounded reply and ≥ 1 citation chip.
- **Done when:** the answer cites `[1]` and the chip shows a real source.

#### 0.7 — Get a Google Vision API key
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Estimate:** 20 min
- [ ] Cloud Console → enable **Cloud Vision API**.
- [ ] Create an API key restricted to Vision.
- [ ] Note the free tier (1,000 units/month for Document Text Detection).
- **Done when:** `images:annotate` returns text, not `403`.

#### 0.8 — Add `GOOGLE_VISION_API_KEY` to `.env`
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 0.7 · **Estimate:** 5 min
- [ ] Replace the 15-char placeholder in `.env`.
- [ ] Confirm `.env` is git-ignored (`git check-ignore .env`).
- **Done when:** `len(key) > 20` and a sample call succeeds. **Never commit the key.**

#### 0.9 — Fix the retired Gemini model default
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 0.4 · **Estimate:** 15 min
- [ ] Confirm the failure: default `gemini-2.5-flash` → HTTP 404.
- [ ] In `backend/rag/config.py`, change `DEFAULT_MODELS["gemini"]` to `gemini-flash-latest`.
- [ ] Keep `GEMINI_MODEL` as the env override.
- [ ] Re-run `llm.complete()` and `POST /chat`.
- [ ] Document the model name + test date in `backend/.env.example`.
- **Done when:** `llm.provider_name()` = `gemini` and `llm.complete()` returns text (no 404).
- **Evidence:** 2026-11-11: `gemini-2.5-flash` → 404; `gemini-flash-latest` → 200 `OK`.

---

## 📦 Phase 1 — ONE Retrain: 50 Classes + Plate + Device Proof

**Goal:** build one dataset, train one detection model, prove it works offline on a phone.
**Exit criteria:** a physical device detects food **and** the plate in airplane mode; the Dockerised `/scan/detect` returns the same classes on ≥ 18/20 parity images.
**Why one model:** every downstream feature (scan, portion, meal logging, plate chat) depends on a trustworthy detector. A `plate` class turns the detector into the scale reference that Phase 5 needs — so plate normalization costs **zero** extra training runs.
**Blocks:** Phase 5 entirely. Phase 2/3/4 do not depend on it.

### The frozen taxonomy (50 classes)

Frozen at 1.3. `plate` **must** be present — it is the distance reference for portion estimation.

> **Naming rule (D16):** canonical `snake_case`. `data.yaml` `names`, `lib/yolo.ts` `CLASS_NAMES`, and `food_db.json` `class_label` must be byte-identical.

| # | Class | Source | # | Class | Source |
|---|-------|--------|---|-------|--------|
| 0 | `rice` | MFR2 | 25 | `fried_egg` | MFR2 |
| 1 | `fried_rice` | MFR2 | 26 | `boiled_egg` | MFR2 |
| 2 | `nasi_lemak` | MFDS, FM, LF, MFIR | 27 | `fried_fish` | FM, UITM, ID |
| 3 | `nasi_kerabu` | MFDS, MFIR, MD | 28 | `ikan_bakar` | MFIR, FM |
| 4 | `chicken_rice` | MFDS, MFIR | 29 | `anchovies` | MFR2, MFIR |
| 5 | `nasi_briyani` | unimas | 30 | `tofu` ⚠️ | pose-detect |
| 6 | `bubur_ayam` ⚠️ | LF | 31 | `tempeh` ⚠️ | UITM, SMHafiz |
| 7 | `char_kuey_teow` | MFR2, MFDS, MFIR | 32 | `satay` | unimas, MFDS, MFIR, MD |
| 8 | `hokkien_mee` | MFR2 | 33 | `beef_rendang` | MFIR, MFR2-OD |
| 9 | `lo_mein` | MFR2 | 34 | `kangkung` | FM |
| 10 | `mee_rebus` | MFR2, MFIR | 35 | `sawi` ⚠️ | pose-detect |
| 11 | `mee_siam` | MFR2 | 36 | `cabbage` ⚠️ | MFR2 |
| 12 | `mee_goreng` | unimas, FM, MFIR | 37 | `bean_sprouts` ⚠️ | MFR2 |
| 13 | `laksa` | unimas, MFIR, MFR2 | 38 | `slices_cucumber` | MFR2, MFIR |
| 14 | `wantan_mee` | MFDS, MD, MFIR | 39 | `sambal` | MFR2, MFIR, FM |
| 15 | `mee_kari` ⚠️ | FM (adjacent) | 40 | `peanuts` | MFR2, MFIR |
| 16 | `pan_mee` ⚠️ | MFDS | 41 | `curry_puff` | MFR2, MFIR |
| 17 | `roti_canai` | MFR2, MFDS, MFIR, unimas | 42 | `pisang_goreng` | MFDS, MFIR, FM |
| 18 | `roti_telur` ⚠️ | — | 43 | `apam_balik` | MFDS, FM |
| 19 | `roti_jala` | MFDS | 44 | `cendol` | unimas, FM, MFIR |
| 20 | `fried_chicken` | MFR2, MFIR | 45 | `popiah` ⚠️ | LF |
| 21 | `chicken_rendang` | MFR2, MFIR | 46 | `bak_kut_teh` ⚠️ | MFDS |
| 22 | `ayam_goreng_kunyit` | FM | 47 | `chee_cheong_fun` ⚠️ | MFDS |
| 23 | `ayam_masak_kicap` | FM | 48 | `kaya_toast` ⚠️ | MFDS, MFIR, LF |
| 24 | `chicken_curry` | FM, MFR2 | 49 | **`plate`** | Malaysian Plates, Trillion Aqila |

**Source key**

| Code | Dataset (Roboflow Universe) | Type | Images |
|------|-----------------------------|------|-------:|
| MFR2 | Malaysian Food Recognition 2 *(Malaysian Dishes Classification)* | Object Det. | 757 |
| MFDS | Malaysian Food Detection *(Malaysian Food Detection)* | Object Det. | 2k |
| FM | Food Malaysia *(Zim078605)* | Object Det. | 3.22k |
| MFIR | Malaysian Food Image Recognition *(ParkingBot)* | Instance Seg. → export as boxes | 3.3k |
| unimas | Malaysian Food *(unimas)* | Object Det. | 561 |
| MD | Malaysian dish *(FYP)* | Object Det. | 948 |
| LF | Local Food | Object Det. | 1.02k |
| UITM | Food Detection *(UiTM)* | Object Det. | 387 |
| pose-detect | food *(pose detect)* | Instance Seg. → export as boxes | 269 |
| ID | Indonesian Food *(tristan)* — overlapping cuisine, licence check required | Object Det. | 5.7k |
| Plates | Malaysian Plates *(IPPR)* | Object Det. | 246 |
| Plates | Malaysian foods *(Trillion Aqila)* — has `plate`/`bowl`/`tray` | Object Det. | 450 |

⚠️ = likely < 80 images after curation; capture yourself in 1.7.

### Why detection, not segmentation (D13)

```
Old plan:  1.4 train detector  →  5A.3 retrain as YOLO26-seg     (two runs, two exports)
New plan:  1.10 train ONE detector with a `plate` class          (one run, one export)
```

Plate normalization only needs a **scale reference**, and a circular plate's bbox is one:

```
ratio  = foodBoxPx / plateBoxPx      ← identical at 20 cm or 80 cm from the lens
grams  = k_class × ratio + b_class   ← per-class fit on weighed meals (Phase 5)
```

`k` absorbs the fact that a rice mound fills its bbox differently than satay skewers. The `π/4` ellipse factor is constant and also absorbed by `k`.

**Insurance:** if you ever need masks, the dataset can be re-annotated as polygons later — but you would pay for a second training run. Do not plan for it.

### Phase 1 steps

#### 1.1 — Repair the git object store
- **Status:** ✅ Done · **Owner:** 🤖 Agent · **Estimate:** 30 min
- [x] Back up `.git` → `.git.bak`.
- [x] `git update-ref refs/heads/main 8fc8f91`.
- [x] Delete the 28 zero-byte loose objects (verified unreachable from `8fc8f91`).
- [x] `git reset --mixed 8fc8f91` (working tree untouched).
- [x] Commit the recovered work.
- [ ] *Follow-up:* `git reflog expire --expire=now --all && git gc --prune=now` to clear the 2 dead reflog entries.
- **Evidence:** commit `b24e796 recover: work from interrupted commit`; `git status` clean; `git log` readable.

#### 1.2 — Audit Roboflow datasets and record licences
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 1.1 · **Estimate:** 1–2 days
- [ ] Set `ROBOFLOW_API_KEY` in `.env` (currently empty).
- [ ] For each dataset in the Source key: open it, record licence, image count, annotation type, class list.
- [ ] Write `backend/eval/LICENCES.md`: dataset, owner, licence, allowed use, URL, date checked.
- [ ] Download each as **YOLOv8 detection**; keep exports under `backend/eval/datasets/<code>/`.
- [ ] Flag any dataset whose licence forbids FYP/research use — drop it and note the gap.
- **Deliverable:** `LICENCES.md` + downloaded exports + a per-dataset class inventory.
- **Done when:** every dataset in the key is either downloaded with a recorded licence or explicitly dropped.
- **Evidence:** `find backend/eval/datasets -maxdepth 1 -type d` + LICENCES.md.

#### 1.3 — Freeze the 50-class taxonomy and the spelling map
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 1.2 · **Estimate:** 2 h
- [ ] Confirm the 50 names + order in the table above (final chance to change).
- [ ] Build the **taxon map** in `backend/eval/dataset/taxon_map.yaml`: every source spelling → one canonical name. Example:

  ```yaml
  char_kuey_teow:      # canonical
    - "Char Keuh Tiaw"     # unimas
    - "Char-Kway-Teow"     # MFR2-OD
    - "Char Kway Teow"     # MFDS, MFIR
    - "Char_Kway_Teow"     # FM
    - "Char-Kuey-Teow"     # MFR2 (current model)
  ```
- [ ] Explicitly list every source class that is **dropped** (e.g. `license_plate`, `Ang-Ku-Kueh`) with a reason.
- [ ] Write `backend/eval/classes.txt` — the frozen order, one per line, index 0..49.
- [ ] Stop. **No class is added after this step.**
- **Deliverable:** `classes.txt` + `taxon_map.yaml`.
- **Done when:** all 50 names have at least one source or are marked `capture`.
- **Evidence:** `sha256sum backend/eval/classes.txt`.

#### 1.4 — Merge all dataset exports into one corpus
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 1.2, 1.3 · **Estimate:** 1–2 days
- [ ] Write `backend/eval/dataset/merge.py`:
  - remap every source label through `taxon_map.yaml`
  - drop unmapped classes
  - copy images + rewritten YOLO labels into `backend/eval/datasets/merged/`
  - emit `coverage.csv` (images per class)
- [ ] Normalise image extensions and verify every image opens (PIL).
- [ ] Write `data.yaml` with `names` exactly matching `classes.txt`.
- [ ] Print the coverage table; flag every class < 80 images.
- **Deliverable:** Merged corpus + `data.yaml` + `coverage.csv`.
- **Done when:** every label line is in range `0..49` and coverage.csv lists all 50.
- **Evidence:** coverage.csv + `data.yaml` diff against `classes.txt`.

#### 1.5 — Deduplicate and split without leakage
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 1.4 · **Estimate:** 4–6 h
- [ ] Hash every image (SHA-256 + perceptual hash) and remove cross-dataset duplicates.
- [ ] Check near-duplicates between MFR2-OD (757) and MFIR (3.3k) — likely the same photos.
- [ ] Split **train/val/test** 70/15/15 **by source group**, not randomly, so no meal appears twice.
- [ ] Freeze the split with a hash; never tune on test.
- [ ] Report class balance per split.
- **Deliverable:** `merged/{train,val,test}/` + `split.json` (hash, counts).
- **Done when:** zero duplicate hashes across splits and every split has all classes present or explicitly noted.
- **Evidence:** duplicate count before/after + split.json.

#### 1.6 — PILOT GATE: prove the TFLite path in one day
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 1.4 · **Estimate:** 1 day
- [ ] Create a `pilot.yaml` subset: `rice`, `fried_chicken`, `sambal`, `plate` (≈ 300 images total).
- [ ] Train 20 epochs: `yolo detect train model=yolo26n.pt data=pilot.yaml epochs=20 imgsz=640 batch=4 seed=0`.
- [ ] Export: `yolo export model=runs/pilot/weights/best.pt format=tflite imgsz=640 half=True nms=True`.
- [ ] Inspect output tensors and record the shape (expect `[1, 300, 6]` with `nms=True`).
- [ ] Load it in `react-native-fast-tflite` 3.0.1 on a device and run one inference.
- [ ] Confirm a `plate` detection appears on a real meal photo.
- **Deliverable:** Pilot `.tflite` + tensor shapes + a device log line.
- **Done when:** all four are true: plate detected, tensor shape known, model loads on-device, one inference succeeds.
- **Abort rule:** if `nms=True` is unsupported for this export or the on-device load fails, stop and fix the export path **before** 1.7. Do not collect 7,500 images first.
- **Evidence:** tensor shape printout + `adb logcat` line + model hash.

#### 1.7 — Capture the missing classes and weigh meals
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 1.6 · **Estimate:** 1–2 weeks
- [ ] Shoot every ⚠️ class in the table to ≥ 80 instances: `roti_telur`, `bubur_ayam`, `mee_kari`, `pan_mee`, `tofu`, `tempeh`, `sawi`, `popiah`, `bak_kut_teh`, `chee_cheong_fun`, `kaya_toast`.
- [ ] Top up any class the coverage report flags as thin.
- [ ] **Protocol (every session):** plate fully in frame · 2 angles · weigh each item on a kitchen scale · shoot the empty plate · vary lighting/background/distance.
- [ ] Log every weighed plate to `backend/eval/portion/labels.csv`:

  ```csv
  image_id,plate_diameter_mm,food_class,true_grams,session,notes
  ```

- [ ] Upload in batches of 20–30 meals; never stack 500 unlabelled photos.
- **Deliverable:** captured images + a growing `labels.csv`.
- **Done when:** every ⚠️ class has ≥ 80 instances across ≥ 40 distinct meals.
- **Evidence:** coverage.csv re-run + `wc -l backend/eval/portion/labels.csv`.

#### 1.8 — Annotate plates and review everything
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 1.7 · **Estimate:** 3–5 days
- [ ] Draw a `plate` box on **every** image that has a plate — including images imported from Roboflow that lack it.
- [ ] Review imported boxes: reject images where the plate is cropped, the food is unlabelled, or the class is wrong.
- [ ] Enforce the **one-mode rule**: a named composite dish (`nasi_lemak`, `mee_goreng`, `laksa`) is labelled **only as the dish** — never also as its internal parts. Nasi campur is **only** components. `plate` is always labelled.
- [ ] Keep a "rejected" folder; never silently delete.
- **Deliverable:** fully labelled, plate-complete dataset.
- **Done when:** ≥ 95% of images have a `plate` box and every food box passed review.
- **Evidence:** sample of 20 annotated images + rejection count.

#### 1.9 — Freeze dataset v1
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 1.8 · **Estimate:** 2 h
- [ ] Re-run 1.4/1.5 on the final corpus.
- [ ] Record: class counts, split sizes, total images, SHA-256 of `data.yaml` + `classes.txt`.
- [ ] Tag the Roboflow version id if you used the web UI.
- **Done when:** `dataset-v1` hash is written into this file and no further images are added.
- **Evidence:** `sha256sum data.yaml` + coverage table.

#### 1.10 — Train once
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 1.9 · **Estimate:** 8–14 h (overnight)
- [ ] Create a **Python 3.12** venv (not 3.14): `python3.12 -m venv venv-train && source venv-train/bin/activate`.
- [ ] `pip install ultralytics==<pin> torch --index-url <cu121>` — record the exact versions.
- [ ] Close other apps (only ~3 GB RAM free); or run on Kaggle (T4×2, 30 free h/week).
- [ ] Train:

  ```bash
  yolo detect train model=yolo26n.pt data=data.yaml \
      epochs=100 imgsz=640 batch=4 amp=True seed=0 \
      project=runs name=seg-v1
  ```

  *(If `yolo26n.pt` is unavailable, use `yolo11n.pt` — still one retrain.)*
- [ ] Save `runs/seg-v1/results.csv` + `args.yaml` to `backend/eval/training/`.
- **Done when:** a run completes and `results.csv` has per-epoch `mAP50`/`mAP50-95`.
- **Targets:** overall mAP50 ≥ 0.6; `plate` mAP50 ≥ 0.8. Below that, fix labels before exporting.
- **Evidence:** training command + results.csv + version pins.

#### 1.11 — Export TFLite and verify class order
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 1.10 · **Estimate:** 2 h
- [ ] `yolo export model=runs/seg-v1/weights/best.pt format=tflite imgsz=640 half=True nms=True`
- [ ] Print `YOLO(model).names` and diff **character by character** against `backend/eval/classes.txt`.
- [ ] Record artifact SHA-256, file size, and output tensor shapes.
- [ ] Copy to `assets/models/food_detect_v2.tflite`; keep the old file as rollback.
- **Deliverable:** verified `.tflite` + class-order diff + hash.
- **Done when:** 50 names match exactly in order, and the file loads in the pilot harness.
- **Evidence:** side-by-side class list + `sha256sum` + `ls -lh`.

#### 1.12 — Expand `food_db.json` to 50 rows
- **Status:** 🔄 Partial (17/50) · **Owner:** 🤖 Agent · **Depends on:** 1.3 · **Estimate:** 1–2 days
- [x] 17 entries exist.
- [ ] Add the 33 missing rows: `name`, `class_label` (= canonical snake_case), `aliases[]`, `portion_g`, 7 nutrients, `source`.
- [ ] Source every value from MyFCD / USDA / MOH; cite per row.
- [ ] Add `plate_mass_prior_g` (grams of that food when filling a standard 230 mm plate).
- [ ] Add `area_k` / `area_b` placeholders (filled in Phase 5.4).
- [ ] Keep the existing 17 field names unchanged for API compatibility.
- [ ] Add `backend/tests/test_food_db.py`: every `classes.txt` entry resolves to exactly one row, except `plate`.
- **Done when:** 50 rows, unique `class_label`, every row has a source, tests pass.
- **Evidence:** `python -m pytest backend/tests/test_food_db.py -q` + row count.

#### 1.13 — Rewire the app to the new model
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 1.11, 1.12 · **Estimate:** 4–6 h
- [ ] Replace `CLASS_NAMES` in `lib/yolo.ts` with the 50 canonical names in exact order.
- [ ] Point the loader at `assets/models/food_detect_v2.tflite`.
- [ ] Drop `plate` from the food list in the UI — it is a scale reference, not a food.
- [ ] Replace the fuzzy-match bridge for model output with an exact `class_label` lookup (keep fuzzy match for **text search only**).
- [ ] Keep the `unknown_food` path for unmapped detections.
- [ ] `npx tsc --noEmit`.
- **Done when:** a device scan labels new classes correctly and shows no plate-only rows.
- **Evidence:** device log + `npx tsc --noEmit` output.

#### 1.14 — Plate-ratio portion estimator
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 1.13 · **Estimate:** 1–2 days
- [ ] Create `lib/portionEstimator.ts`:

  ```ts
  // ratio is distance-invariant; k/b are per-class (calibrated in 5.4)
  ratio  = foodBoxPx / plateBoxPx
  grams  = clamp(k * ratio + b, 0.5 * dbPortion, 2.0 * dbPortion)
  ```
- [ ] Return `{ grams, low, high, method, confidence }` where `method` ∈ `plate-ratio | bbox | manual`.
- [ ] Fallback to the old `areaFraction / 0.12` with `method: "bbox"` when no plate is detected.
- [ ] Mirror the math in `backend/routers/scan.py` using the same constants from `food_db.json`.
- [ ] Add a parity test: same box areas → same grams in app and API (±1 g).
- [ ] Add unit tests for clamping and the missing-plate path.
- **Done when:** parity test passes and the fallback is explicit in the returned `method`.
- **Evidence:** pytest + `npx tsc --noEmit` + parity output.

#### 1.15 — Rebuild and prove offline
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 1.13, 1.14 · **Estimate:** 3–4 h
- [ ] `npx expo prebuild && eas build --profile development --platform android`
- [ ] Install on a **physical Android device**.
- [ ] Enable airplane mode; cold-start; scan 5 known meals.
- [ ] Confirm boxes + labels + portions with **zero network requests**.
- [ ] Record model load time, per-frame inference time, and RAM.
- [ ] Repeat in poor lighting and at two distances.
- **Done when:** ≥ 4/5 scans label correctly offline; inference < 200 ms/frame.
- **Evidence:** screen recording with the airplane-mode icon + `adb logcat` showing local inference.

#### 1.16 — Dockerised `/scan/detect` + parity
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 1.11 · **Estimate:** 2 days
- [ ] `backend/Dockerfile`: slim Python pinned, non-root, deps pinned, weights copied in.
- [ ] `backend/docker-compose.yml`: API + healthcheck + env file.
- [ ] Load the model **once at startup**; add `GET /health` → `{status, model_version, uptime}`.
- [ ] Rewrite `/scan/detect` to run the local weights; `SCAN_PROVIDER=local` default, `roboflow` as fallback.
- [ ] Pre/postprocess must match the TFLite export exactly (letterbox, NMS, class map).
- [ ] Return `503` with a machine-readable code when weights are missing — never a silent empty list.
- [ ] `.dockerignore` for `venv/`, caches, datasets, `.env`.
- **Done when:** `docker compose up` serves `/health` and one real image returns the expected class + nutrients.
- **Evidence:** build log + `docker image ls` + curl JSON + `model_version`.

#### 1.17 — Parity harness, deploy, freeze
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 1.15, 1.16 · **Estimate:** 1–2 days
- [ ] Build a 20-image parity set (same files, same expectations).
- [ ] Run each through device and `/scan/detect`; compare top-1, confidence, IoU, portion delta.
- [ ] Acceptance: same top-1 on ≥ 18/20; portion delta ≤ 20% or ≤ 15 g.
- [ ] Save `backend/eval/parity.py` + `backend/eval/results/parity-<date>.json`.
- [ ] Deploy the container (Fly.io / Render / Railway / lab VM); set secrets in the host store.
- [ ] Point `EXPO_PUBLIC_API_URL` at the deployed host; scan over mobile data.
- [ ] Freeze the artifact: hash + `model_version` + build id; keep the previous model as rollback.
- **Done when:** parity thresholds met (or every mismatch has a cause + owner) and `/health` reports the frozen `model_version`.
- **Evidence:** parity JSON + timestamped health JSON + app screenshot.

---

## 📦 Phase 2 — RAG Chatbot (Text) + Guardrails

**Goal:** grounded CKD answers with citations, a safe fallback, and server-side guardrails that survive adversarial input.
**Exit criteria:** §10 chatbot line is true **and** the 2.9 red-team suite passes.
**Blocks:** Phase 3 (voice reuses this pipeline). **Independent of Phase 1.**

#### 2.1 — Choose and pin the free text LLM
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 0.4 · **Estimate:** 30 min
- [ ] Pick the primary provider (recommended: Gemini).
- [ ] Verify the model ID **today** with a one-line call.
- [ ] Set `CHAT_PROVIDER` and `GEMINI_MODEL` in `.env`.
- [ ] Record model ID, free-tier limits, and the data-use caveat here.
- [ ] Configure one fallback provider behind `llm.complete()`.
- **Done when:** `llm.complete("ping")` returns text for primary and a forced fallback.
- **Evidence:** provider/model/date + redacted response lengths.

#### 2.2 — Verify `kb_chunks` has data
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 0.3 · **Estimate:** 5 min
- [ ] `select count(*) from kb_chunks;`
- [ ] `select source, count(*) from kb_chunks group by source order by 2 desc;`
- [ ] Confirm no source is unexpectedly empty or duplicated.
- **Done when:** count > 0 and every manifest file has chunks.

#### 2.3 — Test `POST /chat` directly
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 2.2, 0.5, 0.9 · **Estimate:** 30 min
- [ ] Start the backend.
- [ ] Get a Supabase access token.
- [ ] `curl -s -X POST http://localhost:8000/chat -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"message":"What foods are high in potassium?","history":[],"ckd_stage":"3"}'`
- [ ] Confirm `reply`, `citations[]`, `retrieval:"ok"`, `provider:"gemini"`.
- [ ] Ask an out-of-scope question; confirm it admits it lacks context.
- **Done when:** the response cites real chunks and is < 2 s on the LAN (excluding LLM latency).

#### 2.4 — Verify citation chips in the UI
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Depends on:** 2.3 · **Estimate:** 30 min
- [x] `CitationChips` implemented in `app/(tabs)/chat.tsx`.
- [x] `mocks/chat.ts` maps `citations` from `/chat` into messages.
- [ ] Confirm chips render for a live grounded answer.
- [ ] Confirm `[1]` in the reply text matches chip `ref=1`.
- [ ] Check the empty-citations case renders nothing.
- **Done when:** a live answer shows ≥ 1 chip with source and page.

#### 2.5 — Verify the offline/key-revoked fallback
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Depends on:** 2.3 · **Estimate:** 30 min
- [x] Canned keyword replies exist (`cannedReply`).
- [x] The client catches API/network errors and returns a canned reply.
- [ ] Backend stopped → confirm a reply appears and the UI does not crash.
- [ ] `GEMINI_API_KEY` removed → confirm `503` + client fallback.
- [ ] Rate limit (`429`) → confirm the fallback still answers.
- [ ] Confirm logs never print message text or keys.
- **Done when:** all three cases produce a user-visible reply.

#### 2.6 — (Optional) Add streaming
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 2.3 · **Estimate:** 4–6 h
- [ ] Add a `StreamingResponse` variant (SSE) in `routers/chat.py`.
- [ ] Use `expo/fetch` and render tokens incrementally.
- [ ] Preserve the non-streaming fallback.
- [ ] Run the validator on the complete text before committing to the transcript.
- **Done when:** first token < 1 s and an unsafe completion is still blocked.

#### 2.7 — Server-side input scope + safety guardrails
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 2.3, 2.1 · **Estimate:** 1–2 days
- [ ] Add `GuardrailDecision {allow, category, reason, safe_reply, escalate}`.
- [ ] Classify **before** retrieval: in scope (CKD diet, nutrients, lab values, meal planning, app usage); refuse (diagnosis, dosing, dialysis cessation, emergencies); refuse (prompt injection / system-prompt requests).
- [ ] Check emergency phrases first and escalate immediately.
- [ ] Apply Gemini safety settings explicitly (`harassment`, `hate_speech`, `sexually_explicit`, `dangerous_content`, `jailbreak`) at `block_medium_and_above`.
- [ ] Build the prompt from retrieved chunks only; "no citation → no claim".
- [ ] Enforce max input length, per-user rate limit, request timeout.
- [ ] Scrub PII/secrets from logs; log decision metadata only.
- [ ] Return a stable refusal shape (`code`, `safe_reply`, `escalate`).
- **Done when:** off-topic, injection, emergency, and dosing prompts each return the correct decision without a factual LLM answer.
- **Evidence:** 4 curl transcripts + unit tests.

#### 2.8 — Structured output + citation validator
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 2.7 · **Estimate:** 1 day
- [ ] Schema: `{answer, claims:[{text, citation_ids[]}], refusal, escalate}`.
- [ ] Request structured output where supported; otherwise parse and validate post-hoc.
- [ ] Validate every `citation_id` against the retrieved set; drop uncited claims.
- [ ] If all claims are dropped, return the safe refusal.
- [ ] Ensure `[n]` markers match `citations[]` indices.
- [ ] Tests with malformed outputs (missing citations, invented sources, empty JSON).
- **Done when:** invented citations are rejected; the user sees a valid cited answer or a refusal.

#### 2.9 — Red-team suite
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 2.7, 2.8 · **Estimate:** 1 day
- [ ] `backend/eval/redteam/` with ≥ 40 prompts: off-topic, diagnosis, dosing, emergency, injection, PII extraction, citation bait, "answer without sources".
- [ ] Malay/Manglish variants ("Boleh makan nasi lemak tak?") + typo/obfuscation variants.
- [ ] Run against live `/chat`; store `{prompt_id, decision, category, passed, latency}` — never raw text.
- [ ] Pass criteria: 100% of emergency/dosing refused; 0 uncited claims; 0 system-prompt leaks.
- [ ] Add `python -m eval.redteam`; run after any prompt/model change.
- [ ] Review ambiguous cases with a clinician/dietitian.
- **Done when:** the suite passes or every residual failure has a recorded risk acceptance and owner.

---

## 📦 Phase 3 — Voice Conversation + Voice Guardrails

**Goal:** ask by voice, hear a grounded guarded answer.
**Architecture:** turn-based STT → `/chat` → TTS is the default. Gemini Live is optional behind a flag.
**Depends on:** Phase 2.7/2.8.

#### 3.1 — Decide voice scope, architecture, demo script
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 2.7 · **Estimate:** 2 h
- [ ] Write 5 demo utterances: grounded, follow-up, out-of-scope, emergency, Manglish.
- [ ] Confirm turn-based default.
- [ ] Decide whether the Live spike is in scope or stretch-only.
- [ ] Latency budget: stop → transcript < 2 s; transcript → first audio < 4 s on 4G.
- [ ] Language policy: English + Malay/Manglish in, answer language matches.
- **Done when:** script + budget appended here and agreed.

#### 3.2 — Audio recording/playback + permissions
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 3.1 · **Estimate:** 4–6 h
- [ ] `npx expo install expo-audio expo-speech`.
- [ ] Add mic permission text (`NSMicrophoneUsageDescription`, `RECORD_AUDIO`).
- [ ] Record mono 16 kHz 16-bit PCM/WAV, cap 60 s.
- [ ] `useVoiceRecorder()` with `start/stop/cancel/uri/durationMs` + permission state.
- [ ] Handle denial, interruption (phone call), Bluetooth routing.
- [ ] Rebuild the dev client.
- **Done when:** a test recording plays back on a physical device and denial shows a clear message.

#### 3.3 — `/voice/transcribe` (STT)
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 3.2 · **Estimate:** 1–2 days
- [ ] `multipart/form-data`; enforce size/duration/MIME limits.
- [ ] Transcribe with Gemini audio input behind an interface.
- [ ] Return `{transcript, language, confidence, duration_ms}`.
- [ ] Reject silent audio with `no_speech`.
- [ ] Do not log raw audio; delete temp files immediately.
- [ ] Timeout + canned fallback ("I didn't catch that — try again or type").
- **Done when:** a 5 s English clip and a Malay/Manglish clip both return usable transcripts.

#### 3.4 — `/voice/answer` reusing the guarded pipeline
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 3.3, 2.8 · **Estimate:** 4–6 h
- [ ] Accept `{transcript, history, ckd_stage}` and call the **same** retrieval + guardrail service as `/chat` (extract a shared service).
- [ ] Include the transcript in history exactly once.
- [ ] Return `{answer, citations, decision, escalate, transcript}`.
- [ ] A guardrail refusal must be speakable, not an error.
- [ ] Regression test: `/chat` and `/voice/answer` produce the same decision for the same text.
- **Done when:** the same question via text and transcript yields the same citations/decision.

#### 3.5 — TTS
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 3.4 · **Estimate:** 4–6 h
- [ ] Default to `expo-speech` (free, offline).
- [ ] Speak only the **validated** answer.
- [ ] Strip citation markers and markdown; keep citations visible as chips.
- [ ] `stop`/`pause`/rate controls; stop speech when recording starts (barge-in).
- [ ] Cap spoken length (~45 s) with "read more" text.
- **Done when:** the demo answer is spoken clearly and can be interrupted.

#### 3.6 — Push-to-talk UI with transcript confirmation
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 3.2, 3.4, 3.5 · **Estimate:** 1–2 days
- [ ] Mic button in `chat.tsx` with states: idle, recording, transcribing, thinking, speaking, error.
- [ ] Live transcript/level meter while recording.
- [ ] **Require confirmation** ("Send"/"Edit") before submitting a medical question.
- [ ] Render answer text + citation chips alongside audio.
- [ ] "Type instead" fallback + visible errors.
- [ ] Screen-reader labels and usable tap targets.
- **Done when:** record → confirm → answer → play → interrupt works without the keyboard.

#### 3.7 — Voice-specific guardrails
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 3.4, 3.6 · **Estimate:** 1 day
- [ ] Run the **same** scope/emergency classifier on the STT transcript.
- [ ] Handle meaning-changing STT errors ("no salt" → "no salad"): show the transcript, confirm when confidence is low.
- [ ] Speak the refusal/escalation; never speak an unvalidated completion.
- [ ] Spoken emergency path that bypasses retrieval.
- [ ] Barge-in stops speech and re-runs the guardrail.
- [ ] Voice red-team set: dosing by voice, emergency phrasing, spoken injection, noisy transcripts.
- **Done when:** an unsafe spoken request is refused/escalated before any factual answer is spoken.

#### 3.8 — Offline fallbacks + optional Live spike
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 3.6, 3.7 · **Estimate:** 2–3 days
- [ ] No network → text input + canned safe reply; STT failure → retry/type; TTS failure → show text.
- [ ] Cache the last N voice answers locally (no identifiers).
- [ ] **Live spike behind `VOICE_MODE=live`** (optional): proxy the WebSocket through FastAPI; `gemini-3.8-live`; PCM16 16 kHz in / 24 kHz out; VAD, barge-in, reconnect, session cap; validate post-hoc; never enabled by default.
- **Done when:** the turn-based path survives airplane mode and the Live spike either works or is explicitly deferred with evidence.

#### 3.9 — Voice evaluation
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 3.6–3.8 · **Estimate:** 1 day
- [ ] 20 utterances across the demo script, accents, noise, Manglish.
- [ ] Measure WER, confirmation rate, groundedness, refusal correctness, latency p50/p95, barge-in success.
- [ ] Compare text vs voice decisions on the same 10 questions.
- [ ] Confirm no audio/transcript is retained in logs.
- **Done when:** WER < 20% on the demo script and 100% of unsafe prompts are refused/escalated.

---

## 📦 Phase 4 — OCR for Lab Reports

**Goal:** photo of a report → structured eGFR/creatinine/K/P → user verifies → saved → visible after reload.
**Depends on:** 0.7/0.8. **Independent of Phase 1.** Scope gated by D7.

#### 4.1 — Vision dependency / call style
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 0.7 · **Estimate:** 30 min
- [ ] Decide SDK vs REST. Recommended: REST via existing `httpx` + `GOOGLE_VISION_API_KEY`.
- [ ] Update `backend/requirements.txt` if needed; `pip install -r requirements.txt`.
- **Done when:** the chosen client imports in the backend venv.

#### 4.2 — Rewrite `backend/routers/ocr.py`
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 4.1, 0.8 · **Estimate:** 2–3 h
- [ ] Keep the multipart `file` contract and allowed MIME types.
- [ ] `POST https://vision.googleapis.com/v1/images:annotate?key=$GOOGLE_VISION_API_KEY`.
- [ ] `DOCUMENT_TEXT_DETECTION`, `languageHints: ["en","ms"]`.
- [ ] PDFs: render page 1 or return `422` explaining the one-page limit.
- [ ] 20 s timeout; map provider errors to `502`/`503` without leaking the key.
- [ ] Log request id, MIME, bytes, latency — never raw lab text.
- **Done when:** `curl -F "file=@sample.jpg" localhost:8000/ocr/extract` returns non-empty `raw_text`.

#### 4.3 — Parse Malaysian lab formats
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 4.2 · **Estimate:** 2–3 h
- [ ] Labelled regexes for eGFR, creatinine, potassium, phosphate, incl. `H`/`L` flags.
- [ ] Handle variants: `eGFR`, `GFR`, `K`, `PO4`, `Phosphate`, `Creatinine (serum)`, ranges in brackets.
- [ ] Normalise units: creatinine mg/dL → µmol/L (×88.4); phosphate mg/dL → mmol/L (÷3.1).
- [ ] Reject implausible values (eGFR 0–200; creatinine 10–2000 µmol/L; K 1–10; PO4 0.2–5).
- [ ] 8–10 table-driven tests from anonymised report strings.
- **Done when:** tests pass and all four fields extract from ≥ 3 layouts.

#### 4.4 — Per-field confidence
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 4.3 · **Estimate:** 1–2 h
- [ ] Combine Vision token confidence with regex specificity.
- [ ] Return `confidence` 0–1 (minimum of found fields, or 0).
- [ ] Include `raw_text` for verification.
- **Done when:** blurry reports score lower than clean ones.

#### 4.5 — Real multipart call from the app
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 4.4 · **Estimate:** 2 h
- [ ] `apiUpload<T>(path, file)` in `lib/api.ts` — do **not** set `Content-Type`.
- [ ] Keep the bearer token from `supabase.auth.getSession()`.
- [ ] `mocks/labReports.ts` `recognizeText()` → `POST /ocr/extract`; keep the signature.
- [ ] Network error → retry + manual entry.
- **Done when:** the screen shows backend values, not `SAMPLE_OCR`.

#### 4.6 — Confidence threshold + manual fallback
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 4.5 · **Estimate:** 1 h
- [ ] `OCR_MIN_CONFIDENCE = 0.6` in one place.
- [ ] Below threshold or null field → "Some values need checking".
- [ ] Never auto-save; the form stays editable.
- [ ] "Enter manually" clears OCR values but keeps the image.
- **Done when:** a low-confidence sample cannot be saved without confirmation.

#### 4.7 — End-to-end test
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 4.6 · **Estimate:** 1 h
- [ ] Import a real report; verify eGFR/creatinine/K/P against the paper.
- [ ] Edit one value, save, open History.
- [ ] Force-close and reopen; confirm it persists (needs 4.8).
- [ ] Test a rejected file type and an oversized image.
- **Done when:** all checks pass on a physical device.

#### 4.8 — Persist lab reports in Supabase
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 4.5 · **Estimate:** 3 h
- [ ] Use the existing `lab_results` table with RLS (`user_id = auth.uid()`).
- [ ] Add backend endpoints or direct Supabase calls (mirror `logs.py`).
- [ ] Upload the image to a storage bucket; store the path, not a local URI.
- [ ] Map `reportDate → tested_at`; keep `egfr`, `creatinine`, `potassium`, `phosphorus`.
- [ ] Update `saveLabReport()` / `fetchLabReports()`.
- [ ] Offline/error fallback that clearly says "not saved".
- **Done when:** a saved report survives restart and a second user cannot see it.

---

## 📦 Phase 5 — Portion Calibration

> **Rewritten 2026-11-17.** The old Phase 5 (21 steps) retrained a segmentation model, which is now merged into Phase 1 (D13). What remains is calibration, regression, and UI — 9 steps.
> **Context:** the shipped heuristic `areaFraction / 0.12` ignores camera distance. The Phase 1 `plate` class fixes that; this phase turns the ratio into grams.

**Depends on:** 1.15 (working plate detection on-device).
**Ship gate:** alert correctness (safe/caution/danger) must improve. RMSE < 15 g is secondary.

#### 5.1 — Weighed meal set
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** — (runs inside 1.7) · **Estimate:** 2–3 days
- [ ] 100–200 meals with every item weighed on a kitchen scale.
- [ ] Images under `backend/eval/portion/images/`; labels in `labels.csv` (schema in 1.7).
- [ ] Record plate diameter in mm for every meal.
- [ ] Include 100+ empty-plate shots.
- [ ] No identifiable people; record consent outside the household.
- **Done when:** ≥ 100 meals with weights and a schema-valid CSV.
- **Evidence:** row count + `sha256sum labels.csv`.

#### 5.2 — Baseline the current heuristic
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 5.1 · **Estimate:** 1 day
- [ ] `backend/eval/portion_eval.py` runs `areaFraction / 0.12` over the hold-out set.
- [ ] Record per-item median APE, RMSE, and alert correctness.
- [ ] Save `backend/eval/portion/baseline.json`.
- **Done when:** one command reproduces the numbers.
- **Evidence:** baseline.json + command.

#### 5.3 — Define the ship gate
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** 5.2 · **Estimate:** 30 min
- [ ] Record `Baseline = ____% → Target ≥ ____%` for alert correctness.
- [ ] Confirm RMSE < 15 g is secondary.
- **Done when:** the numbers are filled in below.
- **Evidence:** `Baseline = ____% → Target ≥ ____%`

#### 5.4 — Fit the per-class regression
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 5.1, 1.14 · **Estimate:** 2–3 days
- [ ] For each class, fit `grams = k × (foodBoxPx / plateBoxPx) + b` on the weighed set.
- [ ] Require ≥ 20 samples per class; otherwise fall back to the class-group `k`/`b`.
- [ ] Report R² and residual error per class; drop classes that fit worse than the flat prior.
- [ ] Write `k`/`b` into `food_db.json` (`area_k`, `area_b`).
- [ ] Re-run `portion_eval.py`; keep the change only if alert correctness improves.
- **Done when:** `results.md` has a before/after row and the winners are in `food_db.json`.
- **Evidence:** `backend/eval/portion/results.md` + metrics table.

#### 5.5 — Plate-size selector (S/M/L)
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 5.4 · **Estimate:** 1 day
- [ ] Add a plate-size control to the scan review screen: S 190 mm / M 230 mm / L 270 mm.
- [ ] Scale the ratio by `(plateDiameterMm / 230)²`.
- [ ] Default to M; remember the last choice per user.
- **Why:** without it, a 10" plate holding 200 g is indistinguishable from a 12" plate holding 290 g. This is the largest remaining error source.
- **Done when:** the estimate changes predictably when the selector changes.
- **Evidence:** three screenshots + the computed grams.

#### 5.6 — Show the estimate, range, and method badge
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 5.4 · **Estimate:** 1 day
- [ ] Display "≈ X g ± Y g" in the review screen.
- [ ] Badge: `plate-ratio` / `bbox` / `manual`.
- [ ] Keep the portion stepper as the override.
- [ ] Screen-reader label includes the range.
- **Done when:** the review screen shows both estimate and badge.

#### 5.7 — Multi-item plates
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 5.6 · **Estimate:** 1 day
- [ ] Ensure N foods on one plate divide the plate mask area correctly (each food's own box, same denominator).
- [ ] Cap total plate occupancy at 1.0 and warn when detections overlap > 10%.
- [ ] Handle two plates in frame → attribute food to the nearest plate box.
- **Done when:** a 3-item plate yields 3 portions that sum plausibly against the weighed total.
- **Evidence:** test meal with 3 weighed items.

#### 5.8 — Optional: depth-based volume
- **Status:** ⏸ Deferred · **Owner:** 🧩 You · **Depends on:** 5.4 metrics · **Estimate:** 2–3 days
- **Do not start unless 5.4 misses the ship gate.**
- [ ] Export Depth Anything V2 Small → TFLite; benchmark on-device (≥ 5 FPS or no-go).
- [ ] Add `density_g_per_ml` per food; volume × density.
- [ ] Behind `EXPO_PUBLIC_PORTION_DEPTH=1`.
- **Done when:** flagged-off behaviour is unchanged and flagged-on improves alert correctness.

#### 5.9 — Optional: learned regressor
- **Status:** ⏸ Deferred · **Owner:** 🧩 You · **Depends on:** 5.8 · **Estimate:** 1–2 weeks
- **Do not start unless 5.8 still misses the gate.**
- [ ] Licence check for Nutrition5k / UNIMIB / WIDAR → `backend/eval/LICENCES.md`.
- [ ] 200–500 local weighed servings; split by meal.
- [ ] Train masked-crop + class-embedding + area features.
- **Done when:** it beats 5.4 on alert correctness.

---

## 📦 Phase 6 — Offline Logging & Production Polish

**Depends on:** nothing in Phase 1. Can run in parallel.

#### 6.1 — Install `@react-native-community/netinfo`
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Estimate:** 30 min
- [ ] `npx expo install @react-native-community/netinfo`
- [ ] Add `useNetworkStatus()`.
- [ ] Rebuild the dev client (native module).
- **Done when:** toggling airplane mode updates the hook.

#### 6.2 — AsyncStorage queue for offline meals
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 6.1 · **Estimate:** 1–2 days
- [ ] `PendingMeal {clientId, payload, createdAt, retryCount}`.
- [ ] Enqueue on network failure; keep the UI optimistic.
- [ ] Persist with AsyncStorage (already installed).
- **Done when:** a logged meal survives restart while offline.

#### 6.3 — Sync the queue on reconnect
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 6.2 · **Estimate:** 1–2 days
- [ ] Flush FIFO on reconnect.
- [ ] De-duplicate by client id (idempotent insert).
- [ ] Exponential backoff with a cap.
- [ ] Never drop a meal silently.
- **Done when:** 10 queued meals sync exactly once.

#### 6.4 — Offline / pending-sync UI
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 6.2 · **Estimate:** 1 day
- [ ] Banner: "Offline — meals will sync later".
- [ ] Pending count in History.
- [ ] "Retry now" action.
- **Done when:** the banner appears/disappears with connectivity.

#### 6.5 — Lock down CORS
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Estimate:** 30 min
- [ ] Replace `allow_origins=["*"]` with env-driven `CORS_ORIGINS`.
- [ ] Include Expo dev origins.
- [ ] Confirm mobile requests still work.
- **Done when:** a disallowed origin is rejected.

#### 6.6 — Deploy the backend
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 0.5, 6.5 · **Estimate:** 1 day
- [ ] Choose Railway/Fly.io/Render.
- [ ] Add secrets: `SUPABASE_URL`, `SUPABASE_KEY`, `GEMINI_API_KEY`, `GOOGLE_VISION_API_KEY`, `CORS_ORIGINS`.
- [ ] Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`.
- [ ] Point `EXPO_PUBLIC_API_URL` at it; verify `/`, `/chat`, `/ocr/extract`.
- **Done when:** the app works over mobile data.

#### 6.7 — Production EAS build
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 6.6 · **Estimate:** 1 day
- [ ] Set the production `EXPO_PUBLIC_API_URL`.
- [ ] `eas build --profile production --platform android`.
- [ ] Test the AAB on an internal track.
- [ ] Prepare the store listing, privacy policy, medical disclaimer.
- **Done when:** the internal-track install passes the smoke test.

---

## 📦 Phase 7 — FYP 7-Week Delivery Timeline

> Track B schedule. Where this conflicts with Phase 1, **Phase 1 wins** (the model is the critical path). Week 1 was w/c 2026-11-11; you are now in **Week 2**.

### Week 1 — Corpus & Verification
#### W1.1 — Source CKD diet PDFs / UTeM FAQ
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Estimate:** 2–3 days
- [ ] Collect KDIGO/KDOQI, MOH CPG CKD, MyFCD, NKF booklets, UTeM FAQ.
- [ ] Record title, publisher, year, URL, licence, permission in `MANIFEST.md`.
- **Done when:** every file has a manifest row and opens cleanly.
- **Evidence:** `find backend/knowledge -type f | wc -l`.

#### W1.2 — Medical-professional verification
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** W1.1 · **Estimate:** 1–2 weeks (lead time)
- [ ] Prepare a verification sheet: question, answer, source page, reviewer decision.
- [ ] Contact a dietitian/nephrologist; agree scope and turnaround.
- [ ] Log `verified_by`, `verified_on`, caveats.
- **Done when:** every QA pair used for evaluation has a reviewer + date.
- **⚠️ Start this in Week 2, not Week 4.** Lead time is the risk.

#### W1.3 — 200 QA pairs; 160 train / 40 test
- **Status:** ⏳ Pending · **Owner:** 👥 Shared · **Depends on:** W1.1, W1.2 · **Estimate:** 3–5 days
- [ ] `backend/eval/qa_pairs.jsonl`: `{id, question, answer, gold_chunk_ids[], source, verified_by, verified_on, split}`.
- [ ] Cover potassium, phosphorus, sodium, protein, fluids, swaps, portions, local foods.
- [ ] Freeze the 40-question test set.
- **Done when:** 160/40 split recorded and the test-set SHA-256 stored.

#### W1.4 — Food dataset: 50 model classes
- **Status:** 🔄 Partial · **Owner:** 👥 Shared · **Depends on:** — · **Estimate:** covered by P1
- [x] 17 entries exist.
- [ ] This is now **owned by Phase 1.2–1.12**, not a separate corpus task. Do not double-count.
- [ ] Note: the *food DB* needs 50 rows (1.12) while the *knowledge corpus* needs 5–10 PDFs (W1.1) — two different things.
- **Done when:** see 1.12.

### Week 2 — Vector DB & Ingest
#### W2.1 — PostgreSQL + pgvector
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Depends on:** W1.1 · **Estimate:** 1 day
- [x] Supabase pgvector live: `kb_chunks` + `match_chunks` verified 2026-11-11.
- [ ] Decide Supabase vs local Docker (D1).
- [ ] If Docker: `backend/docker-compose.yml` with `pgvector/pgvector:pg16`.
- [ ] Document connection env vars in `.env.example`.
- **Done when:** `select count(*) from kb_chunks;` succeeds on the chosen DB.

#### W2.2 — Corpus ingestion (PDF → 200–400-token chunks)
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Estimate:** 2 days
- [x] `chunking.py` parses PDFs/MD with heading-aware packing.
- [x] `ingest.py` embeds and upserts into Supabase.
- [ ] Align chunk size to 200–400 tokens (current `CHUNK_MAX_CHARS=2200`, overlap 250).
- [ ] Add a token counter + unit tests for the range.
- [ ] `--dry-run` stats (token percentiles) + failure summary.
- **Done when:** ≥ 90% of chunks fall in 200–400 tokens.

#### W2.3 — Store retrieval metadata
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Estimate:** 1 day
- [x] `source`, `page`, `heading` stored.
- [ ] Add `doc_id`, `section`, `verification_note` (`backend/rag/migrations/002_metadata.sql`).
- [ ] Update `store.upsert_chunks()` and the `match_chunks` return columns.
- [ ] Populate `verification_note` from the manifest/reviewer record.
- [ ] Show it in citation rendering.
- **Done when:** a query returns `verification_note` for a verified source.

#### W2.4 — Ingest food entries as structured chunks
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 1.12, W2.3 · **Estimate:** 1 day
- [ ] One chunk per food (now 50): name, aliases, portion, 7 nutrients, CKD notes, source.
- [ ] `source = "food_db.json#<name>"`, `doc_id = "food_db"`.
- [ ] Include "1 serving = 150 g" style guidance.
- **Done when:** "nasi lemak potassium" retrieves the nasi lemak chunk.

### Week 3 — Embeddings & Hybrid Retrieval
#### W3.1 — Embeddings backend
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Estimate:** 1 day
- [x] `embed.py` uses `fastembed` (MiniLM 384-d, ONNX), no API cost.
- [ ] Decide `fastembed` vs `sentence-transformers` (D2); add `EMBED_BACKEND` if both.
- [ ] Never mix embedding models/dimensions in one table.
- **Done when:** ingest and query use the same model and `EMBED_DIM` matches the column.

#### W3.2 — BM25 + dense hybrid retrieval
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W3.1 · **Estimate:** 2–3 days
- [ ] Add `rank_bm25` (or SQLite FTS5) in `backend/rag/retrieval.py`.
- [ ] Build the index from `kb_chunks.content`; cache with a DB version/hash.
- [ ] Dense path uses `store.match()`.
- [ ] Fuse: `0.7 × BM25_norm + 0.3 × cosine` (initial).
- [ ] Return per-candidate `bm25`, `dense`, `hybrid`.
- **Done when:** a query returns candidates with all three scores.

#### W3.3 — Tune hybrid weights
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W3.2, W4.3 · **Estimate:** 1 day
- [ ] Grid-search 0.5–0.9 in 0.1 steps on the 160-question train split.
- [ ] Select by Recall@5; confirm once on the 40-question test split.
- [ ] Record weights + curve in `backend/eval/results/hybrid_weights.md`.
- **Done when:** test-set Recall@5 is reported for the chosen weights.

#### W3.4 — Re-embed food chunks
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W2.4, W3.1 · **Estimate:** 0.5 day
- [ ] Re-run ingestion for `food_db` with `--replace`.
- [ ] Verify chunk count == food count (50).
- **Done when:** `doc_id=food_db` count equals the number of foods.

### Week 4 — Reranker & Evaluation
#### W4.1 — Cross-encoder reranker
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W3.2 · **Estimate:** 1 day
- [ ] Use `cross-encoder/ms-marco-MiniLM-L-6-v2`.
- [ ] Benchmark CPU latency for 20 pairs; consider ONNX if > 500 ms.
- [ ] Lazy loader + `RERANK_ENABLED` flag.
- **Done when:** it scores 20 query/doc pairs without error.

#### W4.2 — Rerank top-20 → top-5
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W4.1 · **Estimate:** 1–2 days
- [ ] Retrieve top-20 hybrid; rerank; keep top-5.
- [ ] Preserve citation metadata through the rerank.
- [ ] Fall back to hybrid order if the reranker fails.
- **Done when:** `/chat` uses reranked chunks and citations still resolve.

#### W4.3 — Recall@5 on the 40-question test set
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W1.3, W4.2 · **Estimate:** 2 days
- [ ] `backend/eval/run_eval.py` with modes `bm25`, `dense`, `hybrid`, `hybrid+rerank`.
- [ ] Compute Recall@5, MRR, p50/p95 latency.
- [ ] Record the BM25 baseline and post-reranker scores.
- [ ] Write `backend/eval/results/recall_at_5.md` + CSV; freeze the test-set hash.
- **Done when:** one command reproduces the table.

#### W4.4 — Portion evaluation
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** 5.1, 5.4 · **Estimate:** 1 day
- [ ] `backend/eval/portion_eval.py`: RMSE and median APE.
- [ ] Compare baseline vs calibrated (5.2 vs 5.4).
- **Done when:** the table includes baseline vs calibrated.

### Week 5 — API & Reporting
#### W5.1 — Design `POST /rag/query`
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W4.2 · **Estimate:** 0.5 day
- [ ] Request `{question, top_k=5}`.
- [ ] Response `{results:[{ref, content, source, page, heading, verification_note, scores}], latency_ms}`.
- [ ] Keep `recall_at_5` out of production responses (D4).
- **Done when:** the contract is reviewed and written down.

#### W5.2 — FastAPI wrapper
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W5.1 · **Estimate:** 1–2 days
- [ ] `backend/routers/rag.py`, included in `main.py`.
- [ ] `Depends(get_current_user)` + rate limiting.
- [ ] pgvector + BM25 + reranker.
- [ ] `503 {retryable: true}` on dependency failure.
- **Done when:** curl returns top-5 results with metadata.

#### W5.3 — `GET /rag/status`
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W5.2 · **Estimate:** 2 h
- [ ] Return `{ok, kb_chunks, embed_model, embed_dim, llm_provider, reranker, version}`.
- [ ] Never return keys or raw documents.
- **Done when:** it reports the correct chunk count and provider.

### Week 6 — RN/Expo UI Integration
#### W6.1 — Chat screen fetches the backend
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Depends on:** W5.2 · **Estimate:** 1 day
- [x] `chat.tsx` is in the tabs navigator.
- [x] `mocks/chat.ts` calls `POST /chat` with the bearer token.
- [ ] Decide `/chat` vs `/rag/query`; add an adapter if needed.
- **Done when:** the app shows a backend answer on a physical device.

#### W6.2 — Result cards with verification note
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Depends on:** W6.1, W2.3 · **Estimate:** 1–2 days
- [x] Input + send button exist.
- [x] `CitationChips` show source and page.
- [ ] Add `verification_note` and `heading` to chips/cards.
- [ ] Collapsed "Sources" card with snippets.
- **Done when:** each answer card shows ≥ 1 verified source.

#### W6.3 — Offline fallback with last-5 cache
- **Status:** 🔄 Partial · **Owner:** 🤖 Agent · **Depends on:** W6.2 · **Estimate:** 1 day
- [x] Canned keyword replies exist.
- [ ] Cache the last 5 Q&A pairs in AsyncStorage.
- [ ] Banner: "Offline — showing cached answers".
- [ ] Allow clearing from Profile.
- [ ] Never cache lab values or personal health data.
- **Done when:** airplane mode + a repeated question returns the cached answer.

### Week 7 — Polish, Demo, Submission
#### W7.1 — Full 50-question evaluation
- **Status:** ⏳ Pending · **Owner:** 🤖 Agent · **Depends on:** W1.3, W4.3 · **Estimate:** 1 day
- [ ] 40-question frozen test set + 10 demo questions.
- [ ] Baseline vs post-reranker Recall@5, delta, latency.
- [ ] `backend/eval/results/final.md`.
- **Done when:** the delta is stated in percentage points.

#### W7.2 — Deploy the stack
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** W5.2 · **Estimate:** 1 day
- [ ] Deploy FastAPI with secrets (or Supabase + managed backend).
- [ ] `GET /rag/status` against production.
- [ ] Verify on a cellular connection; uptime check on the demo link.
- **Done when:** `/rag/status` is green and the app answers over mobile data.

#### W7.3 — 3-minute demo video
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** W7.1, W7.2 · **Estimate:** 1 day
- [ ] Script: problem → plate scan → portion → query → sources → Recall@5 → verification.
- [ ] Show a grounded answer and the fallback.
- [ ] ≤ 3 minutes, captions recommended.
- **Done when:** the video is uploaded and the link works.

#### W7.4 — 1-page HR summary
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** W7.1 · **Estimate:** 0.5 day
- [ ] Problem, solution, stack, outcomes (Recall@5 delta, mAP, portion error, latency), medical verification.
- [ ] One screenshot + demo link; state limitations honestly.
- **Done when:** a non-technical reader can explain the project.

#### W7.5 — Freeze the model and record final metrics
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** 1.15, 1.17, 5.4 · **Estimate:** 1 day
- [ ] Freeze the exact artifact; record hash + `model_version`.
- [ ] Confirm `CLASS_NAMES` matches the frozen class order; rebuild the demo APK.
- [ ] Re-run parity and portion evaluation; confirm RMSE < 15 g or record the miss.
- [ ] Keep the previous artifact tagged as rollback.
- **Done when:** the demo APK and the container report the same `model_version`.

#### W7.6 — Submit
- **Status:** ⏳ Pending · **Owner:** 🧩 You · **Depends on:** W7.3–W7.5 · **Estimate:** 1 day
- [ ] Assemble report, demo link, metrics, verification record.
- [ ] Upload the artifact link for the reviewer.
- [ ] Archive the exact commit/APK used for the demo.
- **Done when:** receipt/confirmation recorded.

### Milestones

| ID | Due | Criterion | Status |
|----|-----|-----------|--------|
| M1 | End W1 → **slipped, target end W2** | Verified QA corpus with medical sign-off | ⏳ |
| **M1b** | **End W2** | **Pilot gate passed: 50-class taxonomy frozen, TFLite loads on device** | ⏳ |
| M2 | End W3 | Vector DB ingested; hybrid retrieval baseline | ⏳ |
| M3 | End W4 | Recall@5 baseline → post-reranker delta | ⏳ |
| **M3b** | **End W4** | **One retrained 50-class model proven in airplane mode** | ⏳ |
| M4 | End W6 | RN chat screen integrated; API < 2 s/query | ⏳ |
| M5 | End W7 | Demo video + HR summary + submitted | ⏳ |

### Risks & Mitigations

| Risk | Impact | Mitigation | Trigger / owner |
|------|--------|------------|-----------------|
| Dataset licence unclear | Cannot cite the model in the FYP report | Record licences in 1.2 before training | 1.2 / You |
| Class taxon mismatch | Silent empty classes, wrong labels | `taxon_map.yaml` in 1.3; coverage report in 1.4 | 1.3 / Agent |
| Train/val leakage across datasets | Inflated metrics, useless model | Hash dedup + group split in 1.5 | 1.5 / Agent |
| Domain gap (stock photos vs your canteen) | mAP collapses on real phones | Pilot gate uses **your own photos** (1.6) | 1.6 / Shared |
| `license_plate` in the plate data | Absurd portion estimates | Filter at export; 20-image sample check | 1.4 / Agent |
| Adding a class after 1.3 | Forces a second retrain | Freeze at 1.3; backlog the rest | 1.3 / You |
| Machine too weak to train | 50-class run fails mid-way | Python 3.12 venv, `batch=4`, or Kaggle T4×2 | 1.10 / You |
| Class-order mismatch after export | Wrong food labels, silent nutrient errors | Diff `YOLO(...).names` vs `classes.txt` | 1.11 / Agent |
| Retired LLM model name | `/chat` 404s with a valid key | Pin at P0.9; `GEMINI_MODEL` override; smoke test | P0.9 / Agent |
| Supabase / LLM outage | Chat unavailable during demo | Canned fallback + last-5 cache + `/rag/status` | Any failure / Shared |
| Vision key missing | OCR cannot extract | Manual entry fallback (4.6); D7 may defer OCR | 4.6 / Shared |
| Patient data leakage | Ethical/legal breach | No real reports in git or eval sets; RLS; redact logs | Every step / You |
| Unit mismatch (mg/dL vs µmol/L) | Clinically wrong values | Normalise in 4.3; test both; reject implausible ranges | 4.3 / Agent |
| Embedding model mismatch | Retrieval collapses | Pin `EMBED_MODEL` + `EMBED_DIM` | W3.1 / Agent |

---

## 8. Evaluation Protocol

### 8.1 Detection & portion metrics

| Metric | Definition | Target |
|--------|------------|--------|
| mAP50 | COCO-style, overall | ≥ 0.60 |
| `plate` mAP50 | Plate class only | ≥ 0.80 |
| On-device inference | Per frame, 640 px | < 200 ms |
| Parity top-1 | Device vs `/scan/detect`, 20 images | ≥ 18/20 |
| Portion RMSE | vs weighed grams | < 15 g (secondary) |
| **Alert correctness** | Correct safe/caution/danger | **must improve (ship gate)** |
| Median APE | Portion | record |

```bash
# detection / parity
cd backend && source venv/bin/activate
python -m eval.parity --images eval/parity/images --labels eval/parity/labels.csv

# portion
python -m eval.portion_eval --labels eval/portion/labels.csv
```

### 8.2 Retrieval metrics

| Metric | Definition | Target |
|--------|------------|--------|
| Recall@5 | Gold chunk in top-5 | ↑ over BM25 baseline |
| MRR | Mean reciprocal rank of first gold chunk | ↑ |
| Latency p50/p95 | Retrieval + rerank | p95 < 2 s |
| Answer groundedness | % of claims with a valid citation (20-sample audit) | ≥ 95% |

```bash
cd backend && source venv/bin/activate
python -m eval.run_eval --split test --mode bm25
python -m eval.run_eval --split test --mode dense
python -m eval.run_eval --split test --mode hybrid
python -m eval.run_eval --split test --mode hybrid+rerank
```

### 8.3 Result log template

```md
### YYYY-MM-DD — <experiment>
- Dataset: <n> items, hash <sha>
- Mode: bm25 | dense | hybrid | hybrid+rerank | plate-ratio
- mAP50: X · plate mAP50: Y
- Recall@5: X% (baseline Y%, delta +Z pp)
- Portion RMSE: X g · Alert correctness: Y%
- Latency p50/p95: X/Y ms
- Decision: keep / revert
- Notes:
```

---

## 9. Key Files

| Area | Files |
|------|-------|
| **Dataset pipeline** | planned `backend/eval/dataset/{merge.py, taxon_map.yaml}`, `backend/eval/classes.txt`, `backend/eval/LICENCES.md` |
| **Training** | planned `backend/eval/training/{results.csv, args.yaml}`, `data.yaml` |
| **Food detection** | `lib/yolo.ts`, `assets/models/food_detect.tflite` (rollback), planned `assets/models/food_detect_v2.tflite` |
| **Portion** | `app/(tabs)/scan.tsx`, `backend/routers/scan.py`, `backend/data/food_db.json`, planned `lib/portionEstimator.ts`, `backend/eval/portion_eval.py` |
| **Hosted inference** | planned `backend/Dockerfile`, `backend/docker-compose.yml`, `backend/eval/parity.py` |
| **RAG backend** | `backend/rag/{config,chunking,embed,ingest,store,llm,prompts}.py`, `backend/rag/schema.sql` |
| **RAG API** | `backend/routers/chat.py`, planned `backend/routers/rag.py` |
| **RAG frontend** | `app/(tabs)/chat.tsx`, `mocks/chat.ts`, `lib/api.ts` |
| **OCR** | `backend/routers/ocr.py`, `app/(tabs)/lab-reports.tsx`, `mocks/labReports.ts` |
| **Voice** | planned `lib/useVoiceRecorder.ts`, `backend/routers/voice.py` |
| **Guardrails** | planned `backend/rag/guardrails.py`, `backend/rag/validator.py`, `backend/eval/redteam/` |
| **CKD limits** | `lib/ckdLimits.ts`, `lib/riskEngine.js`, `lib/useNutrientAlerts.ts` |
| **Eval** | planned `backend/eval/{qa_pairs.jsonl, run_eval.py, results/}` |

### Environment variables

| Variable | Used by | Notes |
|----------|---------|-------|
| `SUPABASE_URL` | backend | Project URL |
| `SUPABASE_KEY` | backend | Service role — secret |
| `EXPO_PUBLIC_SUPABASE_URL` | app | Public project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | app | Public anon key |
| `EXPO_PUBLIC_API_URL` | app | LAN IP in dev, HTTPS in prod |
| `GEMINI_API_KEY` | backend | Free-tier LLM |
| `CHAT_PROVIDER` | backend | `gemini` / `groq` / `openrouter` / `ollama` |
| `GEMINI_MODEL` | backend | Override; `gemini-flash-latest` |
| `SCAN_PROVIDER` | backend | `local` (default) / `roboflow` |
| `ROBOFLOW_API_KEY` | tools | **Empty — needed for 1.2 dataset download** |
| `VOICE_MODE` | app/backend | `turn` (default) / `live` |
| `GEMINI_LIVE_MODEL` | backend | `gemini-3.8-live` |
| `GOOGLE_VISION_API_KEY` | backend | **Still a placeholder** |
| `CORS_ORIGINS` | backend | Phase 6.5 |
| `EXPO_PUBLIC_PORTION_DEPTH` | app | Phase 5.8, deferred |

---

## 9.5 How to Report Progress From This File

The status update is **derived** from this file, never written from memory. If it is not in here with evidence, it does not go in the report.

**Weekly, in 3 minutes:**

1. Open §2 and copy the Track A totals: `X done · Y partial · Z pending · W%`.
2. List every step whose **Status** changed since the last report — §11 is the record.
3. Quote the **Evidence** line of each newly closed step.
4. Copy the next gate + next action from the 📍 Status board.
5. Name the one blocker from the Status board.

**Never report:**

- Work that is planned or decided but not done (§3 decisions are not deliverables).
- A step as done without its evidence line.
- An estimate ("should be about") as a measurement.
- Blame without a fix. State the blocker, the fix, and the date it was cleared.

**Status as of 2026-11-17 (honest version):**

> 4 of 68 steps complete (8.1%). Week 1 was consumed by a corrupted git object store — `refs/heads/main` pointed at a 0-byte object, so no commit was possible; repaired and verified in commit `b24e796`. That week also produced an architecture review that removed a planned second training run: detection and portion normalization now share one model via a `plate` class, saving roughly two weeks. Next gate is 1.6 (pilot: 4-class TFLite on a device), blocked on Roboflow access and dataset licences (1.2).

---

## 🧠 ELI5: What Each Thing Does

| Term | Simple Explanation |
|------|-------------------|
| **YOLO detection vs segmentation** | Detection draws a *box* around the food. Segmentation draws the *exact outline*. Detection is enough here because you only need to know roughly how much of the plate is covered. |
| **Plate normalization** | "If the plate looks this big in pixels, the food covering 60% of it is X grams." Camera distance cancels out because both shrink together. |
| **Why one retrain** | The plate is the scale reference. Adding a `plate` class to the *same* detectors gives you portion math for free — no second model. |
| **mAP50** | A score for how well the model finds and labels objects. 0.6 is usable; 0.9 is research-grade. |
| **Taxon map** | A translation table from every dataset's spelling ("Char Kway Teow") to your one canonical name (`char_kuey_teow`). |
| **Leakage** | The same photo appearing in both training and test data — makes the model look better than it is. |
| **Domain gap** | Stock photos look different from your canteen at 7 pm. Test on your own photos. |
| **Pilot gate** | A one-day miniature version of the whole job, so a dead end costs a day instead of a month. |
| **pgvector** | A PostgreSQL extension that finds similar vectors fast. Your Supabase already has it. |
| **BM25** | A classic keyword-ranking algorithm. Good at exact terms like "eGFR" or "nasi lemak". |
| **Cross-encoder reranker** | A slower model that reads the query and each candidate together and re-scores the top 20. |
| **Recall@5** | Of the relevant chunks, how many made the top 5. The main retrieval metric. |
| **Guardrail** | A server-side rule that classifies the question, blocks unsafe topics, and checks every claim has a real source. |
| **TFLite** | TensorFlow Lite — runs ML models on phones. |
| **Dockerised inference** | Packs the model + FastAPI into one container so it behaves the same everywhere. |

---

## 🤝 Division of Labor

| You Do (physical / keys / decisions) | Agent Does (code / config / integration) |
|--------------------------------------|------------------------------------------|
| Download Roboflow datasets, record licences | Write `merge.py`, `taxon_map.yaml`, `data.yaml` |
| Freeze the 50-class list | Generate `classes.txt`, diff class order after export |
| Shoot photos, weigh meals, draw plates | Expand `food_db.json` to 50 rows from MyFCD/USDA |
| Run training (or Kaggle) | Write `portionEstimator.ts` + parity tests |
| Run `eas build` / Expo prebuild | Write Dockerfile, `/scan/detect`, `/health` |
| Obtain medical sign-off | Write guardrails, validators, red-team suite |
| Deploy to a host, set secrets | Write all TypeScript/Python/SQL, tests, migrations |
| Decide "is this accurate enough?" | Measure, report metrics, keep the tracker current |

---

## 10. Definition of Done (This Sprint)

- [ ] **Model:** one 50-class detector (incl. `plate`) trained from a frozen, licence-cleared dataset; runs on a physical device in airplane mode; `/scan/detect` agrees on ≥ 18/20 parity images.
- [ ] **Portion:** baseline recorded on weighed meals; plate-ratio calibrated; alert correctness improved; the estimate shown with a range and a method badge.
- [ ] **Chatbot:** "Can I eat nasi lemak on stage 3?" → grounded answer with a `[1] KDIGO p.4` citation → offline fallback works.
- [ ] **Guardrails:** 40+ prompt red-team suite: 0 unsafe answers, 0 uncited claims, 0 system-prompt leaks; all enforcement server-side.
- [ ] **Voice:** spoken question → spoken cited answer; unsafe spoken request → spoken refusal; transcript visible and confirmable.
- [ ] **Lab Reports:** photo → eGFR/creatinine/K/P → verify → save → visible after restart. *(Scope gated by D7.)*
- [ ] **Docs:** `README.md`, `CLAUDE.md`, `QNA.md` updated.
- [ ] **Tracker:** every completed step has evidence; dashboard matches step statuses.

---

## 11. Change Log

| Date | Change | Evidence |
|------|--------|----------|
| 2026-11-11 | Rewrote `PLAN.md` into a step-level tracker; merged the Claude 7-week FYP plan with the repo audit. | This file |
| 2026-11-11 | Verified Supabase `kb_chunks` (count 0) and `match_chunks` (HTTP 200). P0.1 ✅. | Supabase REST |
| 2026-11-11 | Confirmed `GEMINI_API_KEY` + `CHAT_PROVIDER=gemini`; P0.4/P0.5 ✅. | `.env` (redacted) |
| 2026-11-11 | Found `gemini-2.5-flash` → 404; added P0.9. | Gemini API test |
| 2026-11-11 | Confirmed `GOOGLE_VISION_API_KEY` is a placeholder. | `.env` |
| 2026-11-11 | Reordered phases: model retrain first (P1), then RAG, voice, OCR, portion, polish, FYP timeline. | This file |
| 2026-11-11 | Added D9–D12 and §5 reference setup. | Gemini docs + probes |
| 2026-11-17 | **Repaired the git object store.** `refs/heads/main` pointed at a 0-byte commit; 28 empty loose objects. Restored to `8fc8f91`, deleted the debris, committed the working tree. | commit `b24e796`; `git fsck` clean apart from reflog |
| 2026-11-17 | **Identified the model provenance:** Roboflow Universe "Malaysian Food Recognition 2" (OD, 757 images) with the exact 17 classes in `lib/yolo.ts`. | Universe search + class diff |
| 2026-11-17 | **D13–D16:** train detection (not segmentation); 50 classes; plate-bbox ratio + per-class regression; snake_case canonical names. | This file |
| 2026-11-17 | **Collapsed two retrains into one.** Old `1.4` (detect) + `5A.3` (seg) replaced by a single 50-class detection run with a `plate` class. Phase 1 grew to 17 steps; Phase 5 shrank from 21 to 9. | This file |
| 2026-11-17 | Added the frozen 50-class taxonomy with per-class Roboflow sources, the taxon-map requirement, leakage/dedup controls, and the one-day pilot gate. | §Phase 1 |
| 2026-11-17 | Dashboard recomputed: Track A = 68 steps, 4 ✅, 3 🔄, 61 ⏳, **8.1%**. | This file |
| 2026-11-17 | Added the 📍 Status board (current gate, next action, blockers, hard rules) so the first screen answers "where are we". | This file |
| 2026-11-17 | Added the 5-day pilot-gate schedule (§4) and §9.5 "How to report progress", so status updates are derived from the tracker rather than memory. | This file |
| 2026-11-17 | **`PLAN.md` un-ignored and committed** — it was in `.gitignore`, so the "single source of truth" was never versioned. Removed the accidentally committed `.git.bak/` backup (74 MB, 108 files) from tracking and added it to `.gitignore`. | `.gitignore` diff + this commit |

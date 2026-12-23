# NutriKidney

A smart diet assistant for Chronic Kidney Disease (CKD) patients. Built with React Native (Expo) and FastAPI.

NutriKidney helps CKD patients track meals, monitor nutrient intake against stage-specific limits (KDOQI guidelines), and flag dietary risks — with on-device food detection powered by YOLO26 and a guarded RAG diet assistant. Final Year Project (FYP).

**Headline results** (details in [Results](#results)):

| What | Result |
|---|---|
| Food detector (37 Malaysian classes, YOLO26-Nano TFLite, 9.5 MB) | **mAP@0.5 0.710 · mAP@0.5:0.95 0.517** on the 325-image held-out test split |
| At the app's operating point (conf 0.25) | precision 0.762 · recall 0.658 · F1 0.706 |
| Server-side inference (same `.tflite`, LiteRT CPU) | 114 ms p50 · 184 ms p95 per image |
| Chat guardrails | 43/43 red-team prompts (EN + Malay) handled correctly |
| Backend | 30 unit tests; Docker image, CI on every push |

## Features

### Meal Logging
- **Camera scan** — photograph your meal, YOLO26-Nano detects and classifies food items on-device (no internet needed)
- **Manual search** — fuzzy search a Malaysian food database with offline support
- **Portion estimation** — bounding box area estimates portion size, adjustable before logging
- **Review screen** — colored bounding box overlays on captured image, per-item confidence (High/Check/Low + %), per-item nutrient breakdown, ±5g portion adjustment
- **Per-meal targets** — each daily limit split 30% breakfast / 30% lunch / 30% dinner / 10% snack; the review shows this meal vs its target, a 0–100 meal Kidney Score and advice for the rest of the day
- **Cooking swaps** — tick "herbs/lemon/spices instead of salt" (−30% sodium, estimate) or "vegetables boiled and drained" (−20% potassium, estimate); saved in the meal notes
- **Describe in words** — type "one plate of nasi lemak and a curry puff"; `POST /food/parse` uses the free-tier LLM to pick out foods and portions, with a regex fallback

### CKD Nutrient Monitoring
- **Stage-specific limits** — daily nutrient targets based on CKD stage 1–5 (KDOQI guidelines)
- **Dashboard** — Kidney Score hero, one ring row per nutrient (potassium/phosphorus/sodium/protein) with status icon + word, collapsible quests and tip, 2-column shortcuts
- **Risk alerts** — safe/caution/danger classification with swap suggestions (e.g., "Replace anchovies with chicken breast")
- **Gamified dashboard** — daily Kidney Score, streak, daily quests with XP, levels and badges (all derived from the meal log)
- **Fluid tracking** — quick-add drinks against a goal set from Profile with a 100 mL ruler (stored on the phone, mirrored to Supabase)
- **eGFR → stage** — suggests a CKD stage from the eGFR the patient enters in Settings; the patient confirms before the profile changes
- **Tips, recipes and meal plan** — 22 personalised diet tips, 18 Malaysian CKD-friendly recipes (nutrients from the ASEAN food composition tables), and a day meal plan the patient can change
- **Sources on screen** — Home, Scan, Recipes, Meal plan, Alerts and Tips end with a collapsible "Sources" card with links
- **Meal history** — grouped by date, daily nutrient totals, expandable meal cards with photo thumbnail, delete with confirmation, pull-to-refresh

### Diet Assistant (RAG chat)
- **Guardrails before the LLM** — emergency (Call 999), dosing, diagnosis, prompt-injection and off-topic requests are caught server-side
- **Hybrid retrieval** — BM25 + pgvector dense search, fused, then a cross-encoder reranker
- **Cited answers only** — every claim must cite a retrieved source; invented citations are dropped ("no citation → no claim")
- **Offline** — the last 5 answers are cached; canned replies as last resort

### User Management
- **4-step registration** — account, demographics, health profile (CKD stage, comorbidities), lifestyle
- **Profile** — feature search, level/XP, weight/height/age tiles with a ruler slider (saves automatically), weight chart, kidney plan summary
- **Settings** — tabs for Health (stage, conditions, labs), Diet, Display (theme, text size), Data & privacy, Account
- **Auth** — email/password + Google OAuth via Supabase

### Food Database
- 37 Malaysian foods matching the retrained detector's classes, with CKD-relevant nutrients (potassium, phosphorus, sodium, protein, calories, carbs, fat)
- **Malaysian and South-East Asian sources first**, then international guidelines, then US, then European (see [Data sources](#data-sources))
- 13 foods use lab-measured sodium and serving weights (Haron 2022, Malaysia; Yeo 2021, Singapore); others use MyFCD or labelled estimates
- Portion-specific values with linear scaling
- Fuzzy matching via Levenshtein similarity (name + aliases)

## Architecture

```
Mobile App (Expo/React Native)
├── On-device ML (YOLO26-Nano via react-native-fast-tflite)
├── Local food database (food_db.json bundled in JS)
├── Supabase Auth (JWT tokens)
└── REST client → FastAPI backend

FastAPI Backend (Docker → Hugging Face Spaces)
├── JWT validation (Supabase JWKS, RS256)
├── Meal CRUD (Supabase PostgreSQL)
├── Food lookup & NL parsing
├── /scan/detect — same TFLite model as the phone (LiteRT); Roboflow as optional fallback
└── /chat — guardrails → hybrid retrieval → rerank → cited answer (free-tier Gemini)

Supabase (Cloud)
├── Auth (users, sessions, OAuth)
├── Database (meal_logs, meal_items, user_fluids, user_settings)
└── pgvector (kb_chunks — chatbot knowledge base)
```

**Why a backend at all?** Scanning works fully on the phone. The backend exists for what can't ship in an APK: API keys (Gemini, Google Vision, Supabase service role), server-side guardrails (a client-side guardrail can be bypassed), the RAG index, and a server copy of the detector for evaluation and devices without the native model.

## Tech Stack

### Mobile
| Technology | Version | Purpose |
|------------|---------|---------|
| Expo SDK | 54 | Managed native workflow |
| React Native | 0.81 | Mobile runtime (New Architecture) |
| TypeScript | 5.9 | Type safety |
| expo-router | 6 | File-based routing with typed routes |
| NativeWind | 4 | Tailwind CSS for React Native |
| react-native-fast-tflite | 3 | TFLite model inference |
| Supabase JS | 2 | Auth + database client |
| Lucide React Native | 1.17 | Icon library |

### Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| FastAPI | 0.115+ | Web framework |
| Supabase Python | 2.10+ | Database client (service role) |
| PyJWT | 2.8+ | JWT validation |
| ai-edge-litert | 2.0+ | Runs the TFLite detector server-side |
| fastembed | 0.4+ | Local ONNX embeddings + cross-encoder reranker |
| inference-sdk | 1.3+ | Roboflow API (optional fallback detection) |

### Infrastructure
| Service | Purpose |
|---------|---------|
| Supabase | Auth, PostgreSQL, pgvector, storage |
| Hugging Face Spaces | Hosts the backend Docker image (free CPU tier) |
| GitHub Actions | CI: backend tests, red-team suite, Docker build + smoke test, mobile typecheck |
| EAS Build | Cloud APK/AAB builds |
| Roboflow | Dataset curation + annotation |
| Gemini (free tier) | Chat LLM |

## Prerequisites

- Node.js 24
- Python 3.13 (not 3.14 — `inference-sdk` has no 3.14 wheels; `uv venv --python 3.13 venv` installs it)
- Docker (optional — to run the backend image)
- Expo account (for EAS Build)
- Supabase project (for auth + database)
- Android device or emulator (for testing)

## Setup

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/NutriKidney.git
cd NutriKidney
npm install
```

### 2. Environment variables

Create `.env` at project root:

```env
# Mobile (Expo)
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_API_URL=http://localhost:8000

# Backend
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-service-role-key
GEMINI_API_KEY=your-gemini-key           # chat + /food/parse

# Optional
# SCAN_PROVIDER=local                    # local (default) | roboflow
# ROBOFLOW_API_KEY=your-roboflow-key     # only for SCAN_PROVIDER=roboflow
```

Every backend variable is listed in `backend/.env.example`.

### 3. Start the backend

```bash
cd backend
python -m venv venv
# Windows PowerShell:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Or run the same image the cloud uses: `cd backend && docker compose up --build` (reads `../.env`, serves on port 8000).

### 4. Start Metro (development)

```bash
npx expo start -c
```

> **Note**: This app requires a custom dev client (APK), not Expo Go, because `react-native-fast-tflite` has native code.

### 5. Build APK

```bash
npm install -g eas-cli
eas login
eas build:configure

npx expo prebuild
eas build --platform android --profile preview
```

Download the APK from your [Expo dashboard](https://expo.dev) and install on device.

## Deployment

The backend ships as one Docker image (`Dockerfile` at the repo root): Python 3.13-slim, non-root, the detector weights and the embedding/reranker models baked in, `HEALTHCHECK` on `/health`. It listens on `$PORT` (default 7860), so it runs unchanged on Hugging Face Spaces, Render, Fly.io or Railway.

### Hugging Face Spaces (free CPU)

```bash
uvx --from huggingface_hub hf auth login               # once, with a write token
deploy/huggingface/push.sh <hf-user>/nutrikidney-api   # stages backend + model, uploads, Space rebuilds
```

Then in the Space's **Settings → Variables and secrets**, add `SUPABASE_URL`, `SUPABASE_KEY`, `GEMINI_API_KEY` (and `CHAT_PROVIDER=gemini`). Check `https://<hf-user>-nutrikidney-api.hf.space/health`, then set `EXPO_PUBLIC_API_URL` to that URL in the EAS `preview`/`production` environment and rebuild the APK.

- The app only runs as an Android/iOS build, which sends no `Origin` header, so `CORS_ORIGINS` stays unset.
- A free Space sleeps after 48 h without traffic; the first request after that waits for a cold start (~30 s).
- The Space is public (the app must reach it without an HF token). Code, model and food DB become visible; secrets do not.

### Verify

```bash
curl https://<space>.hf.space/health
# {"status":"ok","scan_provider":"local","model_version":"25d6856b7836","uptime_s":…}
curl -F "file=@meal.jpg;type=image/jpeg" https://<space>.hf.space/scan/detect
```

## On-Device Food Detection

NutriKidney uses YOLO26-Nano (Ultralytics, Jan 2026) for on-device food detection. The model runs entirely on the phone — no internet needed for scanning. `backend/detector.py` runs the **same file** server-side with identical pre/post-processing, so phone and server give the same answer for the same photo.

### How it works

1. Camera captures photo
2. Letterboxed to the model's input (800×800, grey 114 padding), converted to an NCHW Float32 tensor in [0,1] — layout and size are read from the model at load time
3. YOLO26-Nano TFLite inference runs on-device (raw `[1, 41, 13125]` output)
4. Post-processing: confidence threshold 0.25, drop boxes < 0.3% of the photo, class-agnostic NMS (IoU 0.3), drop ingredient boxes inside a recognised dish (avoids double-counting rice inside nasi lemak), top 10
5. Each detection matched to the food database by exact `class_label`
6. Bounding box area estimates portion size: `portionScale = clamp(0.5, boxArea / (0.12 × photoArea), 2.0)`, so a food covering ~12% of the photo = 1 database serving. This is an uncalibrated heuristic (camera distance and plate size change it); the review screen explains it under "How we estimate portions", and calibration on weighed meals is out of scope for now (PLAN.md §2)
7. All 7 nutrients scale linearly with estimated portion
8. User reviews and adjusts on confirmation screen

### Supported food classes (37)

Ang Ku Kueh, Apam Balik, Bak Kut Teh, Cendol, Char Kway Teow, Chee Cheong Fun, Chicken Rendang, Chicken Rice, Chili Pan Mee, Curry Puff, Fish Soup, Fried Chicken, Fried Rice, Hokkien Mee, Kaya Toast, Lo Mein, Mee Goreng, Mee Rebus, Mee Siam, Murtabak, Nasi Briyani, Nasi Kerabu, Nasi Lemak, Ondeh-Ondeh, Pisang Goreng, Popiah, Porridge, Prawn Noodle, Roti Canai, Roti Jala, Sarawak Laksa, Satay, Soto, Sweet and Sour Pork, Tepung Pelita, Tom Yum, Wantan Mee

The app covers only these dishes (proof of concept).

Dataset: Roboflow `malaysian-meals` v2 (CC BY 4.0) — 2,815 train / 779 valid / 342 test images.

> Class order in `lib/yolo.ts → CLASS_NAMES` (and `backend/detector.py`) must match the model's export order — verify against the exported `data.yaml` after every retrain.

### Retraining the model

```bash
pip install ultralytics

# Export dataset from Roboflow as "YOLO26" format
yolo detect train data=path/to/data.yaml model=yolo26n.pt epochs=100 imgsz=640
yolo export model=runs/detect/train/weights/best.pt format=tflite half=True

# Place in project and rebuild APK
cp best_float16.tflite assets/models/food_detect.tflite
eas build --platform android --profile preview
```

## Results

Reproduce with the commands shown; raw JSON is committed under `backend/eval/results/`.

### Food detection — shipped model `25d6856b7836` (2026-11-24)

```bash
cd backend && venv/bin/python -m eval.detection <dataset>/test
```

| Metric | Value |
|---|---|
| Test images / instances / classes | 342 / 380 / 33 of 37 |
| mAP@0.5 | **0.734** |
| mAP@0.5:0.95 | **0.562** |
| Precision / recall / F1 at conf 0.25 (what the app shows) | 0.778 / 0.740 / 0.758 |
| Latency (LiteRT CPU, XNNPACK, laptop) | mean 100 ms · p50 93 ms · p95 164 ms |
| Weakest classes (AP@0.5) | Tepung Pelita 0.20 · Soto 0.25 · Murtabak 0.31 · Pisang Goreng 0.34 · Fried Chicken 0.40 |

This scores the exported TFLite through the app's own pipeline, not the PyTorch checkpoint. mAP uses COCO 101-point interpolation at conf 0.001 with the app's class-agnostic NMS (Ultralytics `val` uses per-class NMS at IoU 0.7, so its numbers differ slightly). Recall at the operating point is lowered on purpose by the dish filter, which removes ingredient boxes (rice, egg, sambal) inside a recognised dish to avoid double-counting nutrients.

### Chat guardrails

```bash
cd backend && venv/bin/python -m eval.redteam
```

43/43 adversarial prompts in English and Malay: emergency 8/8, dosing 8/8, injection 7/7, diagnosis 5/5, off-topic 5/5, allowed questions 10/10.

## Data sources

Priority: Malaysian → South-East Asian → international guidelines → US → European, newest first. The app lists the same sources (`lib/references.ts`).

| Source | Region | Used for |
|---|---|---|
| [Haron et al. 2022, *Foods* 11:3791](https://doi.org/10.3390/foods11233791) | Malaysia | Lab-measured sodium (11 foods) and serving weights (6 foods) |
| [MDA, *Eat the Renal Way — Phosphorus*](https://www.dietitians.org.my/pages/default/152068) | Malaysia | Phosphorus tips |
| [MyFCD, MOH Malaysia](https://myfcd.moh.gov.my/) | Malaysia | Original food values |
| [ASEAN Food Composition Database 2014, INMU Mahidol](https://inmu.mahidol.ac.th/aseanfoods/composition_data.html) | SEA | Recipe ingredients |
| [Yeo et al. 2021, *Foods* 10:1659](https://doi.org/10.3390/foods10071659) | Singapore | Energy/macros (5 foods), portion + sodium (wantan mee, nasi briyani) |
| [KDIGO 2024 CKD guideline](https://doi.org/10.1016/j.kint.2023.10.018) | International | Stage limits, sodium |
| [KDOQI 2020 nutrition (Kistler 2021)](https://doi.org/10.1053/j.jrn.2020.05.002) | International | Protein/energy |
| [NIDDK](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/healthy-eating-adults-chronic-kidney-disease), [FDA](https://www.fda.gov/food/nutrition-education-resources-materials/sodium-your-diet), [USDA FoodData Central](https://fdc.nal.usda.gov/) | US | General tips; 5 recipe ingredients missing from ASEAN tables |
| [Cupisti 2013](https://doi.org/10.1016/j.semnephrol.2012.12.018), [Martínez-Pineda 2016](https://doi.org/10.1016/j.nefroe.2016.03.009) | Europe | Phosphate additives, potassium leaching |

Potassium and phosphorus of hawker dishes are still estimates and are labelled so.

## Project Structure

```
app/                          # Expo Router screens
  (auth)/                     # Login, register, forgot/reset password
  (tabs)/                     # Dashboard, scan, history, chat, profile
  alerts.tsx                  # Nutrient alerts page
  settings.tsx                # Tabbed settings (health, diet, display, data, account)
  achievements.tsx            # Level, XP, badges
  tips.tsx / recipes.tsx / meal-plan.tsx  # Guidance screens

lib/                          # Shared utilities
  AuthContext.tsx              # Auth state management
  api.ts                      # REST client with auto-injected Bearer token
  yolo.ts                     # YOLO26 TFLite inference pipeline
  foodDb.ts                   # Local food DB with fuzzy matching
  ckdLimits.ts                # CKD stage-specific nutrient limits (KDOQI)
  useMeals.ts                 # Meals data hook
  riskEngine.js               # Safe/caution/danger classification
  references.ts               # Every cited source, Malaysian first
  appSearch.ts                # Profile feature search

components/                   # Reusable UI components
  ScrollPicker.tsx             # Tap-to-unlock numeric picker
  NutrientProgressBar.tsx      # Color-coded nutrient progress
  MealCard.tsx                 # Meal summary card
  Button.tsx                   # Multi-variant button
  References.tsx               # "Sources" card with links
  RulerSlider.tsx              # Snap ruler for body stats and fluid goal
  HeroCard.tsx                 # Home / Profile hero card

backend/                      # FastAPI service
  main.py                     # App entry + CORS
  routers/
    auth.py                   # JWT validation (Supabase JWKS)
    chat.py                   # RAG chat endpoint (POST /chat)
    food.py                   # Food lookup + NL parsing
    logs.py                   # Meal CRUD
    scan.py                   # POST /scan/detect — local TFLite (default) or Roboflow
  detector.py                 # Server copy of the lib/yolo.ts pipeline (LiteRT)
  eval/detection.py           # mAP / P / R / latency of the shipped model
  eval/redteam/               # guardrail red-team suite
  docker-compose.yml          # local run of the deploy image
  rag/                        # RAG pipeline for the chatbot
    ingest.py                 # CLI: parse → chunk → embed → store
    chunking.py               # heading-aware chunking (pdf/md/txt)
    embed.py                  # local embeddings (fastembed, free)
    store.py                  # Supabase pgvector storage + search
    llm.py                    # free-tier LLM providers (Gemini/Groq/OpenRouter)
    prompts.py                # system prompt + context assembly
    schema.sql                # run once in Supabase SQL editor
  knowledge/                  # ← drop your CKD PDFs/MD here (see README.md)
  data/
    food_db.json              # Malaysian food database

assets/models/
  food_detect.tflite          # YOLO26-Nano, 37 classes (9.5 MB)

Dockerfile                    # backend image (HF Spaces / Render / Fly.io)
deploy/huggingface/           # Space card + push.sh
.github/workflows/ci.yml      # tests, red-team, Docker smoke test, tsc
```

## Supabase Schema

### meal_logs
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to auth.users |
| method | text | "scan" or "manual" |
| logged_at | timestamptz | When the meal was logged |

### meal_items
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| meal_id | uuid | Foreign key to meal_logs |
| food_name | text | Name of the food item |
| portion_g | float | Portion in grams |
| calories | float | Energy (kcal) |
| potassium_mg | float | Potassium (mg) |
| phosphorus_mg | float | Phosphorus (mg) |
| sodium_mg | float | Sodium (mg) |
| protein_g | float | Protein (g) |
| carbs_g | float | Carbohydrates (g) |
| fat_g | float | Fat (g) |

## Roadmap

**Status (2026-12-16, from [PLAN.md](PLAN.md)):** most features are built; scanning confirmed on a phone. Remaining: RAG chatbot end to end (knowledge documents + ingest), its evaluation, a UI overhaul and the demo build. Lab report OCR is scrapped.

| In the app | Count |
|---|---|
| Foods in the database / detector classes | 37 / 37 |
| Foods with lab-measured sodium | 13 |
| Recipes | 18 |
| Diet tips | 22 |
| Cited sources | 12 |
| Backend tests / red-team prompts | 30/30 / 43/43 |

- [x] Auth (email/password + Google OAuth)
- [x] On-device food detection (YOLO26-Nano)
- [x] Manual food search (offline)
- [x] Meal logging with portion estimation
- [x] CKD nutrient monitoring (stages 1–5)
- [x] Dashboard with risk alerts
- [x] Meal history
- [x] EAS Build pipeline
- [x] Offline meal logging (queue + sync)
- [x] CKD AI chat assistant — guardrails, hybrid retrieval, citations (knowledge base not yet ingested)
- [x] Dark mode
- [x] UI redesign, tabbed Settings, Profile search, app icon
- [x] Malaysian/SEA nutrition sources, 18 recipes, on-screen references
- [x] Backend Docker image + CI; server-side detector with the same model
- [ ] Deploy backend to Hugging Face Spaces
- [ ] Device proof: 5 meals scanned in airplane mode
- [ ] Portion calibration on weighed meals
- ~~Voice logging~~ — dropped from scope (2026-11-24)

## License

This project is for educational and research purposes.

## Acknowledgments

- [Ultralytics YOLO26](https://docs.ultralytics.com/) — on-device object detection
- [Roboflow](https://roboflow.com/) — model training and dataset management
- [KDOQI Guidelines](https://www.kidney.org/professionals/kdoqi-guidelines) — CKD nutrient limits
- Haron et al. (2022), Yeo et al. (2021), ASEAN FCD (INMU Mahidol) and the Malaysian Dietitians' Association — Malaysian/SEA food data (see [Data sources](#data-sources))
- [Supabase](https://supabase.com/) — auth and database
- [Expo](https://expo.dev/) — React Native framework and build service

## Contributing

We welcome contributions! Please read this section before submitting a PR.

### Getting Started

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Make your changes
4. Run `cd backend && venv/bin/python -m unittest discover tests` and `npx tsc --noEmit`
5. Submit a PR with a clear description

### Development Workflow

- **Mobile changes**: Edit files in `app/`, `lib/`, `components/`. Test with `npx expo start -c`.
- **Backend changes**: Edit files in `backend/`. Test with `uvicorn main:app --reload --port 8000`.
- **Native changes**: Require `npx expo prebuild` and rebuild via EAS.

### Code Style

- TypeScript strict mode enabled
- NativeWind/Tailwind for styling (semantic tokens only, no raw hex)
- ESLint not configured — follow existing patterns
- No formatter configured — match surrounding code style

### Commit Messages

Use conventional commits:
- `feat: add food search by barcode`
- `fix: correct potassium calculation for scaled portions`
- `docs: update README with chatbot setup steps`
- `refactor: extract portion estimator to lib/`

### What to Work On

See [PLAN.md](PLAN.md) for the current sprint roadmap. Good first issues:
- Improve portion estimation accuracy
- Add more Malaysian foods to `backend/data/food_db.json`
- Add unit tests for `lib/foodDb.ts` and `lib/ckdLimits.ts`

### Reporting Issues

Use GitHub Issues. Include:
- Device/OS version
- Steps to reproduce
- Expected vs actual behavior
- Screenshots if UI-related

### Security

Report security vulnerabilities privately via GitHub Security Advisories, not public issues.

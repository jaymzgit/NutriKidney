<a id="readme-top"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/wordmark-dark.svg" />
    <img src="assets/brand/wordmark.svg" alt="NutriKidney logo" width="360" />
  </picture>
</p>

<h1 align="center">NutriKidney</h1>

<p align="center">
  <b>Scan a Malaysian meal. See what it means for your kidneys.</b><br />
  A smart diet assistant for people with Chronic Kidney Disease (CKD).
</p>

<p align="center">
  <img alt="Platform: Android" src="https://img.shields.io/badge/platform-Android-0b6e4f?style=flat-square" />
  <img alt="Expo SDK 54" src="https://img.shields.io/badge/Expo-SDK%2054-000020?style=flat-square&logo=expo&logoColor=white" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-backend-009688?style=flat-square&logo=fastapi&logoColor=white" />
  <img alt="YOLO26-Nano, on-device" src="https://img.shields.io/badge/YOLO26--Nano-on--device-1d4ed8?style=flat-square" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-pgvector-3ecf8e?style=flat-square&logo=supabase&logoColor=white" />
  <img alt="Status: proof of concept" src="https://img.shields.io/badge/status-proof%20of%20concept-b45309?style=flat-square" />
</p>

<p align="center">
  <a href="#screenshots">Screenshots</a> ·
  <a href="#key-features">Features</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#results">Results</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

People with CKD have to watch their potassium, phosphorus, sodium and protein, but most diet apps are built around Western food. NutriKidney recognises 37 Malaysian dishes from a photo, estimates their nutrients, and checks **each meal**, together with what was already eaten that day, against the limits for the patient's CKD stage. It is a Final Year Project.

> [!WARNING]
> NutriKidney is a research prototype, not a medical device. No dietitian or doctor has approved its limits, food values or chatbot answers. Follow the advice of your own care team.

## Screenshots

<table align="center">
  <tr>
    <td align="center" width="33%"><img alt="Home screen with a Kidney Score of 100 and a plate ring and bars for sodium, potassium, phosphorus and protein" src="docs/screenshots/home.jpg" /></td>
    <td align="center" width="33%"><img alt="Review screen with a box around a detected roti canai, 95% confidence, and a button to log the meal" src="docs/screenshots/review.jpg" /></td>
    <td align="center" width="33%"><img alt="Home screen warning that sodium is at 109% of the daily limit" src="docs/screenshots/limits.jpg" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Home</b><br />today against your limits</sub></td>
    <td align="center"><sub><b>Scan</b><br />check the dish and portion</sub></td>
    <td align="center"><sub><b>Warning</b><br />when a limit is passed</sub></td>
  </tr>
  <tr>
    <td align="center"><img alt="Nutrient alert showing sodium about 220 mg over the limit, the food that caused it, and a suggested swap" src="docs/screenshots/alerts.jpg" /></td>
    <td align="center"><img alt="Chatbot explaining how to lower potassium in vegetables, with numbered sources" src="docs/screenshots/chat.jpg" /></td>
    <td align="center"><img alt="Meal history grouped by day, with daily nutrient totals" src="docs/screenshots/history.jpg" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Alerts</b><br />the cause and a swap</sub></td>
    <td align="center"><sub><b>Diet assistant</b><br />answers with sources</sub></td>
    <td align="center"><sub><b>History</b><br />every meal by day</sub></td>
  </tr>
</table>

<details>
<summary><b>More screens</b></summary>
<br />

<table align="center">
  <tr>
    <td align="center" width="33%"><img alt="Login screen with the NutriKidney logo, email and password fields, and a Google button" src="docs/screenshots/login.jpg" /></td>
    <td align="center" width="33%"><img alt="Food search for mee, listing eight matching dishes with add buttons" src="docs/screenshots/search.jpg" /></td>
    <td align="center" width="33%"><img alt="Portion controls for nasi lemak with minus and plus buttons, servings, and half, standard and double" src="docs/screenshots/portion.jpg" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Log in</b><br />email or Google</sub></td>
    <td align="center"><sub><b>Search</b><br />add a dish without a photo</sub></td>
    <td align="center"><sub><b>Portion</b><br />correct the estimate</sub></td>
  </tr>
  <tr>
    <td align="center"><img alt="Meal history with a mee rebus meal marked waiting to sync" src="docs/screenshots/offline.jpg" /></td>
    <td align="center"><img alt="Chat reply to a chest pain message, telling the user to call 999, with a call button" src="docs/screenshots/emergency.jpg" /></td>
    <td align="center"><img alt="Settings screen for choosing the CKD stage, dialysis or transplant" src="docs/screenshots/settings.jpg" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Offline</b><br />saved now, synced later</sub></td>
    <td align="center"><sub><b>Emergency</b><br />fixed reply, no AI involved</sub></td>
    <td align="center"><sub><b>Health settings</b><br />limits follow the stage</sub></td>
  </tr>
  <tr>
    <td align="center"><img alt="Recipe page with a large photo of steamed fish" src="docs/screenshots/recipe.jpg" /></td>
    <td align="center"><img alt="Search box listing matching features and recipes for the word fish" src="docs/screenshots/find.jpg" /></td>
    <td align="center"><img alt="Meal history with several meals selected and a delete button" src="docs/screenshots/select.jpg" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Recipes</b><br />with openly licensed photos</sub></td>
    <td align="center"><sub><b>Search the app</b><br />features, recipes, questions</sub></td>
    <td align="center"><sub><b>Select</b><br />delete many, with undo</sub></td>
  </tr>
</table>

<p align="center"><img alt="Home on a wide screen, with a side menu grouped into Track, Eat well, Learn, Progress and You" src="docs/screenshots/wide.jpg" width="100%" /><br /><sub><b>Tablet and browser</b>: a side menu replaces the bottom bar. Ctrl/⌘ K or / searches, N logs a meal, Alt 1 to 5 switches tabs.</sub></p>

</details>

<sub>Recipe photo credits are in <a href="docs/recipe-photo-credits.md">docs/recipe-photo-credits.md</a>.</sub><br />
<sub>Screens were captured in a browser preview with a sample patient.</sub>

## Why NutriKidney

|  |  |
| :-- | :-- |
| **Local** | Trained on 37 Malaysian dishes, from nasi lemak to ondeh-ondeh. Food values come from Malaysian and South-East Asian sources first. |
| **Made for CKD** | Tracks potassium, phosphorus, sodium and protein against limits for stages 1–5, dialysis and transplant. |
| **Works offline** | Scanning, food search and meal logging run on the phone. Meals sync when the internet returns. |
| **Cited** | The chatbot must name a source for every claim. Claims without one are removed. |
| **Honest** | Estimates are marked with `~`, and the patient can correct every portion. Known limits are listed [below](#known-limitations). |

## Key features

|  | Feature |  |
| :--: | :-- | :-- |
| 📷 | **Food scanning** | Finds dishes in a photo on the phone. The server runs the same model for phones that can't. |
| 🔍 | **Search and describe** | Search the 37 dishes, or type a meal such as "one plate of nasi lemak". |
| ⚖️ | **Portion estimate** | Uses the size of the dish in the photo, with plus and minus buttons to correct it. |
| 🚦 | **Check for each meal** | Safe, Caution or Danger before the meal is saved, while the portion can still be changed. |
| 🔔 | **Daily alerts** | Shows when the day passes a limit, with the food that caused it and a swap. |
| 💬 | **Diet assistant** | Direct answers from kidney-diet documents, in English or Malay. Emergency, dosing and diagnosis questions are stopped first. |
| 📓 | **Meal history** | Meals by day, with totals, photos and a PDF report to share with a doctor. |
| 💧 | **Fluid tracking** | Quick-add drinks against a daily goal. |
| 🍲 | **Recipes and meal plan** | 18 CKD-friendly recipes with photos, and a suggested day plan, for reading only. |
| 🔎 | **Search the app** | Find a feature or recipe, or send a question to the assistant, from one box. |
| ↩️ | **Forgiving** | Meals and settings save by themselves. Undo a delete, or select many meals at once. |
| 🏅 | **Motivation** | Kidney Score, streaks, daily quests and badges. |

## How it works

### From photo to verdict

<img alt="From left to right: a meal photo goes to the food model, or the patient searches. The app works out the portion and nutrients, the patient checks them, the CKD limits give Safe, Caution or Danger, and the meal is logged" src="docs/diagrams/meal-check.svg" width="100%" />

1. **Detect.** The photo is resized to 640×640 and YOLO26-Nano finds the dishes on the phone. If the phone cannot run the model, the server runs the same one. Results under 25% confidence are dropped.
2. **Estimate.** The app turns the size of the box into a portion: `scale = box area ÷ usual box area of that dish`, limited to 0.5–2 servings.
3. **Look up.** Nutrients come from the bundled food database and scale with the portion.
4. **Check.** The app judges the meal by itself and together with the day so far. The patient can change the portion before saving.
5. **Log.** The meal goes to Supabase. Without internet it waits on the phone and is sent later.

| Verdict | This meal alone | The day with this meal |
| :-- | :-- | :-- |
| 🟢 **Safe** | under 40% of every daily limit | under 80% of every limit |
| 🟡 **Caution** | 40% to 60% of any limit | 80% to 100% of any limit |
| 🔴 **Danger** | over 60% of any limit | over 100% of any limit |

The worst nutrient decides. The 40% and 60% values were chosen for this project and still need a dietitian's approval.

### The diet assistant

<img alt="From left to right: a question passes the safety rules, which can give a fixed reply. A saved answer is used if there is one. Otherwise the assistant searches, Gemini writes from the passages, claims without a source are removed, and the answer is shown with sources" src="docs/diagrams/diet-assistant.svg" width="100%" />

For 27 common questions, such as how much protein to eat, the documents include a [standard answer with its sources](backend/knowledge/standard-answers.md). No dietitian has approved these yet.

Emergency, dose and diagnosis questions get a fixed reply and never reach the AI model. Off-topic questions are refused by the rules or by the model. Each user can ask 20 questions an hour. If no claim is left after the source check, the assistant says it has no reliable source.

## Architecture

<img alt="From left to right: the phone app sends chat, recipes and backup scans to the nginx load balancer, which passes them to the FastAPI servers. The servers share Redis and use Gemini and Supabase. The phone also signs in and saves meals directly to Supabase" src="docs/diagrams/architecture.svg" width="100%" />

The dark green parts run in Docker. Daily use needs only the phone. Scanning, limits and logging do not go through the backend.

**One server is enough for a demo.** The load balancer and Redis are optional and are for more users:

| Part | What it does |
| :-- | :-- |
| **nginx** | Sends each request to the server with the fewest open requests, because a chat answer can take much longer than a scan |
| **FastAPI copies** | Each one can answer any request. Add more with `--scale api-replica=4` |
| **Redis** | Shares cached answers, the limit of 20 questions an hour, and import jobs between the copies. If it stops, the servers use their own memory and keep answering |

<details>
<summary><b>What is stored in the database</b></summary>
<br />

<img alt="Tables: each user has a profile, meal logs with meal items, weight history, fluids and settings. Chatbot documents are stored separately" src="docs/diagrams/database.svg" width="100%" />

A separate table, `kb_chunks`, holds the chatbot documents and is not linked to any user. Row-level security limits each user to their own rows.

</details>

**Built with**

| Part | Tools |
| :-- | :-- |
| Mobile | Expo SDK 54, React Native 0.81, TypeScript, NativeWind, react-native-fast-tflite |
| Backend | FastAPI, LiteRT, fastembed, Docker, nginx, Redis |
| Data | Supabase (Auth, PostgreSQL, pgvector) |
| AI | YOLO26-Nano, all-MiniLM-L6-v2 embeddings, Gemini |

## Results

### One serving can already be too much

<img alt="Stacked bars of the verdict for one standard serving of 37 dishes at each CKD stage. At stage 4, 13 are safe, 9 caution and 15 danger" src="docs/charts/meal-verdicts.svg" width="760" />

This is the app's own check on one standard serving of each dish, as the first meal of the day for a 60 kg patient without diabetes. At stage 4, **15 of the 37 dishes** are already Danger. If the portion is read 26% too low, 8 to 11 dishes get a milder verdict than they should, depending on the stage. That is why the patient is asked to check the portion.

### Accuracy

Food detection was measured on 2026-12-23 and the chatbot on 2026-12-30. Raw results are in [`backend/eval/results/`](backend/eval/results).

| Part | Result | Tested on |
| :-- | :-- | :-- |
| Food detection | **mAP@0.5 0.734**, mAP@0.5:0.95 0.562 | 342 unseen photos |
| Detection as used in the app | Precision 0.778, recall 0.740 | Same photos, 25% confidence |
| Scan speed | 93 ms typical | Laptop CPU, not a phone |
| Chatbot search | Right passage first for **37 of 40** questions, in the top 5 for all 40 | Optimistic: the standard answers cover some of these questions. Not checked by a clinician |
| Chatbot safety | **43 of 43** prompts handled correctly | English and Malay, tested with the live model |
| Chatbot scope | **29 of 29** off-topic questions refused | No real food refused by mistake, but 11 of 20 had no source to answer from |
| Chatbot answers | **40 of 43** claims supported by the cited source (20 new questions, 17 answered) | Judged by an AI assistant, not a clinician. Under the 95% target |

<details>
<summary><b>Which portion method works best?</b></summary>
<br />

Eight methods were compared on 144 weighed items from the public [ECUSTFD](https://arxiv.org/abs/1705.07632) dataset. The foods are not Malaysian dishes, so this ranks the methods. It does not give the app's own error.

<img alt="Bar chart of average weight error for eight portion methods, from 13.6% for a box with a coin to 45.3% for a box with one median reference. The current app method is 26.1%" src="docs/charts/portion-methods.svg" width="760" />

An outline was no better than a box. Knowing the real scale mattered most.

Each dish has its own usual box area, taken from the training and validation photos. On the 342 test photos, detections stuck at the 2× limit fell from 72.3% to 6.4%.

</details>

<details>
<summary><b>How does the backend cope with many users?</b></summary>
<br />

<img alt="Bar charts of requests per second. Photo scans went from 9.0 to 16.1, 20.5 and 23.8 with one, two and three servers. New chat questions went from 2.6 to 2.4, 3.7 and 2.9" src="docs/charts/load-test.svg" width="760" />

32 clients at once on one laptop, with stand-ins for Supabase and Gemini. More servers help photo scans, but less than in proportion because they share one laptop. New questions barely gain, because reranking uses all the processor time. Repeated questions come from the cache at about 428 a second on one server. Full numbers are in the [load test notes](backend/loadtest/README.md).

</details>

<details>
<summary><b>Run the evaluations yourself</b></summary>
<br />

```bash
cd backend
venv/bin/python -m unittest discover tests           # unit tests
node eval/meal_verdicts.mjs                          # verdict for each dish and stage
venv/bin/python -m eval.redteam                      # chatbot safety
venv/bin/python -m eval.detection <dataset>/test     # food detection
venv/bin/python -m eval.run_eval --qa eval/qa_pairs_draft.jsonl   # chatbot search (needs the database)
```

</details>

### Known limitations

- Camera scanning in the latest release build, Google sign-in and reset emails have not been tested on a real phone yet.
- A chatbot answer can cite a source and still be wrong. In the last test, one reply said which of two dishes had less sodium the wrong way round. The backend now does that comparison itself.
- Portion accuracy on Malaysian meals is not measured yet. In the test photos, 6.4% of detections still reached the 2-serving limit.
- 4 of the 37 dishes (fish soup, popiah, porridge and prawn noodle) have no test photos.
- Every food value has a published source, but 98 of the 259 nutrient values come from the closest listed dish because no table that could be read has the exact one. No dietitian has checked them. See [where the food values come from](docs/food-data-sources.md).

## Getting started

### Prerequisites

- Node.js 24 and Python 3.13 (not 3.14)
- A [Supabase](https://supabase.com/) project
- A free [Gemini API key](https://aistudio.google.com/apikey) for the chatbot
- An [Expo](https://expo.dev/) account and an Android phone. Expo Go does not work, because the detector needs native code.

### Installation

1. **Get the code**

   ```bash
   git clone https://github.com/jaymzgit/NutriKidney.git
   cd NutriKidney
   npm install
   ```

2. **Add your keys** in a file named `.env` in the project folder. Never commit it.

   ```env
   # Mobile app
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   EXPO_PUBLIC_API_URL=http://<your-computer-ip>:8000

   # Backend only
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_KEY=your-service-role-key
   GEMINI_API_KEY=your-gemini-key
   ```

   Other backend settings are listed in [`backend/.env.example`](backend/.env.example).

3. **Create the database.** ⚠️ **Use a new, empty Supabase project:** the first file deletes any existing app tables. In the SQL Editor, run these files in order:

   1. [`backend/schema.sql`](backend/schema.sql)
   2. [`backend/migrations/002_user_fluids_settings.sql`](backend/migrations/002_user_fluids_settings.sql)
   3. [`backend/rag/schema.sql`](backend/rag/schema.sql)
   4. [`backend/rag/migrations/002_metadata.sql`](backend/rag/migrations/002_metadata.sql)
   5. [`backend/rag/migrations/003_hnsw_index.sql`](backend/rag/migrations/003_hnsw_index.sql)

4. **Start the backend**

   ```bash
   cd backend
   python3.13 -m venv venv
   venv/bin/pip install -r requirements.txt       # Windows: venv\Scripts\pip
   venv/bin/python -m rag.ingest knowledge/       # load the chatbot documents
   venv/bin/python -m rag.ingest_foods            # load the 37 dishes
   venv/bin/uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

   With Docker, run `docker compose up --build` in `backend/` instead of the last line.

5. **Build and open the app**

   ```bash
   npm install -g eas-cli
   eas login
   eas build --platform android --profile development   # install the APK on your phone
   npx expo start -c
   ```

<details>
<summary><b>Run several servers with Redis and a load balancer</b></summary>
<br />

```bash
cd backend
docker compose --profile scale up --build redis api-replica lb                        # 2 servers
docker compose --profile scale up --build --scale api-replica=4 redis api-replica lb  # 4 servers
```

Open `http://localhost:8080/health`. It shows `"cache":"redis"`, and the `X-Served-By` response header changes between servers. To use Redis with a single server, see the [backend guide](backend/README.md#run-redis-on-your-computer).

</details>

<details>
<summary><b>Build a standalone APK</b></summary>
<br />

EAS does not read your `.env` file, so add the three `EXPO_PUBLIC_*` values first. Without them, the app crashes when it opens.

```bash
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "<url>" --visibility plaintext
# repeat for EXPO_PUBLIC_SUPABASE_ANON_KEY and EXPO_PUBLIC_API_URL
eas build --platform android --profile preview
```

</details>

<details>
<summary><b>Host the backend on Hugging Face Spaces</b></summary>
<br />

New Docker Spaces need a [Hugging Face PRO](https://huggingface.co/pricing) subscription. The Space is public, but `.env` is never uploaded.

```bash
uvx --from huggingface_hub hf auth login
deploy/huggingface/push.sh <hf-user>/nutrikidney-api
```

Add `SUPABASE_URL`, `SUPABASE_KEY` and `GEMINI_API_KEY` in the Space's **Settings → Variables and secrets**. Open `https://<hf-user>-nutrikidney-api.hf.space/health` to check it, then use that address as `EXPO_PUBLIC_API_URL` and build the app again.

</details>

<details>
<summary><b>Retrain the food model</b></summary>
<br />

```bash
pip install ultralytics
yolo detect train data=path/to/data.yaml model=yolo26n.pt epochs=100 imgsz=640
yolo export model=runs/detect/train/weights/best.pt format=tflite half=True
cd backend && venv/bin/python inline_weights.py <export>.tflite ../assets/models/food_detect.tflite
```

The last step packs the weights into one file. Without it, the model fails on Android. The class order must match `CLASS_NAMES` in [`lib/yolo.ts`](lib/yolo.ts) and `backend/detector.py`.

</details>

## Project structure

```
app/            Screens (Expo Router)
components/     Shared interface parts
lib/            App logic: detection, food lookup, CKD limits, offline queue
data/           Recipes
theme/          Colours and text sizes
assets/models/  YOLO26-Nano model (2.8 MB)
backend/
  routers/      API endpoints
  rag/          Chatbot: safety rules, search, reranking, answers
  knowledge/    Chatbot documents and their sources
  data/         Food database, shared with the app
  eval/         Evaluation scripts and results
  tests/        Unit tests
  loadtest/     Load test and its results
  nginx.conf    Load balancer
deploy/         Hugging Face Spaces
docs/           Screenshots, charts and food data sources
tests/          App tests
```

## Data and sources

Malaysian sources come first, then South-East Asian, international, US and European. The app shows the same list.

<details>
<summary><b>The 37 supported dishes</b></summary>
<br />

Ang Ku Kueh, Apam Balik, Bak Kut Teh, Cendol, Char Kway Teow, Chee Cheong Fun, Chicken Rendang, Chicken Rice, Chili Pan Mee, Curry Puff, Fish Soup, Fried Chicken, Fried Rice, Hokkien Mee, Kaya Toast, Lo Mein, Mee Goreng, Mee Rebus, Mee Siam, Murtabak, Nasi Briyani, Nasi Kerabu, Nasi Lemak, Ondeh-Ondeh, Pisang Goreng, Popiah, Porridge, Prawn Noodle, Roti Canai, Roti Jala, Sarawak Laksa, Satay, Soto, Sweet and Sour Pork, Tepung Pelita, Tom Yum, Wantan Mee

</details>

<details>
<summary><b>Nutrition and guideline sources</b></summary>
<br />

| Source | Region | Used for |
|---|---|---|
| [Haron et al. 2022, *Foods* 11:3791](https://doi.org/10.3390/foods11233791) | Malaysia | Lab-measured sodium (20 foods) and serving weights (24 foods) |
| [MDA, *Eat the Renal Way — Phosphorus*](https://www.dietitians.org.my/pages/default/152068) | Malaysia | Phosphorus tips |
| [MyFCD 1997, MOH Malaysia](https://myfcd.moh.gov.my/) | Malaysia | Energy, macronutrients and minerals, read from archived official pages because the site is under maintenance until March 2027 |
| [ASEAN Food Composition Database 2014, INMU Mahidol](https://inmu.mahidol.ac.th/aseanfoods/composition_data.html) | SEA | Recipe ingredients; porridge, chee cheong fun, cendol |
| [TKPI, Ministry of Health Indonesia](https://www.panganku.org/) | Indonesia | Kuih, murtabak, bak kut teh (similar soup) |
| [Yeo et al. 2021, *Foods* 10:1659](https://doi.org/10.3390/foods10071659) | Singapore | Energy, macros, sodium and serving weights of noodle and rice dishes |
| [KDIGO 2024 CKD guideline](https://doi.org/10.1016/j.kint.2023.10.018) | International | Stage limits, sodium |
| [MOH Malaysia CKD guideline 2018](https://msn.org.my/wp-content/uploads/2022/12/CPG_Management_of_Chronic_Kidney_Disease_Second_Edition.pdf) | Malaysia | 0.8 g/kg protein with diabetes |
| [KDOQI 2020 nutrition (Kistler 2021)](https://doi.org/10.1053/j.jrn.2020.05.002) | International | Protein/energy |
| [NIDDK](https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/healthy-eating-adults-chronic-kidney-disease), [FDA](https://www.fda.gov/food/nutrition-education-resources-materials/sodium-your-diet), [USDA FoodData Central](https://fdc.nal.usda.gov/) | US | General tips; recipe ingredients and dishes missing from Asian tables |
| [Cupisti 2013](https://doi.org/10.1016/j.semnephrol.2012.12.018), [Martínez-Pineda 2016](https://doi.org/10.1016/j.nefroe.2016.03.009) | Europe | Phosphate additives, potassium leaching |

</details>

The chatbot's 9 documents come from the Ministry of Health Malaysia, the Malaysian Dietitians' Association and NIDDK. They are listed in [`MANIFEST.md`](backend/knowledge/MANIFEST.md) and belong to their publishers.

Food photos are in the Roboflow `malaysian-meals` dataset: 2,815 for training, 779 for validation and 342 for testing. Most come from two public datasets, both marked CC BY 4.0 by their authors:

- [Malaysian Food Detection](https://universe.roboflow.com/malaysian-food-detection/malaysian-food-detection): 2,866 photos
- [Malaysian Food Recognition 2](https://universe.roboflow.com/malaysian-dishes-classification/malaysian-food-recognition-2-0kwwr): 757 photos

The other 313 photos were added in December 2026 and their source is still being confirmed. Some photos carry stock-photo watermarks, so check the rights before any commercial use.

## Roadmap

- [x] On-device detection of 37 Malaysian dishes, with a server backup
- [x] CKD limits, alerts and meal history
- [x] Offline meal logging and sync
- [x] Diet assistant with cited answers
- [x] Verdict for each meal before it is saved
- [x] Load balancer and shared cache for several servers
- [ ] Signed review by a dietitian
- [ ] Weigh real Malaysian meals and choose the final portion method
- [ ] Host the backend online
- [ ] Add more Malaysian dishes

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/jaymzgit/NutriKidney/issues). To change the code:

1. Fork the project and create a branch: `git checkout -b feature/your-feature`
2. Make your change, following the style of the code around it
3. Run `npx tsc --noEmit` and `npm test`, and `venv/bin/python -m unittest discover tests` in `backend/`
4. Open a pull request with a short description

Report security problems privately through GitHub Security Advisories, not in a public issue.

## License

This project is for education and research. No open-source licence has been chosen yet.

## Acknowledgments

- [Ultralytics](https://docs.ultralytics.com/) for YOLO26 and [Roboflow](https://roboflow.com/) for dataset tools
- [Supabase](https://supabase.com/), [Expo](https://expo.dev/) and [FastAPI](https://fastapi.tiangolo.com/)
- The researchers and health bodies listed under [Data and sources](#data-and-sources)
- README layout inspired by [OpenNutriTracker](https://github.com/simonoppowa/OpenNutriTracker) and [Best-README-Template](https://github.com/othneildrew/Best-README-Template)

<p align="right"><a href="#readme-top">Back to top ↑</a></p>

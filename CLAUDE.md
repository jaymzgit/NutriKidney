# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Behavioral guidelines

Bias toward caution over speed. Use judgment on trivial tasks.

### Think before coding

Don't assume. Don't hide confusion. Surface tradeoffs.

- State assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them — don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### Simplicity first

Minimum code that solves the problem. Nothing speculative.

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### Surgical changes

Touch only what you must. Clean up only your own mess.

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it — don't delete it.
- Remove imports/variables/functions that YOUR changes made unused. Don't remove pre-existing dead code unless asked.

Test: every changed line should trace directly to the user's request.

### Goal-driven execution

Define success criteria. Loop until verified.

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## Repo layout

Two apps in one repo:

- **Mobile** (root) — Expo SDK 54 + expo-router + React Native 0.81 + NativeWind 4 + TypeScript. New Architecture enabled. Path alias `@/*` resolves from repo root.
- **Backend** (`backend/`) — FastAPI service; routers under `backend/routers/` mounted at `/auth`, `/food`, `/logs`, `/scan`, `/chat`, `/rag`, `/recipes`. Static food data at `backend/data/food_db.json` (loaded at import time by `routers/food.py` — missing file crashes startup).

### Dependencies

#### Mobile (npm)

| Package | Version | Purpose |
|---------|---------|---------|
| expo | ~54.0.33 | Expo SDK — managed native workflow |
| react | 19.1.0 | UI framework |
| react-native | 0.81.5 | Mobile runtime (New Architecture enabled) |
| expo-router | ~6.0.24 | File-based routing with typed routes |
| nativewind | ^4.2.4 | Tailwind CSS for React Native |
| tailwindcss | ^3.4.19 | Utility-first CSS (used by NativeWind) |
| @supabase/supabase-js | ^2.107.0 | Supabase client (auth + DB) |
| react-native-fast-tflite | ^3.0.1 | On-device TFLite model inference (YOLO26) |
| jpeg-js | ^0.4.4 | Pure-JS JPEG decode for model preprocessing |
| expo-camera | ~17.0.10 | Camera access for food scanning |
| expo-image-picker | ~17.0.11 | Photo gallery access |
| expo-image-manipulator | ~14.0.8 | Image resize for model input (640×640) |
| expo-web-browser | ~15.0.11 | Google OAuth redirect |
| expo-linking | ~8.0.12 | Deep link handling (nutrikidney://auth-callback) |
| expo-dev-client | ~6.0.21 | Custom dev client (required for native modules) |
| expo-system-ui | ~6.0.9 | System UI style configuration |
| react-native-reanimated | ~4.1.1 | Animations |
| react-native-worklets | 0.5.1 | Required by Reanimated 4 |
| react-native-gesture-handler | ~2.28.0 | Touch gesture system |
| react-native-screens | ~4.16.0 | Native screen containers |
| react-native-safe-area-context | ~5.6.0 | Safe area insets |
| react-native-svg | 15.12.1 | SVG rendering (charts, icons) |
| react-native-url-polyfill | ^3.0.0 | URL polyfill for Supabase |
| @react-native-async-storage/async-storage | 2.2.0 | Persistent storage (auth tokens) |
| lucide-react-native | ^1.17.0 | Icon library |
| expo-constants | ~18.0.13 | App constants |
| expo-status-bar | ~3.0.9 | Status bar styling |
| expo-crypto | ~15.0.9 | Crypto utilities |
| @react-native-community/netinfo | 11.4.1 | Online/offline detection for the meal queue |
| expo-build-properties | ~1.0.10 | Android code and resource shrinking (R8) in release builds |
| expo-font, @expo-google-fonts/figtree | ~14.0.12, ^0.4.1 | Figtree typeface |
| expo-print | ~15.0.8 | HTML → PDF doctor report |
| expo-sharing | ~14.0.8 | Share the PDF report |

**Dev dependencies**: TypeScript ~5.9.2, @types/react ~19.1.0

#### Backend (pip)

| Package | Version | Purpose |
|---------|---------|---------|
| fastapi | >=0.115.0 | Web framework |
| uvicorn | >=0.32.0 | ASGI server |
| python-dotenv | >=1.0.0 | .env file loading |
| supabase | >=2.10.0 | Supabase Python client (service role) |
| pydantic | >=2.0.0 | Request/response validation |
| python-multipart | >=0.0.9 | File upload handling |
| PyJWT[crypto] | >=2.8.0 | JWT decode + ES256/RS256 verification |
| httpx | >=0.27.0 | HTTP client (fetch Supabase JWKS) |
| inference-sdk | >=1.3.0 | Roboflow inference API client (lazy import, SCAN_PROVIDER=roboflow only) |
| ai-edge-litert | >=2.0.0 | Runs food_detect.tflite server-side (detector.py) |
| numpy, pillow | — | detector.py preprocessing |

#### Build tools

| Tool | Version | Purpose |
|------|---------|---------|
| eas-cli | 20.3.0 | Expo Application Services (cloud builds) |
| Node.js | 24.x | JavaScript runtime |
| Python | 3.13 | Backend runtime (not 3.14: `inference-sdk` has no wheels) |

### Directory overview

```
app/                          # Expo Router screens (file-based routing)
  _layout.tsx                 # Root navigator + AuthGate (redirects based on auth state)
  welcome.tsx                 # Asked once: health profile for people who joined with Google (skippable)
  alerts.tsx                  # Nutrient alerts full page (exceeded limits + swap suggestions)
  streak.tsx                  # Logging streak calendar
  achievements.tsx            # Level, XP and badges (derived from meals — lib/gamification.ts)
  tips.tsx                    # Personalised diet tips + references (lib/recommendations.ts)
  recipes.tsx                 # CKD-friendly recipe list (data/recipes.ts)
  recipe/[id].tsx             # Recipe detail (read-only)
  settings.tsx                # Tabbed settings (?tab=health|diet|display|data|account) — health form, theme, text size, sign out
  meal-plan.tsx               # Day meal plan the patient can swap (lib/mealPlan.ts, AsyncStorage)
  (auth)/                     # Unauthenticated screens
    _layout.tsx               # Stack navigator, headerShown: false
    login.tsx                 # Email/password + Google OAuth
    register.tsx              # 5-step registration (account → about → health → lifestyle → check answers)
    auth-callback.tsx         # Where Google sends the user back (nutrikidney://auth-callback)
    forgot-password.tsx       # Password reset request
    reset-password.tsx        # New password entry (from email link)
  (tabs)/                     # Main app (authenticated)
    _layout.tsx               # Tabs + TabBarContext; bar itself is components/FloatingTabBar.tsx
    index.tsx                 # Dashboard — day plate, nutrient rows, quests, fluids, today's meals
    scan.tsx                  # Meal logging shell; camera, search, cart and review live in components/scan/
    history.tsx               # Meal history grouped by date, daily totals, expandable cards, pull-to-refresh
    chat.tsx                  # CKD diet assistant chat — MOCK backend
    profile.tsx               # Search bar (lib/appSearch.ts), hero + XP, body stats, weight chart, plan, settings links

lib/                          # Shared utilities (imported via @/lib/*)
  AuthContext.tsx              # AuthProvider + useAuth() — Supabase session, OAuth, profile
  api.ts                      # REST client (api.get/post/put/del) — auto-injects Bearer token
  supabase.ts                 # Supabase client instance (AsyncStorage persistence)
  yolo.ts                     # On-device YOLO26 TFLite inference pipeline
  foodDb.ts                   # Local food database — exact class match, manual search, nutrient scaling
  ckdLimits.ts                # CKD nutrient limits engine (KDOQI guidelines)
  useMeals.ts                 # Hook over mealsStore.ts: shared, optimistic list of meals
  queueCore.ts                # Pure offline-queue rules (used by offlineQueue.tsx)
  parseInput.ts / useField.ts # Tolerant input parsing and inline validation for forms
  authLink.ts                 # Reads Google and password-reset links (PKCE code or tokens)
  allergies.ts / textMatch.ts # Allergy warnings in recipe text (warns only, never says safe); forgiving search
  useNutrientAlerts.ts        # Hook: compares today's real meals to CKD limits, returns alerts
  mealsRepo.ts                # Direct Supabase client for meal CRUD (createMeal, deleteMeal)
  riskEngine.js               # getRiskLevel() — safe/caution/danger based on % of limits
  dummyData.ts                # Test meal data (dummy meals for UI development)
  streak.ts                   # Streak stats + month grid (pure)
  mealTargets.ts              # Per-meal targets: 30/30/30% meals + 10% snack, slot from time, advice
  cookingSwaps.ts             # Herbs-instead-of-salt (−30% Na) / leached veg (−20% K) estimates, saved in meal notes
  gamification.ts             # Kidney Score (0–100), daily quests, XP/levels, badges — all derived from meals
  tabBar.ts                   # useTabBar(): space the floating bar covers, setHidden() for full-screen steps
  fluids.ts                   # useFluids(): daily fluid log + goal (AsyncStorage per user/day)
  egfr.ts                     # stageFromEgfr(): CKD stage from the eGFR entered in Settings
  recommendations.ts          # Rule-based personalised tips (stage, Settings eGFR, comorbidities, today's intake) + REFERENCES
  mealPlan.ts                 # suggestPlan / useMealPlan
  references.ts               # All cited sources (RefKey → citation + URL); recommendations re-exports REFERENCES
  appSections.ts              # Every feature under Track, Eat well, Learn, Progress, You (Home, sidebar, palette)
  useGo.ts                    # Open a feature from anywhere without stacking a second copy of the tabs
  timing.ts                   # useDebounced, throttle, useThrottled
  appSearch.ts                # Profile search index (features + settings) and SETTINGS_TABS
  estimate.ts                 # "~" formatting for estimated portions and nutrients

data/
  recipes.ts                  # Malaysian-adapted CKD recipes; nutrients summed from ASEAN FCD 2014 (Malaysian-named entries), USDA only where ASEAN lacks the ingredient

components/                   # Reusable UI components
  AuthLayout.tsx              # Auth screen template (app icon, title, form area, footer)
  KeyboardAvoider.tsx         # Keeps inputs above the keyboard — used by Screen, AuthLayout, register
  Button.tsx                  # Variants: primary/outline/ghost/destructive-outline
  TextField.tsx               # Label + icon + optional right slot text input
  Skeleton.tsx / WaitState.tsx / Disclosure.tsx # Loading shapes, named waits with a way out, show-more sections
  auth/ profile/ scan/ settings/ # Pieces of the matching screens
  NutrientGrid.tsx            # Home: one row per nutrient Na/K/P/protein (amount, bar, status icon + word)
  FloatingTabBar.tsx          # Floating glass bar, icons + labels, sliding highlight, green Log button
  Glass.tsx / AmbientLight.tsx # Frosted panel and the soft glow behind it (Android draws a tint, not a blur)
  Sidebar.tsx                 # Replaces the tab bar from 900 px (lib/useWide.ts); collapses to icons
  CommandPalette.tsx          # Search features, recipes or ask the assistant. Ctrl/⌘ K, /, N, Alt 1 to 5
  RecipePhoto.tsx             # Dish photo or icon; photos in data/recipePhotos.ts, credits in docs/recipe-photo-credits.md
  Plate.tsx                   # Day plate (rim quarter per nutrient), MealPlate (photo + status rim), levelForRatio()
  NutrientAlert.tsx           # Red alert card (excess amount, offending food, swap suggestion)
  MedicalDisclaimer.tsx       # Collapsible "This is an assistant, not medical advice" — top of every screen
  MealImpact.tsx              # Review: meal slot, cooking swaps, this meal vs slot target, meal Kidney Score, advice
  KidneyScoreHero.tsx         # Home hero: Kidney Score in the day plate, a nutrient named in each corner
  ProfileHero.tsx             # Profile hero: avatar, stage, level/XP bar → achievements
  References.tsx              # Collapsible "Sources (n)" card with links — bottom of every screen that shows sourced numbers
  SectionDivider.tsx          # Heading above a card group (Home, Profile)
  BodyStats.tsx / WheelPicker.tsx # Profile: weight/height/age tiles (no BMI); tap → vertical wheel, like an iPhone alarm
  RulerSlider.tsx             # Horizontal snap ruler for the fluid goal (`step` 100 mL)
  SearchBar.tsx               # Search input with clear button
  QuestList.tsx / FluidCard.tsx # Home: quests (collapsed to next quest, "+N more"), fluid tracker
  KidneyPlanSummary.tsx       # Profile: limits per day/meal/snack, fluid goal, today's plan, links
  MealCard.tsx                # Compact meal summary (time, method icon, items, risk badge)
  MealHistoryItem.tsx         # Expandable meal row (nutrient breakdown, photo thumbnail, delete)
  GoogleIcon.tsx              # Google brand SVG logo

backend/                      # FastAPI service
  main.py                     # App entry — CORS, router includes
  routers/
    auth.py                   # JWT validation via Supabase JWKS (get_current_user dependency)
    food.py                   # POST /food/lookup, /food/parse — strict dish match + portion parsing
    logs.py                   # POST/GET/DELETE /logs/meals — Supabase meal_logs + meal_items
    scan.py                   # POST /scan/detect — local TFLite via detector.py (default) or Roboflow (SCAN_PROVIDER=roboflow)
    chat.py                   # POST /chat — guardrails → hybrid retrieval → JSON answer → citation validator
    rag.py                    # POST /rag/query (eval/debug retrieval), GET /rag/status
    recipes.py                # POST /recipes/import — schema.org Recipe JSON-LD from a URL (SSRF-guarded)
  detector.py                 # Server copy of the lib/yolo.ts pipeline (LiteRT) — keep constants in sync
  cache.py                    # Cache + per-user rate limits + job state: Redis when REDIS_URL is set, else in-process
  jobs.py                     # Background jobs with polling (recipe import); not durable. Contract in backend/README.md
  loadtest/                   # Load test with stubbed Supabase and LLM; results in loadtest/README.md
  rag/guardrails.py           # Pre-LLM classifier: emergency / injection / dosing / diagnosis / off-topic; fixed replies for greetings and app how-to
  rag/answer.py               # Structured-output prompt + validator ("no citation → no claim"); `off_topic` flag catches off-topic questions the rules let through
  rag/retrieval.py            # search_query() (drops "with ckd stage 3", translates common Malay diet words) → BM25 + pgvector fusion, fastembed cross-encoder rerank
  rag/ingest_foods.py         # One kb chunk per food_db.json entry
  rag/migrations/002_metadata.sql  # kb_chunks doc_id/section/verification_note
  migrations/                 # 002 user_fluids + user_settings, 004 indexes + RLS (not yet run on the live project) — run in Supabase SQL editor. schema.sql is for a NEW project only: it drops tables
  tests/                      # unittest suites (no pytest)
  eval/redteam/               # 43 guardrail prompts; `python -m eval.redteam` (`--prompts scope_prompts.json`: 50 off-topic / unlisted-food prompts, needs --live to be meaningful)
  eval/fresh_questions.jsonl  # 20 unseen questions for the claim check; used once on 2026-12-23, write new ones after any chatbot change
  eval/portion_methods.py     # compares portion methods on ECUSTFD (weighed food, not in repo)
  eval/detection.py           # mAP/P/R/latency of the shipped .tflite on a YOLO split → eval/results/
  docker-compose.yml          # local run of the root Dockerfile image
  data/
    food_db.json              # Malaysian food database (37 entries = the 37 model classes; per-field `sources`)

assets/
  models/
    food_detect.tflite        # YOLO26-Nano TFLite model (on-device food detection)

types/
  jpeg-js.d.ts                # Type stubs for jpeg-js decode()

Config files:
  app.json                    # Expo config — plugins: camera, image-picker, fast-tflite, router
  eas.json                    # EAS Build profiles (development, preview, production)
  metro.config.js             # Block backend/venv from bundler, add .tflite to assetExts
  tailwind.config.js          # Builds classes + light/dark CSS variables from theme/tokens.js
  babel.config.js             # NativeWind JSX transform
  tsconfig.json               # Strict mode, @/* path alias, typed routes
  global.css                  # Tailwind directives (@tailwind base/components/utilities)
```

## Mobile commands

```
npm install                    # install JS deps
npx expo start -c              # start Metro, clear cache (use after dep changes)
npx expo start --tunnel        # for physical-device testing off-LAN
npx expo install <pkg>         # prefer over `npm install` for native modules — picks SDK-compatible version
npx expo prebuild              # generate native android/ios projects (required for TFLite)
npx expo run:android           # local APK build + install (requires Android SDK locally)
```

`npm run typecheck` runs tsc. `npm test` runs `tests/*.test.mjs` in plain Node, so only pure `lib/` logic can be tested there. No linter or formatter.

## Building the APK (EAS Build)

The app uses native modules (`react-native-fast-tflite`) that cannot run in Expo Go. Must build a custom dev client or preview APK via EAS Build (Expo's cloud build service). No local Android SDK required — builds happen on Expo's servers.

### Setup (one-time)

```bash
npm install -g eas-cli          # install EAS CLI globally
eas login                       # authenticate with Expo account (opens browser)
eas build:configure             # creates eas.json + links project to EAS
```

This generates `eas.json` with three build profiles:
- **development** — debug build with dev client (for development with Metro)
- **preview** — release build distributed internally (for testing on real devices)
- **production** — release build for Play Store submission

### Building a preview APK

```bash
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "<url>" --visibility plaintext
# repeat for EXPO_PUBLIC_SUPABASE_ANON_KEY (sensitive) and EXPO_PUBLIC_API_URL (plaintext)
```
`eas.json` `build.preview` must include `"environment": "preview"` so those vars reach the build.

What happens:
1. EAS runs `expo prebuild` server-side — `android/` and `ios/` are in `.easignore`, so a local `npx expo prebuild` is optional and never uploaded
2. EAS compresses and uploads the project (~153 MB) to Expo's build servers
3. Cloud builds the APK (handles Android SDK, Gradle, keystore generation)
4. Build link appears in terminal + at https://expo.dev — download the `.apk` from there
5. Install on Android device: transfer APK and open, or use `adb install <path>.apk`

**Env trap:** `.easignore` excludes `.env`, and `EXPO_PUBLIC_*` is inlined at build time, so a preview APK built without the EAS env vars gets `undefined` and crashes in `createClient()`. Also set `EXPO_PUBLIC_API_URL` to the machine's LAN IP (not `localhost`) and run the backend with `--host 0.0.0.0` when testing against a physical phone.

First build generates an Android Keystore automatically (stored on EAS servers). Subsequent builds reuse it.

### Keeping the app small and quick
- `babel.config.js` points each `lucide-react-native` import at its own icon file. Without it all 1,700 icons are bundled.
- Release builds use R8 and resource shrinking (`expo-build-properties` in `app.json`). A new native library may need a keep rule there, so open a real release build after adding one.
- `preview` builds for arm64 phones only. `production` also builds armeabi-v7a, and Google Play sends each phone its own part.
- `plugins/withoutBarcodeScanner.js` leaves out Google's barcode scanner, which expo-camera bundles and this app never uses.
- Do not turn on Metro `inlineRequires`: Worklets then fails and the sign-up screen is blank.

### Build profiles explained (`eas.json`)

| Profile | `distribution` | Purpose |
|---------|----------------|---------|
| `development` | `internal` | Dev client with Metro connection. For active development. |
| `preview` | `internal` | Standalone APK for testing. No Metro needed. |
| `emulator` | `internal` | Same as preview, for an x86_64 Android emulator. |
| `production` | Play Store | Signed AAB for Google Play submission. Auto-increments `versionCode`. |

### Common commands

```bash
eas build --platform android --profile preview    # build installable APK
eas build --platform android --profile development # build dev client
eas build:list                                     # check build status/history
eas submit --platform android                      # submit to Play Store (production)
```

### When to rebuild

Rebuild needed when:
- Adding/removing native modules (e.g., `npx expo install <native-package>`)
- Changing `app.json` plugins
- Updating the TFLite model file (`assets/models/food_detect.tflite`)
- Changing `eas.json` build configuration

**Not** needed for JS-only changes — those hot-reload via Metro during development.

## Backend commands

```
cd backend
uv venv --python 3.13 venv && uv pip install --python venv/bin/python -r requirements.txt
venv/bin/uvicorn main:app --reload --port 8000
docker compose up --build                       # same image as deploy (root Dockerfile)
```

**Deploy:** root `Dockerfile` → Hugging Face Spaces via `deploy/huggingface/push.sh <hf-user>/<space>` (D18; optional per PLAN.md §2). Secrets go in Space settings, never in the upload. CI: `.github/workflows/ci.yml`.

`backend/venv/` and `backend/__pycache__/` are blocked from Metro's resolver in `metro.config.js`; don't move venv elsewhere without updating that block list.

## Environment

`.env` at repo root, loaded by Expo at start. Required:

- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` — Supabase client (`lib/supabase.ts`).
- `EXPO_PUBLIC_API_URL` — backend base URL used by `lib/api.ts` (defaults to `http://localhost:8000`).

Backend reads `SUPABASE_URL` / `SUPABASE_KEY` (service key, **not** the anon key) from its own env via `python-dotenv`.

## Architecture

### Auth flow

Supabase is the auth source of truth. Backend does **not** issue tokens.

- `lib/AuthContext.tsx` — `AuthProvider` wraps the app in `app/_layout.tsx`. Subscribes to `supabase.auth.onAuthStateChange` and toggles `supabase.auth.startAutoRefresh/stopAutoRefresh` on `AppState` foreground/background.
- `app/_layout.tsx` `AuthGate` — route guard. Redirects unauth'd users to `/(auth)/login`, auth'd users out of `(auth)` to `/(tabs)`.
- Google OAuth uses `expo-web-browser` + `expo-linking` deep link (`nutrikidney://auth-callback`), then `supabase.auth.setSession` from the returned fragment params.
- `lib/api.ts` `apiFetch` attaches the current Supabase access token as `Authorization: Bearer …` to every backend call.
- `routers/auth.py` `get_current_user` dependency validates JWT against Supabase JWKS (ES256 or RS256, whichever the project publishes; the current one uses ES256). Used by `logs.py` on all endpoints — `user_id` derived from token, not request body.

### Routing

expo-router file-based routing with **typed routes** enabled (`app.json`). Two route groups:

- `(auth)/` — login, register, forgot/reset password
- `(tabs)/` — index (dashboard), scan, history, chat, profile

Group folders don't appear in URLs; `AuthGate` checks `segments[0]` to know which side a user is on.

Tab navigator has 5 tabs (Home, History, Log Meal, Chat, Profile). `components/FloatingTabBar.tsx` draws them as a floating pill; it hides for the keyboard, camera and meal review.

### Styling

NativeWind 4 with `jsxImportSource: "nativewind"` (set in `babel.config.js`). `global.css` imported at top of `app/_layout.tsx`.

- **Colour**: rice off-white and warm greys plus one accent for actions (`primary`, pandan green). `telang`, `mango` and `bandung` are decoration for icon spots, XP, streaks and tips (`components/IconSpot.tsx`), never a nutrient or a limit. `flame` is only for an active streak. `caution`/`danger` only mean close to / over a limit, never a nutrient or topic; `fluid` is for the fluid tracker only. No gradients or glows.
- **Day plate**: `hero`, `heroForeground` and `plate` tokens are for the Home hero (and avatar/earned badges).
- **Type**: Figtree, loaded in `app/_layout.tsx`. `font-bold`/`text-*` set the font *file* (`tokens.font`); don't add `fontWeight`, Android would fake a second bold. Raw styles use `fontFamily: tokens.font.bold`.
- **Floating tab bar**: content scrolls under it. `Screen` already pads for it; anything pinned to the bottom of a tab screen needs `useTabBar().space`.
- **Tokens**: `theme/tokens.js` is the single source of truth (light + dark palettes, 4-size type scale, radii, 48pt touch size). Designed for elderly users — every text pair is WCAG AA+ and nothing is below 15px.
- `tailwind.config.js` turns palettes into CSS variables (`:root` / `.dark:root`, `darkMode: "class"`), so semantic classes (`bg-card`, `text-foreground`, `bg-danger-soft`, `text-body`, `rounded-md`) switch theme automatically — never write `dark:` variants or hex in screens. `fontSize`/`fontWeight` are replaced, not extended (utilities in the Tailwind plugin): only `text-caption|body|title|display` and `font-normal|bold` exist.
- Where className can't reach (icon `color`, SVG, navigation options) use `const { colors } = useTheme()` from `lib/theme.tsx`. It also exposes `preference`/`setPreference` (System/Light/Dark toggle in Settings → Display, persisted in AsyncStorage), `shadow`, and `reduceMotion`.
- Shared UI: `Screen`, `ScreenHeader`, `Card`, `Button`, `TextField`, `Chip`, `SegmentedControl`, `StatusBadge` (safe/caution/danger = icon + word + colour), `Banner`, `EmptyState`/`ErrorState`/`LoadingState`, `useToast()`.

### On-device food detection (scan flow)

End-to-end: Camera → YOLO26 → Food DB match → Portion estimation → Review → Supabase.

1. **Model loading** (`lib/yolo.ts`): `loadModel()` lazy-loads `assets/models/food_detect.tflite` via `react-native-fast-tflite`. Called once on scan screen mount. Requires custom dev client (APK), not Expo Go.

2. **Image capture** (`components/scan/CameraScreen.tsx`, `useMealScan.ts`): CameraView or ImagePicker captures photo. URI passed to `detectFood()`.

3. **Preprocessing** (`lib/yolo.ts` → `preprocessImage`): Resize to 640×640 via expo-image-manipulator → fetch URI as ArrayBuffer → decode JPEG via `jpeg-js` → convert to NHWC Float32Array normalized [0,1] (R,G,B interleaved per pixel).

4. **Inference** (`lib/yolo.ts` → `detectFood`): Runs the TFLite model with `await model.run()`, one at a time. Do not use `runSync`: it freezes the screen, so Cancel can't be pressed. Output tensor shape: `[1, max_dets, 6]` — NMS output format `[x1, y1, x2, y2, score, class_idx]`, coordinates normalized to [0,1].

5. **Post-processing** (`lib/yolo.ts` → `postProcess`): Reads the exported model's input/output shapes at load time (NCHW or NHWC, 640 or 800 input, NMS `[1, N, 6]` or raw `[1, 4+C, anchors]`). Applies confidence threshold (0.25), reverses the letterbox, and runs Non-Maximum Suppression (IoU threshold 0.3). `CLASS_NAMES` array (37 Malaysian foods, model order) must match the model's training class order and `food_db.json` `class_label` values.

6. **Food DB cross-reference** (`lib/foodDb.ts` → `matchFood`): Exact match of the detector's `className` to a `class_label` (case, `-` and `_` ignored). There is no fuzzy or vector matching, so a scanned dish can never take another dish's nutrients; an unknown class is dropped, as on the server.

7. **Portion estimation** (`components/scan/`): Bounding box area as proxy for portion size:
   ```
   areaFraction = (bbox.width × bbox.height) / (imageWidth × imageHeight)
   portionScale = clamp(0.5, areaFraction / food.ref_area, 2.0)
   estimatedPortion = food.portion_g × portionScale
   ```
   `ref_area` = usual box share of the photo for that dish (median of train+valid labels, one-day `IMG_<date>` sessions left out), made by `backend/eval/reference_area.py`; re-run it with `--write` after retraining. Weak values: Mee Goreng (4 boxes), Nasi Briyani (11). Clamped to 0.5×–2.0× to avoid extremes.

8. **Nutrient scaling** (`lib/foodDb.ts` → `scaleFood`): All 7 nutrients (calories, K, P, Na, protein, carbs, fat) scale linearly: `scaled = base × (estimatedPortion / food.portion_g)`.

9. **Review screen** (`components/scan/ReviewScreen.tsx`): Shows captured image with colored bounding box overlays (absolutely-positioned Views). Per-item cards show portion ±5g adjustment, 7-nutrient grid. User can add/remove items before logging; "Missing a food?" searches the 37 dishes (`added: true`, no confidence shown). A photo with no detections also opens this screen.

10. **Logging**: Cart submitted via `createMeal()` in `lib/mealsRepo.ts` (direct Supabase client, bypasses FastAPI). Scan photo URI persisted to AsyncStorage keyed by `meal_photo_${mealId}`.

**API fallback**: If TFLite model not loaded, scan falls back to `POST /scan/detect`, which runs the same `.tflite` server-side via `backend/detector.py` (or Roboflow with `SCAN_PROVIDER=roboflow`). Shown as amber warning in UI.

### Manual search flow

`components/scan/FoodSearch.tsx` → `searchFoods()` from `lib/foodDb.ts` → word search (every typed word must appear in the name or an alias) in `food_db.json` → results displayed → tap to add to cart with default portion → adjust → log. Fully offline, no backend call.

### Food database

`backend/data/food_db.json` — single source of truth, shared by:
- **Frontend**: imported directly in `lib/foodDb.ts` (bundled into JS at build time)
- **Backend**: loaded by `routers/food.py` at startup

37 entries, exactly one per model class (enforced by `backend/tests/test_food_scope.py`): the app is a proof of concept that covers only trained dishes. Typed names go through `match_dish` in `routers/food.py`, which returns nothing for other foods. Recipes and the meal plan are read-only and cannot be logged. Each entry has `sources` (field → `MyFCD` / `Haron 2022` / `Yeo 2021` / `ASEAN FCD 2014` / `TKPI` / `USDA FDC`, keys match `lib/references.ts`) and `references` (key → URL). Since 2026-12-24 no value is an estimate: all 259 nutrient values and 37 portions name a published record (`tests/test_food_scope.py` enforces it). 98 nutrient values and 12 portions use the closest listed dish, named per field in `similar_dish`; 161 use the same dish. MyFCD values come from archived 1997 pages; TKPI values and three current MyFCD records come from a public GitHub copy and still need checking against the official sites. SG FoodID (`robots.txt` disallows bots) and the live MyFCD site (bot check) must be read by hand. `docs/food-data-sources.md` lists every dish. Source priority for any new data: Malaysian → South-East Asian → international guidelines → US → European; `lib/references.ts` is ordered the same way. After changing values, re-run `rag/ingest_foods.py` so the chatbot sees them. Each entry: `{ name, class_label, aliases[], portion_g, ref_area, calories, potassium_mg, phosphorus_mg, sodium_mg, protein_g, carbs_g, fat_g, source, sources, similar_dish?, references }`. Nutrient values are per `portion_g` grams. `class_label` must match the model's class name exactly (normalised for case/underscores/hyphens).

### CKD nutrient limits

`lib/ckdLimits.ts` — returns daily limits based on CKD stage (1–5), weight and diabetes following KDOQI guidelines. Used by dashboard (`index.tsx`) and alerts (`useNutrientAlerts.ts`). Key limits: energy 30 kcal/kg, protein 0.8 g/kg (stages 1–2) → 0.6 g/kg (stages 3–5, or 0.8 with diabetes: MOH CPG 2018), sodium/potassium/phosphorus progressively restricted.

### Backend data model

- `food/lookup` and `food/parse` are **stateless** — they only read the in-memory `FOOD_DB` (JSON file loaded once). Nutrient scaling via `scale_food` is linear from the DB portion.
- `food/parse` uses a regex ladder (`PORTION_PATTERNS`) for portion units (plate/bowl/cup/piece/etc.) → grams, then `match_dish` (every word of a dish name or alias must be present). Foods outside the 37 dishes return zero nutrients and `confidence=0.1`; the app does not log them.
- `logs/meals` writes to Supabase tables `meal_logs` (parent) + `meal_items` (children) using the service-role client. All endpoints use `get_current_user` dependency — `user_id` derived from verified JWT.
- `scan/detect` runs `backend/detector.py` (LiteRT, same model + pipeline as `lib/yolo.ts`) by default; `SCAN_PROVIDER=roboflow` uses the Roboflow API (`malaysian-food-recognition-ourez/5`). `GET /health` reports `model_version` (SHA-256 prefix).
- Profile weight saves to `weight_history` with an **upsert on `user_id,recorded_at`** — the table is unique per user per day, so a plain insert fails on the second change that day.
- `food/parse`, `rag/query`, `recipes/import`, `scan/detect` require auth (they spend quota/CPU on a public host).
- CORS reads `CORS_ORIGINS` (comma-separated); default allows local Expo dev origins only. Native app requests send no Origin.

### YOLO26 model training

To retrain or update the on-device model:

```bash
pip install ultralytics

# Export dataset from Roboflow as "YOLOv8" format (same for YOLO26)
# Train YOLO26-Nano
yolo detect train data=path/to/data.yaml model=yolo26n.pt epochs=100 imgsz=640

# Export to TFLite (float16 quantization)
yolo export model=runs/detect/train/weights/best.pt format=tflite half=True

# Place in project
cp best_float16.tflite assets/models/food_detect.tflite
```

Newer exports keep weights outside the flatbuffer, which fails on Android only ("Failed to run TFLite Model"). Always repack: `cd backend && venv/bin/python inline_weights.py <export>.tflite ../assets/models/food_detect.tflite`.

After replacing the model, verify class order matches `CLASS_NAMES` in `lib/yolo.ts`:
```python
from ultralytics import YOLO
print(YOLO("best.pt").names)
```

### Dashboard and history

- `app/(tabs)/index.tsx` — fetches meals via `useMeals()`, aggregates today's nutrient totals, renders the day plate (`KidneyScoreHero`), 4 nutrient rows (`NutrientGrid`), today's meal cards, and alert badges. Risk level from `getRiskLevel()` (safe/caution/danger based on % of CKD limits).
- `app/(tabs)/history.tsx` — groups meals by date (Today/Yesterday/date strings), shows daily totals card per group, expandable `MealHistoryItem` cards with full nutrient breakdown, meal photo thumbnail (loaded from AsyncStorage), delete with confirmation, pull-to-refresh.
- `app/alerts.tsx` — standalone page listing exceeded limits with swap suggestions (e.g., "Replace anchovies with chicken breast"). Accessible from dashboard alert badge.

### Registration flow

`app/(auth)/register.tsx` — 5-step wizard:
1. **Account**: name (optional), email, password (8+ characters), confirm password
2. **About You**: age, gender, weight (kg), height (cm), all optional
3. **Health**: CKD stage (1–5 selector), diabetes and hypertension (yes / no / blank), eGFR (optional)
4. **Lifestyle**: activity level (selector), dietary preference (selector), allergies
5. **Check your answers** → `supabase.auth.signUp()`

All health/lifestyle data stored as `user_metadata` on the Supabase auth user.

## Gotchas

- **Custom dev client required**: `react-native-fast-tflite` has native code — cannot use Expo Go. Must build via `npx expo prebuild && npx expo run:android`.
- Reanimated 4 requires `react-native-worklets` as a separate package (already in deps). If a bundle error says `Cannot find module 'react-native-worklets/plugin'`, run `npx expo install react-native-worklets` and restart Metro with `-c`.
- After native dep changes, always restart with `npx expo start -c` — Metro caches Babel output aggressively.
- CORS reads `CORS_ORIGINS`; leave unset in prod — the app is native-only (D19, PLAN.archive.md).
- `tsconfig.json` intentionally omits `baseUrl` (deprecated in TS 7); `paths` resolve relative to the tsconfig directory.
- `food_db.json` is shared between frontend (bundled at build time) and backend (loaded at runtime). Changes require both a Metro restart and backend restart to take effect.
- `CLASS_NAMES` in `lib/yolo.ts` (37 classes, model order): Ang Ku Kueh, Apam Balik, Bak Kut Teh, Cendol, Char Kway Teow, Chee Cheong Fun, Chicken Rice, Chicken-Rendang, Chili Pan Mee, Fish-Soup, Fried-Chicken, Fried-Rice, Hokkien-Mee, Karipap, Lo-Mein, Mee Goreng, Mee-Rebus, Mee-Siam, Murtabak, Nasi Briyani, Nasi Kerabu, Nasi Lemak, Pisang Goreng, Popiah, Porridge, Prawn-Noodle, Roti Canai, Roti Jala, Sarawak Laksa, Satay, Soto, Sweet And Sour Pork, Tepung Pelita, Tom Yum, Wantan Mee, kaya toast, ondeh-ondeh. Must match exact training class order — mismatch = wrong food labels. The model's `metadata.json` (the .tflite is a zip) holds the authoritative `names`.
- Profile body stats use `WheelPicker`, which only opens after tapping a tile, to prevent accidental changes while scrolling.

## Offline, sync and storage

- **Meals**: always logged through `useOfflineSync().logMeal()` (`lib/offlineQueue.tsx`) — client UUID, AsyncStorage queue per user when offline, FIFO flush on reconnect/foreground with capped backoff. `createMeal` is idempotent by id. Queued meals show as "Waiting to sync".
- **Call 999** (chat emergency reply): opens the phone's dialler with 999 filled in, only after a tap. It never places the call itself. Warn demo testers.
- **Chat** (`mocks/chat.ts`, name kept for history): real `POST /chat`; caches the last 5 answers (questions without digits only) for offline; canned replies as last resort.
- **Fluids, meal plan, imported recipes**: phone first, mirrored to `user_fluids` / `user_settings` by `lib/cloudSync.ts` when the 002 migration has been run.

## Project status

PLAN.md (local only, not in the repo) is the to-do list; tick its boxes and add a Change Log row with every change. Final scope (from 2026-12-16, ~3 weeks): RAG chatbot end to end, its evaluation, a UI overhaul, demo build. Lab report OCR and lab scanning are removed (2026-12-16); the Supabase `lab_results` table is left in place but unused. `backend/knowledge/` holds 9 ingested documents (git-ignored except `MANIFEST.md`); no medical reviewer has checked them yet. The old full tracker, evidence log and data-source table are in `PLAN.archive.md`.

## Not yet implemented

- **Voice** — dropped from scope (D17).
- **Lab report OCR / lab scanning** — removed 2026-12-16.
- **Portion calibration** — needs weighed meals; out of scope.
- **Hosted backend** and production build — optional (D20).

## Backend tests

```
cd backend && venv/bin/python -m unittest discover tests
venv/bin/python -m eval.redteam
```

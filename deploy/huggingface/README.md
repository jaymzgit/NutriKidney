---
title: NutriKidney API
emoji: 🥗
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
short_description: CKD diet assistant API — food detection, RAG chat
---

# NutriKidney API

FastAPI backend for the NutriKidney mobile app, a diet assistant for people with
chronic kidney disease (CKD) in Malaysia.

- `POST /scan/detect` — 37-class Malaysian food detector (YOLO26-Nano, TFLite,
  the same file the app runs on-device) → portions → K/P/Na/protein from the
  food database.
- `POST /chat` — guarded RAG assistant: pre-LLM guardrails → BM25 + pgvector
  hybrid retrieval → cross-encoder rerank → cited JSON answer.
- `GET /health` — status, detector `model_version` (SHA-256 prefix), uptime.

Every endpoint except `/` and `/health` requires a Supabase JWT.

**Not medical advice.** Source: https://github.com/jaymzgit/NutriKidney

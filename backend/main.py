import os
import time

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables from root .env
load_dotenv(Path(__file__).parent.parent / ".env")

import detector
from routers import auth, chat, food, logs, rag, recipes, scan

STARTED_AT = time.time()


@asynccontextmanager
async def lifespan(_app):
    # Load the detector once at startup so the first scan isn't slow (PLAN 1.16).
    if scan.SCAN_PROVIDER != "roboflow":
        try:
            detector.load()
        except detector.ModelMissing as e:
            print(f"[startup] {e} — /scan/detect will return 503")
    yield


app = FastAPI(title="CKD Smart Diet Assistant API", lifespan=lifespan)

# CORS only matters for browsers (Expo web / dev tools); the native app sends
# no Origin header. Allowed origins come from CORS_ORIGINS (comma-separated);
# the default covers local Expo dev servers only.
DEFAULT_CORS_ORIGINS = "http://localhost:8081,http://localhost:19006,http://127.0.0.1:8081"
CORS_ORIGINS = [
    o.strip() for o in os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS).split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router, prefix="/auth")
app.include_router(chat.router, prefix="/chat")
app.include_router(food.router, prefix="/food")
app.include_router(logs.router, prefix="/logs")
app.include_router(rag.router, prefix="/rag")
app.include_router(recipes.router, prefix="/recipes")
app.include_router(scan.router, prefix="/scan")

@app.get("/")
async def main():
    return {"message": "backend server is up and running"}


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "scan_provider": scan.SCAN_PROVIDER,
        "model_version": detector.model_version(),
        "uptime_s": round(time.time() - STARTED_AT),
    }

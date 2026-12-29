import os
import time

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables from root .env
load_dotenv(Path(__file__).parent.parent / ".env")

import cache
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


class BodyLimit:
    """413 for large bodies, before FastAPI stores them (multipart goes to disk first)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit = scan.MAX_UPLOAD_BYTES if scope["path"].startswith("/scan/") else 1024 * 1024
        length = next((v for k, v in scope["headers"] if k == b"content-length"), b"0")
        seen, started = 0, False
        too_large = JSONResponse({"detail": "Upload is too large."}, status_code=413)
        if length.isdigit() and int(length) > limit:
            return await too_large(scope, receive, send)

        async def counted():  # chunked uploads have no Content-Length
            nonlocal seen
            message = await receive()
            seen += len(message.get("body", b""))
            if seen > limit:
                raise _BodyTooLarge
            return message

        async def tracked(message):
            nonlocal started
            started = True
            await send(message)

        try:
            await self.app(scope, counted, tracked)
        except _BodyTooLarge:
            if not started:
                await too_large(scope, receive, send)


class _BodyTooLarge(BaseException):  # not an Exception, so body parsers can't turn it into a 400
    pass


app.add_middleware(BodyLimit)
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
        "cache": cache.backend(),
        "uptime_s": round(time.time() - STARTED_AT),
    }

"""
routers/rag.py — retrieval API for evaluation and debugging (PLAN.md W5).

POST /rag/query  {question, top_k=5, mode="hybrid+rerank"}
  → {results: [{ref, id, content, source, page, heading, verification_note, scores}], latency_ms}
  Auth + per-user rate limit. 503 {retryable: true} when retrieval fails.
  recall_at_5 is NOT computed here (needs gold labels — eval only, D4).

GET /rag/status
  → {ok, kb_chunks, embed_model, embed_dim, llm_provider, reranker, version}
  Never returns keys or document text.
"""

from __future__ import annotations

import time
from typing import Literal, Optional

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import cache
from routers.auth import get_current_user
from routers.chat import _check_rate_limit
from rag import llm, retrieval, store
from rag.config import EMBED_DIM, EMBED_MODEL

router = APIRouter()
VERSION = "2026-11-24"


class RagQuery(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    top_k: int = Field(default=5, ge=1, le=20)
    mode: Literal["bm25", "dense", "hybrid", "hybrid+rerank"] = "hybrid+rerank"


class RagResult(BaseModel):
    ref: int
    id: int  # kb_chunks.id — use as gold_chunk_ids in eval/qa_pairs.jsonl
    content: str
    source: str
    page: Optional[int] = None
    heading: Optional[str] = None
    verification_note: Optional[str] = None
    scores: dict[str, float]


class RagResponse(BaseModel):
    results: list[RagResult]
    latency_ms: int


@router.post("/query", response_model=RagResponse)
def rag_query(req: RagQuery, user_id: str = Depends(get_current_user)):
    # sync on purpose: retrieval blocks, so FastAPI runs this in its thread pool
    _check_rate_limit(user_id)
    t0 = time.perf_counter()
    try:
        hits = retrieval.retrieve(req.question, top_k=req.top_k, mode=req.mode)
    except Exception as e:
        print(f"[rag] retrieval failed: {type(e).__name__}")
        return JSONResponse(status_code=503, content={"detail": "Retrieval unavailable", "retryable": True})
    results = [
        RagResult(
            ref=i,
            id=h["id"],
            content=h["content"],
            source=h["source"],
            page=h.get("page"),
            heading=h.get("heading"),
            verification_note=h.get("verification_note"),
            scores={k: float(h[k]) for k in ("bm25", "dense", "hybrid", "rerank") if k in h},
        )
        for i, h in enumerate(hits, start=1)
    ]
    return RagResponse(results=results, latency_ms=int((time.perf_counter() - t0) * 1000))


@router.get("/status")
def rag_status():  # sync: count_chunks() is a blocking DB call
    k = cache.key("status")
    n = cache.get(k)  # open to anyone, so don't let it query the database every time
    if n is None:
        n = store.count_chunks()
        cache.set(k, n, 30)
    return {
        "ok": n > 0 and llm.provider_name() != "none",
        "kb_chunks": n,
        "embed_model": EMBED_MODEL,
        "embed_dim": EMBED_DIM,
        "llm_provider": llm.provider_name(),
        "reranker": retrieval.RERANK_MODEL if retrieval.RERANK_ENABLED else None,
        "version": VERSION,
    }

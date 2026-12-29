"""
routers/chat.py — RAG chat endpoint for the CKD diet assistant.

POST /chat { message, history[], ckd_stage }
  0. guardrails (rag/guardrails.py) — emergency / injection / dosing /
     diagnosis / off-topic are answered with a fixed safe reply, no LLM call;
     so are greetings and "how do I log a meal" (allowed, not a refusal)
  1. hybrid BM25 + dense retrieval, reranked top-5 (rag/retrieval.py)
  2. no retrieved source → fixed "no source" reply, no LLM call
     ("no citation → no claim")
  3. free-tier LLM in JSON mode with the retrieved context
  4. citation validator (rag/answer.py) drops uncited/invented claims
     an off-topic question that passed step 0 gets the off-topic reply here
     A question without history may be answered from cache.py instead of steps
     1–4; step 0 and the rate limit always run first.
  5. return { reply, citations[] (only the ones used), refusal, escalate, category }

Degrades gracefully:
  - retrieval failure                → "no source" reply (retrieval="kb_unavailable")
  - LLM quota/timeout/misconfigured  → HTTP 503, the client falls back to canned replies
Logs carry decision metadata only — never the message text.
"""

from __future__ import annotations

import hashlib
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import cache
from routers.auth import get_current_user
from rag import llm, store
from rag.answer import JSON_INSTRUCTIONS, NO_SOURCE_REPLY, validate
from rag.chunking import STANDARD_ANSWERS
from rag.config import DEFAULT_MODELS, RATE_LIMIT_PER_HOUR, resolve_provider
from rag.guardrails import classify
from rag.prompts import SYSTEM_TEMPLATE, build_messages
from rag.retrieval import kb_version
from rag.retrieval import retrieve_cached as retrieve

RAG_TOP_K = 5
ANSWER_TTL_S = 3600
PROMPT_VERSION = hashlib.sha256((SYSTEM_TEMPLATE + JSON_INSTRUCTIONS).encode()).hexdigest()[:12]

router = APIRouter()

# ── Request/response models ───────────────────────────

class ChatTurn(BaseModel):
    role: str  # "user" | "assistant"
    text: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatTurn] = []
    ckd_stage: Optional[str] = None


class Citation(BaseModel):
    ref: int
    source: str
    page: Optional[int] = None
    heading: Optional[str] = None
    verification_note: Optional[str] = None
    snippet: str  # short excerpt shown in the UI chip


# Names patients can read. The file names stay in the database.
SOURCE_NAMES = {
    "moh-cpg-ckd-2018.pdf": "MOH Malaysia CKD guideline 2018",
    "mda-ckd-pre-dialysis-diet.md": "Malaysian Dietitians' Association, The Diet Talk",
    "mda-limiting-sodium.md": "Malaysian Dietitians' Association, Limiting Sodium Intake",
    "mda-controlling-phosphorus.md": "Malaysian Dietitians' Association, Controlling Phosphorus Intake",
    "niddk-ckd-diet-dietitians.pdf": "NIDDK CKD and Diet 2015",
    "niddk-potassium-tips.pdf": "NIDDK Potassium Tips",
    "niddk-sodium-tips.pdf": "NIDDK Sodium Tips",
    "niddk-phosphorus-tips.pdf": "NIDDK Phosphorus Tips",
    "niddk-protein-tips.pdf": "NIDDK Protein Tips",
}


def source_name(chunk: dict) -> str:
    """A standard answer shows the guideline on its "Source:" line, not our file."""
    source = chunk["source"]
    if source == STANDARD_ANSWERS and "Source: " in chunk["content"]:
        return chunk["content"].rsplit("Source: ", 1)[1].strip()
    if source.startswith("food_db.json#"):
        return f"NutriKidney food list, {source.split('#', 1)[1]}"
    return SOURCE_NAMES.get(source, source)


class ChatResponse(BaseModel):
    reply: str
    citations: list[Citation] = []
    retrieval: str  # "ok" | "no_context" | "kb_unavailable" | "skipped"
    provider: str
    category: str = "allow"   # guardrail category (allow | emergency | injection | dosing | diagnosis | off_topic | too_long | no_source)
    refusal: bool = False
    escalate: bool = False


# ── Per-user rate limit (shared by replicas when Redis is on) ──

def _check_rate_limit(user_id: str) -> None:
    if not cache.allow("chat", user_id, RATE_LIMIT_PER_HOUR):
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit: {RATE_LIMIT_PER_HOUR} messages/hour. Try again later.",
        )


def _answer_key(req: ChatRequest) -> tuple[str, str] | None:
    """(cache key, provider), or None when this answer must not be shared.

    History makes an answer personal. The stage, model, prompt and knowledge
    base version are in the key, so a change to any of them starts fresh.
    """
    if req.history:
        return None
    try:
        provider = resolve_provider()[0]
        question = " ".join(req.message.lower().split())
        return cache.key("answer", kb_version(), PROMPT_VERSION, provider, DEFAULT_MODELS[provider],
                         req.ckd_stage, question), provider
    except Exception:  # no LLM key or the database is down: the normal path reports it
        return None


# ── POST /chat ────────────────────────────────────────

@router.post("", response_model=ChatResponse)
def chat(  # sync: retrieval + LLM block, so FastAPI runs this in its thread pool
    req: ChatRequest,
    user_id: str = Depends(get_current_user),
):
    # 0. Guardrails first: refused messages never reach retrieval or the LLM.
    decision = classify(req.message)
    if decision.safe_reply:
        print(f"[chat] guardrail category={decision.category} escalate={decision.escalate}")
        return ChatResponse(
            reply=decision.safe_reply,
            retrieval="skipped",
            provider="guardrail",
            category=decision.category,
            refusal=not decision.allow,
            escalate=decision.escalate,
        )

    _check_rate_limit(user_id)

    cached = _answer_key(req)
    if cached and (hit := cache.get(cached[0])):
        print("[chat] answered from cache")
        return ChatResponse(**hit)

    # 1. Hybrid retrieval + rerank.
    chunks: list[dict] = []
    retrieval = "ok"
    try:
        chunks = retrieve(req.message, top_k=RAG_TOP_K)
        if not chunks:
            # Distinguish "kb never ingested" from "query simply matched nothing".
            retrieval = "no_context" if store.count_chunks() > 0 else "kb_unavailable"
    except Exception as e:  # schema.sql not run, DB down, embedding missing
        print(f"[chat] retrieval failed: {type(e).__name__}")
        retrieval = "kb_unavailable"

    # 2. No citation → no claim.
    if not chunks:
        return ChatResponse(
            reply=NO_SOURCE_REPLY, retrieval=retrieval, provider="none",
            category="no_source", refusal=True,
        )

    # 3. Structured answer.
    system, messages = build_messages(
        message=req.message,
        history=[t.model_dump() for t in req.history],
        ckd_stage=req.ckd_stage,
        chunks=chunks,
    )
    try:
        raw = llm.complete(system + JSON_INSTRUCTIONS, messages, json_mode=True)
        result = validate(raw, n_sources=len(chunks))
        if not result.parse_ok:  # now and then the model returns broken JSON: ask once more
            print("[chat] unreadable reply, asking again")
            raw = llm.complete(system + JSON_INSTRUCTIONS, messages, json_mode=True)
            result = validate(raw, n_sources=len(chunks))
    except Exception as e:
        if not (isinstance(e, RuntimeError) or llm.is_retryable(e)):
            print(f"[chat] LLM error: {type(e).__name__}")
            raise HTTPException(status_code=502, detail="LLM request failed.")
        # Misconfiguration (no API key), quota (429), provider down (5xx) or timeout.
        print(f"[chat] LLM failed: {type(e).__name__}")
        raise HTTPException(
            status_code=503,
            detail="Assistant temporarily unavailable. Try again in a minute.",
            headers={"Retry-After": "60"},
        )

    # 4. Citations were validated above; keep only the sources actually used.
    print(
        f"[chat] answered refs={result.used_refs} dropped={result.dropped_claims} "
        f"parse_ok={result.parse_ok} refusal={result.refusal}"
    )
    citations = []
    for i, c in enumerate(chunks, start=1):
        if i not in result.used_refs:
            continue
        citations.append(
            Citation(
                ref=i,
                source=source_name(c),
                page=c.get("page"),
                heading=c.get("heading"),
                verification_note=c.get("verification_note"),
                snippet=" ".join(c["content"].split())[:160],
            )
        )

    response = ChatResponse(
        reply=result.reply,
        citations=citations,
        retrieval=retrieval,
        provider=llm.provider_name(),
        category="off_topic" if result.off_topic else "no_source" if result.refusal else "allow",
        refusal=result.refusal,
        escalate=result.escalate,
    )
    # Only sourced answers from the model named in the key: no refusals, no backup provider.
    if cached and not response.refusal and not response.escalate and response.provider == cached[1]:
        cache.set(cached[0], response.model_dump(), ANSWER_TTL_S)
    return response

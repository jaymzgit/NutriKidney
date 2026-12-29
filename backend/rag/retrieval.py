"""
rag/retrieval.py — hybrid BM25 + dense retrieval with optional reranking
(PLAN.md W3.2, W4.1, W4.2).

  1. BM25 over every kb_chunks row (in-memory index, rebuilt when the
     knowledge base version changes).
  2. Dense: pgvector top-N via store.match().
  3. Fuse: hybrid = W_BM25 × bm25_norm + W_DENSE × cosine (both 0–1).
  4. Rerank top-N hybrid with a cross-encoder (fastembed TextCrossEncoder,
     ms-marco-MiniLM-L-6-v2) and keep top-K. Falls back to hybrid order if
     the reranker is disabled or fails.

Each result keeps its citation metadata plus "bm25", "dense", "hybrid" and
(when reranked) "rerank" scores.
"""

from __future__ import annotations

import math
import os
import re
import threading
import time
from collections import Counter

import cache
from rag import store
from rag.config import EMBED_MODEL, ONNX_THREADS
from rag.embed import embed_query

W_BM25 = float(os.getenv("RAG_W_BM25", "0.7"))
W_DENSE = float(os.getenv("RAG_W_DENSE", "0.3"))
CANDIDATES = int(os.getenv("RAG_CANDIDATES", "20"))
RERANK_ENABLED = os.getenv("RERANK_ENABLED", "1") not in ("0", "false", "False")
RERANK_MODEL = os.getenv("RERANK_MODEL", "Xenova/ms-marco-MiniLM-L-6-v2")

TOKEN_RE = re.compile(r"[a-z0-9]+")
STOP = set(
    "a an the and or of to in on for with is are be can i my me it this that what which how do does "
    "should much many at as by from your you we our yang dan di ke untuk ini itu saya boleh tak ke".split()
)


# "with CKD stage 3" matches every guideline page about staging and hides the food asked
# about. The stage reaches the LLM separately (rag/prompts.py).
STAGE_RE = re.compile(
    r"\b(?:(?:with|for|on|at|in|if i have|untuk|dengan)\s+)?"
    r"(?:(?:ckd|kidney disease)\s+(?:stage|tahap)|(?:stage|tahap))\s*[1-5][ab]?(?:\s+(?:ckd|kidney disease))?\b",
    re.I,
)

# The documents, embeddings and reranker are English. Dish words (nasi, ayam, ikan, roti) and
# words that are also English (air, had) are left out.
# shortcut: word list, swap for a multilingual embedding model if Malay use grows.
MALAY = {
    "pengganti garam": "salt substitute", "buah pinggang": "kidney", "buah-buahan": "fruits",
    "sayur-sayuran": "vegetables", "sayuran": "vegetables", "sayur": "vegetables", "buah": "fruits",
    "kalium": "potassium", "natrium": "sodium", "garam": "salt", "fosforus": "phosphorus", "fosfat": "phosphate",
    "gula": "sugar", "susu": "milk", "minuman": "drinks", "makanan": "foods", "masakan": "cooking",
    "rempah": "spices", "rendah": "low", "tinggi": "high", "kurangkan": "reduce", "elakkan": "avoid",
    "berapa": "how much", "sehari": "per day", "macam mana": "how", "bagaimana": "how", "apa": "which",
    "pesakit": "patient", "makan": "eat", "minum": "drink",
}
MALAY_RE = re.compile(r"\b(" + "|".join(sorted(MALAY, key=len, reverse=True)) + r")\b", re.I)


def search_query(query: str) -> str:
    """The question as searched: CKD stage removed, common Malay diet words in English."""
    q = MALAY_RE.sub(lambda m: MALAY[m.group(1).lower()], query)
    stripped = STAGE_RE.sub(" ", q)
    # "what is ckd stage 3" is about the stage itself: keep it.
    return " ".join((stripped if set(tokenize(stripped)) - {"ckd", "kidney", "disease", "mean", "means"} else q).split())


def tokenize(text: str) -> list[str]:
    return [t for t in TOKEN_RE.findall(text.lower()) if t not in STOP]


class BM25:
    """Okapi BM25 (k1=1.5, b=0.75) — small corpora, no extra dependency."""

    def __init__(self, docs: list[list[str]], k1: float = 1.5, b: float = 0.75):
        self.k1, self.b = k1, b
        self.docs = [Counter(d) for d in docs]
        self.lens = [len(d) for d in docs]
        self.avgdl = (sum(self.lens) / len(docs)) if docs else 0.0
        df: Counter = Counter()
        for d in self.docs:
            df.update(d.keys())
        n = len(docs)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}

    def scores(self, query: list[str]) -> list[float]:
        out = []
        for d, dl in zip(self.docs, self.lens):
            s = 0.0
            for t in query:
                tf = d.get(t)
                if not tf:
                    continue
                s += self.idf.get(t, 0.0) * tf * (self.k1 + 1) / (
                    tf + self.k1 * (1 - self.b + self.b * dl / (self.avgdl or 1))
                )
            out.append(s)
        return out


# ── BM25 index cache ─────────────────────────────────

# The knowledge base changes only when someone runs the ingest scripts, so each
# process asks for its version at most once a minute and downloads the chunks
# only when that version changed. A manual UPDATE in SQL needs a restart.
VERSION_CHECK_S = 60

_index_lock = threading.Lock()
_index: dict = {"version": None, "rows": [], "bm25": None}
_seen: dict = {"version": None, "checked": 0.0}


def kb_version() -> str:
    """Version of the knowledge base, at most VERSION_CHECK_S old. Also part of every cache key."""
    if _seen["version"] is None or time.monotonic() - _seen["checked"] > VERSION_CHECK_S:
        _seen["version"] = store.kb_version()
        _seen["checked"] = time.monotonic()
    return _seen["version"]


def _load_index() -> tuple[list[dict], BM25 | None]:
    version = kb_version()
    with _index_lock:
        if _index["version"] != version:
            rows = store.all_chunks()
            _index["rows"] = rows
            _index["bm25"] = BM25([tokenize(r["content"]) for r in rows]) if rows else None
            _index["version"] = version
        return _index["rows"], _index["bm25"]


# ── Reranker ─────────────────────────────────────────

_reranker = None
_reranker_lock = threading.Lock()


def _get_reranker():
    global _reranker
    with _reranker_lock:
        if _reranker is None:
            from fastembed.rerank.cross_encoder import TextCrossEncoder

            _reranker = TextCrossEncoder(model_name=RERANK_MODEL, threads=ONNX_THREADS)
    return _reranker


def rerank(query: str, candidates: list[dict], top_k: int) -> list[dict]:
    if not RERANK_ENABLED or len(candidates) <= 1:
        return candidates[:top_k]
    try:
        scores = list(_get_reranker().rerank(query, [c["content"] for c in candidates]))
    except Exception as e:  # model download/ONNX failure → hybrid order
        print(f"[retrieval] rerank failed, using hybrid order: {type(e).__name__}")
        return candidates[:top_k]
    for c, s in zip(candidates, scores):
        c["rerank"] = float(s)
    return sorted(candidates, key=lambda c: c["rerank"], reverse=True)[:top_k]


# ── Public API ───────────────────────────────────────

def fuse(bm25_hits: dict[int, float], dense_hits: dict[int, float]) -> dict[int, dict]:
    """Normalise BM25 by its max and combine with cosine. Missing score = 0."""
    top = max(bm25_hits.values(), default=0.0) or 1.0
    out = {}
    for cid in set(bm25_hits) | set(dense_hits):
        b = bm25_hits.get(cid, 0.0) / top
        d = dense_hits.get(cid, 0.0)
        out[cid] = {"bm25": round(b, 4), "dense": round(d, 4), "hybrid": round(W_BM25 * b + W_DENSE * d, 4)}
    return out


def retrieve(query: str, top_k: int = 5, mode: str = "hybrid+rerank") -> list[dict]:
    """mode: bm25 | dense | hybrid | hybrid+rerank. Returns chunk dicts with scores."""
    query = search_query(query)
    rows, bm25 = _load_index()
    by_id = {r["id"]: r for r in rows}

    bm25_hits: dict[int, float] = {}
    if mode != "dense" and bm25:
        scores = bm25.scores(tokenize(query))
        ranked = sorted(range(len(rows)), key=lambda i: scores[i], reverse=True)[:CANDIDATES]
        bm25_hits = {rows[i]["id"]: scores[i] for i in ranked if scores[i] > 0}

    dense_hits: dict[int, float] = {}
    if mode != "bm25":
        for h in store.match(embed_query(query), top_k=CANDIDATES, threshold=0.0):
            dense_hits[h["id"]] = float(h.get("similarity") or 0.0)
            by_id.setdefault(h["id"], h)

    fused = fuse(bm25_hits, dense_hits)
    key = {"bm25": "bm25", "dense": "dense"}.get(mode, "hybrid")
    ordered = sorted(fused.items(), key=lambda kv: kv[1][key], reverse=True)[:CANDIDATES]
    candidates = [
        {
            "id": cid,
            "content": by_id[cid]["content"],
            "source": by_id[cid]["source"],
            "page": by_id[cid].get("page"),
            "heading": by_id[cid].get("heading"),
            "verification_note": by_id[cid].get("verification_note"),
            **sc,
        }
        for cid, sc in ordered
        if cid in by_id
    ]
    if mode == "hybrid+rerank":
        return rerank(query, candidates, top_k)
    return candidates[:top_k]


CACHE_TTL_S = 3600


def retrieve_cached(query: str, top_k: int = 5) -> list[dict]:
    """retrieve() for the chat. Eval and /rag/query call retrieve() so they measure the real thing."""
    k = cache.key("retrieval", kb_version(), " ".join(query.lower().split()), top_k,
                  EMBED_MODEL, RERANK_MODEL if RERANK_ENABLED else None, W_BM25, W_DENSE, CANDIDATES)
    hits = cache.get(k)
    if hits is None:
        hits = retrieve(query, top_k=top_k)
        if hits:
            cache.set(k, hits, CACHE_TTL_S)
    return hits

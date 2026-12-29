"""
rag/store.py — Supabase pgvector storage for knowledge chunks.

Schema lives in rag/schema.sql (run once in the Supabase SQL editor):
  - kb_chunks table with a vector(384) column
  - match_chunks() RPC doing cosine similarity + threshold + limit
"""

from __future__ import annotations

import os

import httpx
from supabase import Client, ClientOptions, create_client

from rag.chunking import Chunk
from rag.config import EMBED_DIM, SIMILARITY_THRESHOLD, TOP_K

_client: Client | None = None


def get_client() -> Client:
    global _client
    if _client is None:
        url = os.getenv("SUPABASE_URL", "")
        key = os.getenv("SUPABASE_KEY", "")
        if not url or not key:
            raise RuntimeError("SUPABASE_URL / SUPABASE_KEY not set in backend/.env")
        # One client for all request threads: HTTP/1.1 with a pool (the default is a single
        # HTTP/2 connection and a 120 s timeout). Connecting is retried once.
        _client = create_client(url, key, ClientOptions(httpx_client=httpx.Client(
            timeout=15, follow_redirects=True,
            transport=httpx.HTTPTransport(retries=1, limits=httpx.Limits(max_connections=40, max_keepalive_connections=20)),
        )))
    return _client


def count_chunks() -> int:
    """0 also means 'schema.sql not run yet' — callers surface setup hints."""
    try:
        res = get_client().table("kb_chunks").select("id", count="exact").limit(1).execute()
        return int(res.count or 0)
    except Exception:
        return 0


def kb_version() -> str:
    """Changes whenever chunks are added or removed. One tiny query; raises when the DB is down."""
    res = (
        get_client().table("kb_chunks").select("id", count="exact")
        .order("id", desc=True).limit(1).execute()
    )
    return f"{int(res.count or 0)}-{res.data[0]['id'] if res.data else 0}"


def kb_ready() -> bool:
    """True when kb_chunks exists and is reachable (even if empty)."""
    try:
        get_client().table("kb_chunks").select("id").limit(1).execute()
        return True
    except Exception:
        return False


def delete_source(source: str) -> None:
    """Remove previous chunks of a document so re-ingesting replaces it."""
    get_client().table("kb_chunks").delete().eq("source", source).execute()


def delete_source_prefix(prefix: str) -> None:
    """Remove every chunk whose source starts with prefix (e.g. "food_db.json#")."""
    get_client().table("kb_chunks").delete().like("source", f"{prefix}%").execute()


# Columns added by rag/migrations/002_metadata.sql (W2.3). Written only when a
# chunk carries them, and dropped on retry if the migration hasn't been run.
META_COLUMNS = ("doc_id", "section", "verification_note")


def _is_missing_column(e: Exception) -> bool:
    msg = str(e)
    return "column" in msg and any(c in msg for c in META_COLUMNS)


def upsert_chunks(chunks: list[Chunk], embeddings: list[list[float]]) -> int:
    if len(chunks) != len(embeddings):
        raise ValueError("chunks and embeddings length mismatch")
    rows = [
        {
            "content": c.text,
            "source": c.source,
            "page": c.page,
            "heading": c.heading,
            "embedding": emb,
            **{k: c.meta[k] for k in META_COLUMNS if c.meta.get(k)},
        }
        for c, emb in zip(chunks, embeddings)
    ]
    # Batch to keep request bodies sane.
    batch = 50
    for i in range(0, len(rows), batch):
        part = rows[i : i + batch]
        try:
            get_client().table("kb_chunks").insert(part).execute()
        except Exception as e:
            if not _is_missing_column(e):
                raise
            print("[store] metadata columns missing — run rag/migrations/002_metadata.sql; inserting without them")
            stripped = [{k: v for k, v in r.items() if k not in META_COLUMNS} for r in part]
            get_client().table("kb_chunks").insert(stripped).execute()
    return len(rows)


def all_chunks(page_size: int = 1000) -> list[dict]:
    """Every chunk without embeddings — feeds the BM25 index."""
    cols_meta = "id, content, source, page, heading, verification_note"
    cols_base = "id, content, source, page, heading"
    out: list[dict] = []
    cols = cols_meta
    start = 0
    while True:
        try:
            res = (
                get_client().table("kb_chunks").select(cols).order("id")
                .range(start, start + page_size - 1).execute()
            )
        except Exception as e:
            if cols == cols_meta and _is_missing_column(e):
                cols = cols_base
                continue
            raise
        rows = list(res.data or [])
        out.extend(rows)
        if len(rows) < page_size:
            return out
        start += page_size


def match(
    query_embedding: list[float], top_k: int = TOP_K, threshold: float = SIMILARITY_THRESHOLD
) -> list[dict]:
    """Cosine-similarity search via the match_chunks RPC.

    Returns rows: {id, content, source, page, heading, similarity}.
    """
    res = get_client().rpc(
        "match_chunks",
        {
            "query_embedding": query_embedding,
            "match_count": top_k,
            "match_threshold": threshold,
        },
    ).execute()
    return list(res.data or [])

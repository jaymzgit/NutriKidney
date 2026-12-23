-- ─────────────────────────────────────────────────────────────
-- NutriKidney RAG knowledge base — run ONCE in the Supabase
-- SQL editor (Dashboard → SQL → New query → Run).
-- Idempotent: safe to re-run.
-- ─────────────────────────────────────────────────────────────

create extension if not exists vector;

-- One row per retrievable chunk.
create table if not exists kb_chunks (
  id         bigint generated always as identity primary key,
  content    text        not null,
  source     text        not null,   -- file name shown in citations
  page       int,                    -- PDF page (1-based), null for md/txt
  heading    text,                   -- nearest heading / section
  embedding  vector(384)  not null,  -- must match EMBED_DIM (default MiniLM 384)
  created_at timestamptz  not null default now()
);

-- No policies: only the backend's service key can read or change this table.
alter table kb_chunks enable row level security;

-- Cosine index — speeds up search once the table grows.
create index if not exists kb_chunks_embedding_idx
  on kb_chunks using hnsw (embedding vector_cosine_ops);

-- Retrieval RPC called by backend/rag/store.py
create or replace function match_chunks(
  query_embedding vector(384),
  match_count     int    default 6,
  match_threshold float  default 0.25
)
returns table (
  id          bigint,
  content     text,
  source      text,
  page        int,
  heading     text,
  similarity  float
)
language sql stable
as $$
  select
    k.id,
    k.content,
    k.source,
    k.page,
    k.heading,
    1 - (k.embedding <=> query_embedding) as similarity
  from kb_chunks k
  where 1 - (k.embedding <=> query_embedding) > match_threshold
  order by k.embedding <=> query_embedding
  limit match_count;
$$;

-- Optional: verify it works
-- select count(*) from kb_chunks;

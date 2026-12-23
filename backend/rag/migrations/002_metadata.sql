-- ─────────────────────────────────────────────────────────────
-- W2.3 — retrieval metadata. Run once in the Supabase SQL editor
-- after rag/schema.sql. Idempotent.
-- ─────────────────────────────────────────────────────────────

alter table kb_chunks add column if not exists doc_id text;             -- e.g. "food_db", "kdigo_2024"
alter table kb_chunks add column if not exists section text;            -- finer than heading when known
alter table kb_chunks add column if not exists verification_note text;  -- who verified the source, when

create index if not exists kb_chunks_doc_id_idx on kb_chunks (doc_id);

-- match_chunks now also returns the metadata columns.
drop function if exists match_chunks(vector, int, float);
create or replace function match_chunks(
  query_embedding vector(384),
  match_count     int    default 6,
  match_threshold float  default 0.25
)
returns table (
  id                bigint,
  content           text,
  source            text,
  page              int,
  heading           text,
  doc_id            text,
  section           text,
  verification_note text,
  similarity        float
)
language sql stable
as $$
  select
    k.id, k.content, k.source, k.page, k.heading,
    k.doc_id, k.section, k.verification_note,
    1 - (k.embedding <=> query_embedding) as similarity
  from kb_chunks k
  where 1 - (k.embedding <=> query_embedding) > match_threshold
  order by k.embedding <=> query_embedding
  limit match_count;
$$;

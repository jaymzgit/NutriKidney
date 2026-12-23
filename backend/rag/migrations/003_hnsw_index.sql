-- The ivfflat index (100 lists, 1 probe) searched about 1% of the table, so
-- dense Recall@5 was 0.30 against 0.85 for an exact search (2026-12-23,
-- eval/qa_pairs_draft.jsonl). HNSW has no list count to outgrow. No data changes.
drop index if exists kb_chunks_embedding_idx;
create index kb_chunks_embedding_idx
  on kb_chunks using hnsw (embedding vector_cosine_ops);

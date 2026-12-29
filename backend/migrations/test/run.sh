#!/usr/bin/env bash
# Test the SQL files in a throwaway pgvector container. Never touches Supabase.
#   backend/migrations/test/run.sh > plans.txt
set -euo pipefail
cd "$(dirname "$0")/../.."
C=nk-migration-test
docker run -d --rm --name $C -e POSTGRES_PASSWORD=x pgvector/pgvector:pg17 >/dev/null
trap 'docker rm -f $C >/dev/null' EXIT
until docker exec $C psql -h 127.0.0.1 -U postgres -c 'select 1' >/dev/null 2>&1; do sleep 0.5; done
sql() { docker exec -i $C psql -X -q -v ON_ERROR_STOP=1 -U postgres "$@"; }

for f in migrations/test/stub_auth.sql schema.sql migrations/002_user_fluids_settings.sql \
         rag/schema.sql rag/migrations/002_metadata.sql rag/migrations/003_hnsw_index.sql migrations/test/seed.sql; do
  sql < "$f" >/dev/null 2>&1 || { echo "failed: $f" >&2; sql < "$f"; exit 1; }
done
echo "# BEFORE"; sql < migrations/test/explain.sql
sql < migrations/004_indexes_rls.sql >&2
sql < migrations/004_indexes_rls.sql >&2   # idempotent
echo "# AFTER"; sql < migrations/test/explain.sql

# schema.sql must refuse to wipe a database that has users.
if sql < schema.sql >/dev/null 2>/tmp/nk-guard.$$; then echo "schema.sql wiped a live database" >&2; exit 1; fi
grep -o 'STOPPED: .*' /tmp/nk-guard.$$ >&2; rm -f /tmp/nk-guard.$$
sql < migrations/test/checks.sql >&2

#!/usr/bin/env bash
# Local load test against stubs. Never uses .env, Supabase or a real LLM.
#   backend/loadtest/run.sh [path to an older backend/ to compare with]
set -euo pipefail
cd "$(dirname "$0")"
OLD=${1:-}
PY=../venv/bin/python
docker image inspect nutrikidney-loadtest >/dev/null 2>&1 || docker build -t nutrikidney-loadtest ../..
trap 'docker compose down -v --remove-orphans >/dev/null 2>&1' EXIT

up() {  # up <backend dir> <services...>
  export BACKEND_DIR=$1; shift
  docker compose down -v --remove-orphans >/dev/null 2>&1
  docker compose up -d stub redis "$@" >/dev/null 2>&1
  for s in "$@"; do
    until docker compose exec -T "$s" python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health')" >/dev/null 2>&1; do sleep 1; done
  done
  docker compose up -d --no-deps lb >/dev/null 2>&1  # after the replicas: nginx looks them up once
  until curl -sf 127.0.0.1:8090/health >/dev/null; do sleep 0.5; done
}

echo "| Scenario | Version | Requests/s | p50 ms | p95 ms | Errors | DB calls | LLM calls |"
echo "|---|---|---|---|---|---|---|---|"
if [ -n "$OLD" ]; then up "$OLD" api1; $PY load.py "before, 1 replica"; fi
up "$(realpath ..)" api1;           $PY load.py "after, 1 replica"
up "$(realpath ..)" api1 api2;      $PY load.py "after, 2 replicas"
up "$(realpath ..)" api1 api2 api3; $PY load.py "after, 3 replicas"
echo
CHAT_RATE_LIMIT=20 up "$(realpath ..)" api1 api2
$PY check.py

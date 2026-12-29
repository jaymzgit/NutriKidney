"""Start main:app with the LLM call pointed at the stub. Works for the old and the new backend."""

import os
import sys

import httpx
import uvicorn

sys.path.insert(0, "/app/backend")
from rag import llm  # noqa: E402

_http = httpx.Client(timeout=30, limits=httpx.Limits(max_connections=100))
llm._call = lambda *a, **k: _http.post(os.environ["SUPABASE_URL"] + "/llm").json()

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, log_level="warning")

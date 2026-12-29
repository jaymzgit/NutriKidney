"""
jobs.py — run slow work in the background and let the app poll for it.

State lives in cache.py, so with REDIS_URL any replica can answer the poll.

Limits, on purpose (this is not a durable queue):
  - The work runs inside the replica that accepted it. If that replica restarts,
    the job is lost; the poll reports an error after MAX_AGE_S and the app submits again.
  - State expires after TTL_S. Without Redis (or while Redis is down) only the
    replica that accepted the job knows about it.
"""

from __future__ import annotations

import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

from fastapi import HTTPException

import cache

WORKERS = 4
MAX_PENDING = 16   # running + waiting, per replica
MAX_AGE_S = 180    # longer than a full queue of the slowest job
TTL_S = 900

_pool = ThreadPoolExecutor(max_workers=WORKERS, thread_name_prefix="job")
_slots = threading.BoundedSemaphore(MAX_PENDING)


def _save(job_id: str, owner: str, created: float, status: str, result=None, error=None) -> None:
    cache.set(cache.key("job", job_id), {
        "owner": owner, "created": created, "status": status, "result": result, "error": error,
    }, TTL_S)


def submit(user_id: str, work: Callable[[], dict]) -> str:
    """Queue work() and return the job id. 503 when this replica is full."""
    if not _slots.acquire(blocking=False):
        raise HTTPException(status_code=503, detail="Busy right now. Try again in a moment.", headers={"Retry-After": "10"})
    job_id = uuid.uuid4().hex
    owner = cache.key("owner", user_id)
    created = time.time()

    def run():
        try:
            _save(job_id, owner, created, "running")
            try:
                result, error = work(), None
            except HTTPException as e:
                result, error = None, {"status": e.status_code, "detail": e.detail}
            except Exception as e:
                print(f"[jobs] failed: {type(e).__name__}")
                result, error = None, {"status": 500, "detail": "Something went wrong. Try again."}
            _save(job_id, owner, created, "error" if error else "done", result, error)
        finally:
            _slots.release()

    try:
        _save(job_id, owner, created, "queued")
        _pool.submit(run)
    except BaseException:
        _slots.release()
        raise
    return job_id


def status(user_id: str, job_id: str) -> dict:
    """{status, result, error}. 404 when unknown, expired or someone else's."""
    job = cache.get(cache.key("job", job_id))
    if job is None or job["owner"] != cache.key("owner", user_id):
        raise HTTPException(status_code=404, detail="Job not found. It may have expired.")
    if job["status"] in ("queued", "running") and time.time() - job["created"] > MAX_AGE_S:
        return {"status": "error", "result": None, "error": {"status": 504, "detail": "This took too long. Try again."}}
    return {k: job[k] for k in ("status", "result", "error")}

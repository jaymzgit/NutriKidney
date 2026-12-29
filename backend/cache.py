"""
cache.py — small shared cache, rate limiter and job state.

REDIS_URL set   → Redis, shared by every API replica.
REDIS_URL unset → in-process store with TTL (one uvicorn process only).

Redis is never allowed to fail a request: on any Redis error the call uses the
in-process store, and Redis is skipped for RETRY_S so an outage doesn't add a
timeout to every request. Until Redis is back, each replica counts and caches
on its own.

Keys are HMAC digests (key()), so user ids and questions are never readable in Redis.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import threading
import time
import uuid
from collections import OrderedDict, deque

RETRY_S = 10
MAX_LOCAL_ITEMS = 2000

_lock = threading.Lock()
_items: OrderedDict[str, tuple[float, str]] = OrderedDict()  # key → (expires, json)
_hits: dict[str, deque] = {}

_redis = None
_skip_until = 0.0

# Sliding window in one atomic step, on the Redis clock so replicas agree.
# A refused call is not counted.
_ALLOW_LUA = """
local t = redis.call('TIME')
local now = t[1] + t[2] / 1000000
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, now - ARGV[2])
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[1]) then return 0 end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('EXPIRE', KEYS[1], ARGV[2])
return 1
"""


def key(kind: str, *parts) -> str:
    """"nk:<kind>:<digest>". Keyed with the service key: a plain hash of a short question could be guessed."""
    secret = os.getenv("SUPABASE_KEY", "") or "local"
    msg = json.dumps(parts, ensure_ascii=False, default=str)
    return f"nk:{kind}:{hmac.new(secret.encode(), msg.encode(), hashlib.sha256).hexdigest()}"


def _on_redis(fn):
    """fn(client) → (True, result), or (False, None) when Redis is off or failing."""
    global _redis, _skip_until
    url = os.getenv("REDIS_URL", "")
    if not url or time.monotonic() < _skip_until:
        return False, None
    try:
        if _redis is None:
            import redis

            _redis = redis.Redis.from_url(
                url, decode_responses=True, socket_timeout=0.5, socket_connect_timeout=0.5, health_check_interval=30,
            )
        return True, fn(_redis)
    except Exception as e:  # down, slow, wrong URL, out of memory
        _skip_until = time.monotonic() + RETRY_S
        print(f"[cache] Redis failed ({type(e).__name__}); using the in-process store for {RETRY_S}s")
        return False, None


def backend() -> str:
    """"redis" | "memory" — what the next call will use."""
    return "redis" if os.getenv("REDIS_URL") and time.monotonic() >= _skip_until else "memory"


def get(k: str):
    """The stored JSON value, or None."""
    ok, raw = _on_redis(lambda r: r.get(k))
    if not ok:
        with _lock:
            expires, raw = _items.get(k, (0.0, None))
            if expires <= time.monotonic():
                _items.pop(k, None)
                raw = None
    try:
        return None if raw is None else json.loads(raw)
    except ValueError:
        return None


def set(k: str, value, ttl_s: int) -> None:
    raw = json.dumps(value, ensure_ascii=False)
    ok, _ = _on_redis(lambda r: r.set(k, raw, ex=ttl_s))
    if ok:
        return
    with _lock:
        _items[k] = (time.monotonic() + ttl_s, raw)
        _items.move_to_end(k)
        while len(_items) > MAX_LOCAL_ITEMS:
            _items.popitem(last=False)


def allow(bucket: str, user_id: str, limit: int, window_s: int = 3600) -> bool:
    """Count one call; False when the user already made `limit` calls in the window."""
    k = key(f"rate:{bucket}", user_id)
    ok, res = _on_redis(lambda r: r.eval(_ALLOW_LUA, 1, k, limit, window_s, uuid.uuid4().hex))
    if ok:
        return bool(res)
    now = time.monotonic()
    with _lock:
        if len(_hits) > MAX_LOCAL_ITEMS:  # forget users with nothing in the window
            for other in [o for o, w in _hits.items() if not w or now - w[-1] > window_s]:
                del _hits[other]
        window = _hits.setdefault(k, deque())
        while window and now - window[0] > window_s:
            window.popleft()
        if len(window) >= limit:
            return False
        window.append(now)
        return True


def clear_local() -> None:
    """For tests."""
    global _redis, _skip_until
    with _lock:
        _items.clear()
        _hits.clear()
    _redis, _skip_until = None, 0.0

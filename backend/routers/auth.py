"""
routers/auth.py

JWT validation against Supabase JWKS.

Provides `get_current_user` dependency for other routers to extract
the authenticated user_id from the Authorization header.
"""

import asyncio
import os
import threading
import time

import jwt
import httpx
from fastapi import APIRouter, Depends, HTTPException, Header

router = APIRouter()

SUPABASE_URL = os.getenv("SUPABASE_URL", "")


JWKS_TTL_S = 600        # a revoked key stops working within 10 minutes
JWKS_MIN_REFETCH_S = 30  # tokens with a made-up kid can't make us hammer Supabase

_jwks_lock = threading.Lock()
_jwks: dict = {"keys": {}, "fetched": None, "tried": None}  # keys: kid → JWK


def _fetch_jwks() -> dict:
    url = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    resp = httpx.get(url, timeout=10)
    resp.raise_for_status()
    return resp.json()


def _needs_refresh(kid) -> bool:
    now = time.monotonic()
    if _jwks["tried"] is not None and now - _jwks["tried"] < JWKS_MIN_REFETCH_S:
        return False
    return kid not in _jwks["keys"] or now - _jwks["fetched"] > JWKS_TTL_S


def _refresh_jwks(kid) -> None:
    """Blocking. If Supabase can't be reached, the keys we already have stay in use."""
    with _jwks_lock:
        if not _needs_refresh(kid):  # another request just did it
            return
        try:
            keys = {k["kid"]: k for k in _fetch_jwks().get("keys", []) if k.get("kid")}
            _jwks.update(keys=keys, fetched=time.monotonic())
        except (httpx.HTTPError, ValueError) as e:
            print(f"[auth] JWKS fetch failed: {type(e).__name__}")
        _jwks["tried"] = time.monotonic()


async def _get_signing_key(token: str) -> jwt.PyJWK:
    """Match the token's kid to a key in the JWKS (ES256 or RS256, per project)."""
    kid = jwt.get_unverified_header(token).get("kid")
    if _needs_refresh(kid):
        await asyncio.to_thread(_refresh_jwks, kid)
    if kid in _jwks["keys"]:
        return jwt.PyJWK.from_dict(_jwks["keys"][kid])
    if _jwks["fetched"] is None:  # never reached Supabase: our problem, not a bad token
        raise HTTPException(status_code=503, detail="Sign-in check unavailable. Try again shortly.", headers={"Retry-After": "30"})
    raise HTTPException(status_code=401, detail="Signing key not found")


async def get_current_user(authorization: str = Header(...)) -> str:
    """
    FastAPI dependency — extracts and validates the JWT from the
    Authorization header. Returns the user_id (sub claim).

    Usage in a router:
        @router.get("/something")
        async def something(user_id: str = Depends(get_current_user)):
            ...
    """
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header")

    token = authorization[7:]

    try:
        signing_key = await _get_signing_key(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            # From the published key, never from the token header.
            algorithms=[signing_key.algorithm_name],
            audience="authenticated",
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token missing sub claim")

    return user_id


@router.get("/test")
def test_auth():
    return {"message": "auth router working"}


@router.get("/me")
async def get_me(user_id: str = Depends(get_current_user)):
    """Verify token and return the authenticated user_id."""
    return {"user_id": user_id}

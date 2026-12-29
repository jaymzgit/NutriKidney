"""Stand-in for Supabase (auth keys + REST) and the LLM. Nothing here reaches the internet.

Fixed delays imitate the network: 20 ms per database call, 500 ms per LLM answer.
"""

import asyncio
import json
import time

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI, Request, Response

DB_S, LLM_S = 0.02, 0.5
KEY = ec.generate_private_key(ec.SECP256R1())
JWK = {**json.loads(jwt.algorithms.ECAlgorithm.to_jwk(KEY.public_key())), "kid": "k", "alg": "ES256", "use": "sig"}
FOODS = ["salt", "potassium", "banana", "durian", "soup", "rice", "protein", "phosphorus", "cola", "noodles"]
CHUNKS = [
    {"id": i, "source": "guide.md", "page": i, "heading": FOODS[i % 10], "verification_note": None,
     "content": f"Section {i}. " + f"Advice about {FOODS[i % 10]} and {FOODS[i // 10 % 10]} for people with kidney disease. " * 9}
    for i in range(1, 601)
]
MEALS = [
    {"id": f"m{i}", "method": "scan", "risk_level": "safe", "notes": None, "logged_at": "2026-12-01T08:00:00Z",
     "meal_items": [{"id": f"i{i}{j}", "food_name": "Satay", "calories": 100, "sodium_mg": 50} for j in range(3)]}
    for i in range(30)
]
app = FastAPI()
calls: dict[str, int] = {}


def count(name: str):
    calls[name] = calls.get(name, 0) + 1


@app.get("/calls")
def get_calls(reset: bool = False):
    out = dict(calls)
    if reset:
        calls.clear()
    return out


@app.get("/token/{user}")
def token(user: str):
    return jwt.encode({"sub": user, "aud": "authenticated", "exp": time.time() + 7200}, KEY, "ES256", headers={"kid": "k"})


@app.get("/auth/v1/.well-known/jwks.json")
def jwks():
    return {"keys": [JWK]}


@app.get("/rest/v1/kb_chunks")
async def kb(req: Request, response: Response):
    count("kb_chunks")
    await asyncio.sleep(DB_S)
    q = req.query_params
    start, n = int(q.get("offset", 0)), int(q.get("limit", 1000))
    rows = CHUNKS[::-1] if ".desc" in q.get("order", "") else CHUNKS
    keep = [c.strip() for c in q.get("select", "id").split(",")]
    response.headers["Content-Range"] = f"0-0/{len(CHUNKS)}"
    return [{k: r[k] for k in keep} for r in rows[start:start + n]]


@app.post("/rest/v1/rpc/match_chunks")
async def match():
    count("match_chunks")
    await asyncio.sleep(DB_S)
    return [{**c, "similarity": 0.6} for c in CHUNKS[:20]]


@app.get("/rest/v1/meal_logs")
async def meals():
    count("meal_logs")
    await asyncio.sleep(DB_S)
    return MEALS


@app.post("/llm")
async def llm():
    count("llm")
    await asyncio.sleep(LLM_S)
    return json.dumps({"answer": "", "claims": [{"text": "Keep portions small.", "citation_ids": [1]}]})

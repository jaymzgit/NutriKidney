"""
routers/recipes.py — import a recipe from a web page (PLAN.md 8.15).

POST /recipes/import {url}
  → {title, url, servings, ingredients[], steps[], nutrition{}, flags[]}
POST /recipes/import/jobs {url} → 202 {job_id, status}, then
GET  /recipes/import/jobs/{job_id} → {job_id, status, result, error}
  Same work in the background (jobs.py), for slow websites. See backend/README.md.

Reads schema.org Recipe JSON-LD (what most recipe sites publish). Nutrition
is only what the page states (schema.org has no potassium/phosphorus), so the
app shows those as unknown and flags kidney-relevant ingredients instead.

The server fetches a user-supplied URL, so it guards against SSRF: http(s)
only, every resolved address must be public, the connection goes to the address
that was checked (so DNS can't change in between), redirects are followed
manually (max 3) and re-checked, 10 s per read, 25 s in total, 2 MB cap.
"""

from __future__ import annotations

import asyncio
import ipaddress
import json
import re
import socket
from typing import Literal, Optional
from urllib.parse import urljoin, urlparse

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import jobs
from routers.auth import get_current_user
from routers.chat import _check_rate_limit

router = APIRouter()

MAX_BYTES = 2 * 1024 * 1024
TIMEOUT_S = 10
TOTAL_TIMEOUT_S = 25
MAX_REDIRECTS = 3
UA = "NutriKidney-recipe-import/1.0"

FLAG_RULES = [
    ("sodium", r"\bsalt\b|garam|soy sauce|kicap|oyster sauce|fish sauce|stock cube|bouillon|belacan|ikan bilis|anchov|\bmsg\b|seasoning|cheese|bacon|ham\b|sausage",
     "Use herbs, lemon or our salt-free blend instead; halve sauces."),
    ("potassium", r"potato|tomato|banana|spinach|avocado|coconut water|dried fruit|raisin|dates|lentil|kidney bean|chickpea|pumpkin|mushroom|orange juice|durian",
     "Use less, or boil and drain the vegetables first."),
    ("phosphorus", r"cheese|milk|yogh?urt|nuts?\b|peanut|almond|cola|baking powder|processed|sausage|nugget|chocolate|cocoa|whole ?grain|bran",
     "Swap for lower-phosphorus choices (e.g. rice milk, white bread, fresh meat)."),
]


class ImportRequest(BaseModel):
    url: str = Field(min_length=8, max_length=2000)


class Flag(BaseModel):
    nutrient: str
    ingredient: str
    tip: str


class ImportedRecipe(BaseModel):
    title: str
    url: str
    servings: Optional[str] = None
    ingredients: list[str]
    steps: list[str]
    nutrition: dict[str, Optional[float]]
    flags: list[Flag]


# ── SSRF guard ───────────────────────────────────────

def _check_public(url: str) -> str:
    """The public IP address to connect to. Raises 400 for anything else."""
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        raise HTTPException(status_code=400, detail="Use a normal http(s) web address.")
    try:
        infos = socket.getaddrinfo(p.hostname, p.port or (443 if p.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except (OSError, ValueError):  # unknown host, bad port, bad IDN
        raise HTTPException(status_code=400, detail="That website couldn't be found.")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_multicast:
            raise HTTPException(status_code=400, detail="That address isn't allowed.")
    return infos[0][4][0]


async def _fetch(url: str) -> str:
    async with httpx.AsyncClient(timeout=TIMEOUT_S, follow_redirects=False, headers={"User-Agent": UA}) as client:
        for _ in range(MAX_REDIRECTS + 1):
            ip = await asyncio.to_thread(_check_public, url)
            target = httpx.URL(url)
            async with client.stream(
                "GET", target.copy_with(host=ip),
                headers={"Host": target.netloc.decode()}, extensions={"sni_hostname": target.host},
            ) as r:
                if r.is_redirect:
                    url = urljoin(url, r.headers.get("location", ""))
                    continue
                if r.status_code >= 400:
                    raise HTTPException(status_code=502, detail=f"The website answered {r.status_code}.")
                if "html" not in r.headers.get("content-type", ""):
                    raise HTTPException(status_code=422, detail="That link isn't a web page.")
                body = bytearray()
                async for chunk in r.aiter_bytes():
                    body += chunk
                    if len(body) > MAX_BYTES:
                        raise HTTPException(status_code=413, detail="That page is too large.")
                return body.decode(r.encoding or "utf-8", errors="replace")
    raise HTTPException(status_code=502, detail="Too many redirects.")


# ── Parsing ──────────────────────────────────────────

def _find_recipe(node) -> Optional[dict]:
    if isinstance(node, list):
        for n in node:
            if (r := _find_recipe(n)) is not None:
                return r
    elif isinstance(node, dict):
        t = node.get("@type")
        types = t if isinstance(t, list) else [t]
        if "Recipe" in types:
            return node
        for key in ("@graph", "mainEntity", "itemListElement"):
            if key in node and (r := _find_recipe(node[key])) is not None:
                return r
    return None


# Patterns here must stay linear on hostile pages: one slow regex blocks the whole process.
LD_JSON_RE = re.compile(r"<script\b[^<>]{0,500}application/ld\+json[^<>]{0,500}>", re.I)
SCRIPT_END_RE = re.compile(r"</script", re.I)


def extract_recipe(html: str) -> Optional[dict]:
    pos = 0
    while (start := LD_JSON_RE.search(html, pos)) and (end := SCRIPT_END_RE.search(html, start.end())):
        pos = end.end()
        try:
            r = _find_recipe(json.loads(html[start.end():end.start()].strip()))
        except (ValueError, RecursionError):
            continue
        if r is not None:
            return r
    return None


def _text(v) -> str:
    return re.sub(r"<[^<>]+>", "", str(v or "")).strip()


def _steps(v) -> list[str]:
    if isinstance(v, str):
        return [s.strip() for s in re.split(r"\n+|(?<=\.)\s{2,}", _text(v)) if s.strip()]
    out: list[str] = []
    for s in v or []:
        if isinstance(s, dict):
            if s.get("@type") == "HowToSection":
                out.extend(_steps(s.get("itemListElement")))
            else:
                out.append(_text(s.get("text") or s.get("name")))
        else:
            out.append(_text(s))
    return [s for s in out if s]


def _num(v) -> Optional[float]:
    m = re.search(r"\d+(?:\.\d+)?", str(v or ""))
    return float(m.group(0)) if m else None


def _grams_or_mg(v, want_mg: bool) -> Optional[float]:
    n = _num(v)
    if n is None:
        return None
    s = str(v).lower()
    if want_mg and re.search(r"\bg\b|gram", s) and "mg" not in s:
        return n * 1000
    if not want_mg and "mg" in s:
        return n / 1000
    return n


def flag_ingredients(ingredients: list[str]) -> list[Flag]:
    flags: list[Flag] = []
    for ing in ingredients:
        low = ing.lower()
        for nutrient, pattern, tip in FLAG_RULES:
            if re.search(pattern, low):
                flags.append(Flag(nutrient=nutrient, ingredient=ing, tip=tip))
    return flags


def to_imported(r: dict, url: str) -> ImportedRecipe:
    raw = r.get("recipeIngredient") or r.get("ingredients") or []
    ingredients = [t for i in (raw if isinstance(raw, list) else [raw]) if (t := _text(i))]
    n = r.get("nutrition")
    n = n if isinstance(n, dict) else {}
    y = r.get("recipeYield")
    return ImportedRecipe(
        title=_text(r.get("name")) or "Imported recipe",
        url=url,
        servings=_text(y[0] if isinstance(y, list) and y else y) or None,
        ingredients=ingredients[:60],
        steps=_steps(r.get("recipeInstructions"))[:40],
        nutrition={
            "calories": _num(n.get("calories")),
            "sodium_mg": _grams_or_mg(n.get("sodiumContent"), want_mg=True),
            "protein_g": _grams_or_mg(n.get("proteinContent"), want_mg=False),
            "carbs_g": _grams_or_mg(n.get("carbohydrateContent"), want_mg=False),
            "fat_g": _grams_or_mg(n.get("fatContent"), want_mg=False),
            "potassium_mg": None,
            "phosphorus_mg": None,
        },
        flags=flag_ingredients(ingredients),
    )


async def _import(url: str) -> ImportedRecipe:
    try:
        async with asyncio.timeout(TOTAL_TIMEOUT_S):
            html = await _fetch(url)
    except (httpx.HTTPError, httpx.InvalidURL, TimeoutError) as e:
        print(f"[recipes] fetch failed: {type(e).__name__}")
        raise HTTPException(status_code=502, detail="Couldn't open that page.")

    def parse() -> Optional[ImportedRecipe]:
        recipe = extract_recipe(html)
        return to_imported(recipe, url) if recipe else None

    if (imported := await asyncio.to_thread(parse)) is None:
        raise HTTPException(status_code=422, detail="No recipe found on that page. Try the recipe's own page.")
    return imported


@router.post("/import", response_model=ImportedRecipe)
async def import_recipe(req: ImportRequest, user_id: str = Depends(get_current_user)):
    await asyncio.to_thread(_check_rate_limit, user_id)
    return await _import(req.url.strip())


# ── Background import ────────────────────────────────

class JobError(BaseModel):
    status: int  # the status the sync route would have answered
    detail: str


class ImportJob(BaseModel):
    job_id: str
    status: Literal["queued", "running", "done", "error"]
    result: Optional[ImportedRecipe] = None
    error: Optional[JobError] = None


@router.post("/import/jobs", response_model=ImportJob, status_code=202)
def submit_import(req: ImportRequest, user_id: str = Depends(get_current_user)):
    _check_rate_limit(user_id)
    url = req.url.strip()
    return ImportJob(job_id=jobs.submit(user_id, lambda: asyncio.run(_import(url)).model_dump()), status="queued")


@router.get("/import/jobs/{job_id}", response_model=ImportJob)
def import_status(job_id: str, user_id: str = Depends(get_current_user)):
    return ImportJob(job_id=job_id, **jobs.status(user_id, job_id))

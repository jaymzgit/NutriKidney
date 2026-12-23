"""
routers/recipes.py — import a recipe from a web page (PLAN.md 8.15).

POST /recipes/import {url}
  → {title, url, servings, ingredients[], steps[], nutrition{}, flags[]}

Reads schema.org Recipe JSON-LD (what most recipe sites publish). Nutrition
is only what the page states (schema.org has no potassium/phosphorus), so the
app shows those as unknown and flags kidney-relevant ingredients instead.

The server fetches a user-supplied URL, so it guards against SSRF: http(s)
only, every resolved address must be public, redirects are followed manually
(max 3) and re-checked, 10 s timeout, 2 MB cap.
"""

from __future__ import annotations

import ipaddress
import json
import re
import socket
from typing import Optional
from urllib.parse import urljoin, urlparse

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from routers.auth import get_current_user
from routers.chat import _check_rate_limit

router = APIRouter()

MAX_BYTES = 2 * 1024 * 1024
TIMEOUT_S = 10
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

def _check_public(url: str) -> None:
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        raise HTTPException(status_code=400, detail="Use a normal http(s) web address.")
    try:
        infos = socket.getaddrinfo(p.hostname, p.port or (443 if p.scheme == "https" else 80))
    except socket.gaierror:
        raise HTTPException(status_code=400, detail="That website couldn't be found.")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_multicast:
            raise HTTPException(status_code=400, detail="That address isn't allowed.")


async def _fetch(url: str) -> str:
    async with httpx.AsyncClient(timeout=TIMEOUT_S, follow_redirects=False, headers={"User-Agent": UA}) as client:
        for _ in range(MAX_REDIRECTS + 1):
            _check_public(url)
            async with client.stream("GET", url) as r:
                if r.is_redirect:
                    url = urljoin(url, r.headers.get("location", ""))
                    continue
                if r.status_code >= 400:
                    raise HTTPException(status_code=502, detail=f"The website answered {r.status_code}.")
                if "html" not in r.headers.get("content-type", ""):
                    raise HTTPException(status_code=422, detail="That link isn't a web page.")
                body = b""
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


def extract_recipe(html: str) -> Optional[dict]:
    for m in re.finditer(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', html, re.S | re.I):
        try:
            data = json.loads(m.group(1).strip())
        except ValueError:
            continue
        if (r := _find_recipe(data)) is not None:
            return r
    return None


def _text(v) -> str:
    return re.sub(r"<[^>]+>", "", str(v or "")).strip()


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
    ingredients = [_text(i) for i in (r.get("recipeIngredient") or r.get("ingredients") or []) if _text(i)]
    n = r.get("nutrition") or {}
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


@router.post("/import", response_model=ImportedRecipe)
async def import_recipe(req: ImportRequest, user_id: str = Depends(get_current_user)):
    _check_rate_limit(user_id)
    try:
        html = await _fetch(req.url.strip())
    except httpx.HTTPError as e:
        print(f"[recipes] fetch failed: {type(e).__name__}")
        raise HTTPException(status_code=502, detail="Couldn't open that page.")
    recipe = extract_recipe(html)
    if recipe is None:
        raise HTTPException(status_code=422, detail="No recipe found on that page. Try the recipe's own page.")
    return to_imported(recipe, req.url.strip())

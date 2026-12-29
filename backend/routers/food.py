"""
routers/food.py

Food lookup and AI parsing endpoints.

Endpoints:
  POST /food/lookup   — search the food database by name
  POST /food/parse     — parse a natural-language meal description into structured food items
                         (free-tier LLM extraction first, regex ladder as fallback)
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional
import json
import os
import re
from difflib import SequenceMatcher

import cache
from rag.config import RATE_LIMIT_PER_HOUR
from routers.auth import get_current_user

router = APIRouter()

# ── Load the food database ──────────────────────────
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
FOOD_DB_PATH = os.path.join(DATA_DIR, "food_db.json")

def load_food_db():
    with open(FOOD_DB_PATH, "r", encoding="utf-8") as f:
        return json.load(f)

FOOD_DB = load_food_db()

# ── Request / Response models ───────────────────────

class FoodLookupRequest(BaseModel):
    query: str = Field(max_length=200)  # open endpoint: keep the fuzzy match cheap
    portion_g: Optional[float] = None  # If provided, scale nutrients to this portion

class FoodItem(BaseModel):
    name: str
    portion_g: float
    calories: float
    potassium_mg: float
    phosphorus_mg: float
    sodium_mg: float
    protein_g: float
    carbs_g: float
    fat_g: float
    confidence: float

class FoodLookupResponse(BaseModel):
    found: bool
    items: list[FoodItem]

class ParseMealRequest(BaseModel):
    text: str  # e.g. "I had 1 plate of rice with chicken and kangkung"

class ParseMealResponse(BaseModel):
    items: list[FoodItem]
    raw_text: str
    method: str = "regex"  # "llm" | "regex"

# ── Dish matching ───────────────────────────────────

def _words(text: str) -> list[str]:
    return re.findall(r"[a-z]+", text.lower())

def _same_word(a: str, b: str) -> bool:
    """Equal, or a small typo in a longer word (short words like soto/sotong must be exact)."""
    return a == b or (min(len(a), len(b)) >= 5 and SequenceMatcher(None, a, b).ratio() >= 0.8)

def match_dish(query: str) -> Optional[dict]:
    """
    The trained dish a typed name refers to, or None.

    The app covers only the model's classes, so every word of a dish name or
    alias must be in the query: "nasi lemak ayam" is Nasi Lemak, but "fried
    egg" is not Fried Rice. The longest matching name wins.
    """
    q = _words(query)
    best, best_len = None, 0
    for food in FOOD_DB:
        for name in [food["name"], *food.get("aliases", [])]:
            words = _words(name)
            size = sum(map(len, words))
            if size > best_len and all(any(_same_word(w, x) for x in q) for w in words):
                best, best_len = food, size
    return best

def scale_food(food: dict, target_portion_g: float) -> dict:
    """Scale nutrient values from the database portion to a target portion."""
    base_portion = food["portion_g"]
    if base_portion <= 0:
        return food
    ratio = target_portion_g / base_portion
    return {
        **food,
        "portion_g": target_portion_g,
        "calories": round(food["calories"] * ratio, 1),
        "potassium_mg": round(food["potassium_mg"] * ratio, 1),
        "phosphorus_mg": round(food["phosphorus_mg"] * ratio, 1),
        "sodium_mg": round(food["sodium_mg"] * ratio, 1),
        "protein_g": round(food["protein_g"] * ratio, 1),
        "carbs_g": round(food["carbs_g"] * ratio, 1),
        "fat_g": round(food["fat_g"] * ratio, 1),
    }

# ── POST /food/lookup ───────────────────────────────

@router.post("/lookup", response_model=FoodLookupResponse)
def lookup_food(req: FoodLookupRequest):
    """
    Look up a trained dish by name.
    If portion_g is provided, nutrients are scaled to that portion size.
    """
    food = match_dish(req.query)
    if food is None:
        return FoodLookupResponse(found=False, items=[])
    if req.portion_g and req.portion_g > 0:
        food = scale_food(food, req.portion_g)
    return FoodLookupResponse(found=True, items=[FoodItem(**{k: food[k] for k in FoodItem.model_fields if k != "confidence"}, confidence=1.0)])

# ── POST /food/parse ────────────────────────────────

# Common portion patterns for parsing natural language
PORTION_PATTERNS = [
    (r'(\d+)\s*plates?\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)) * 250)),
    (r'(\d+)\s*bowls?\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)) * 300)),
    (r'(\d+)\s*cups?\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)) * 240)),
    (r'(\d+)\s*pieces?\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)) * 80)),
    (r'(\d+)\s*slices?\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)) * 30)),
    (r'(\d+)\s*sticks?\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)) * 20)),
    (r'(\d+)\s*servings?\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)) * 200)),
    (r'(\d+)g\s+(?:of\s+)?(.+)', lambda m: (m.group(2).strip(), float(m.group(1)))),
    (r'(.+)', lambda m: (m.group(1).strip(), None)),  # Fallback: no portion specified
]

def parse_food_segment(segment: str) -> tuple[str, Optional[float]]:
    """Parse a single food mention like '1 plate of rice' into (food_name, portion_g)."""
    segment = segment.strip()
    # Remove leading "I had", "I ate", etc.
    segment = re.sub(r'^(i\s+)?(had|ate|eaten|drink|drank)\s+', '', segment, flags=re.IGNORECASE)
    segment = segment.strip()

    for pattern, extractor in PORTION_PATTERNS:
        m = re.match(pattern, segment, re.IGNORECASE)
        if m:
            food_name, portion = extractor(m)
            if food_name:
                return food_name, portion

    return segment, None

def _to_item(food_name: str, portion_g: Optional[float]) -> FoodItem:
    """Match one food mention against FOOD_DB and scale it to the portion."""
    entry = match_dish(food_name)
    if entry is None:
        # Not a trained dish — zero nutrients; the app reports it and does not log it
        return FoodItem(
            name=food_name.title(),
            portion_g=portion_g or 100,
            calories=0,
            potassium_mg=0,
            phosphorus_mg=0,
            sodium_mg=0,
            protein_g=0,
            carbs_g=0,
            fat_g=0,
            confidence=0.1,
        )

    if portion_g and portion_g > 0:
        entry = scale_food(entry, portion_g)
    return FoodItem(
        name=entry["name"],
        portion_g=entry["portion_g"],
        calories=entry["calories"],
        potassium_mg=entry["potassium_mg"],
        phosphorus_mg=entry["phosphorus_mg"],
        sodium_mg=entry["sodium_mg"],
        protein_g=entry["protein_g"],
        carbs_g=entry["carbs_g"],
        fat_g=entry["fat_g"],
        confidence=0.8,  # read from text, not seen in a photo
    )


LLM_PARSE_INSTRUCTIONS = (
    "You extract foods from a patient's meal description for a kidney diet app. "
    "Reply with ONLY a JSON array, no prose. Each element: "
    '{"food": <short food name, Malaysian names kept as-is>, "portion_g": <estimated grams or null>}. '
    "One element per distinct food. Ignore drinks of plain water. "
    "Typical portions: 1 plate rice dish 250 g, 1 bowl noodles/soup 300 g, 1 cup 240 g, "
    "1 piece 80 g, 1 egg 50 g, 1 slice 30 g, 1 stick satay 20 g. "
    "If the description says 'less' or 'half', reduce the portion accordingly."
)

MAX_LLM_ITEMS = 10


def _llm_extract(text: str) -> Optional[list[tuple[str, Optional[float]]]]:
    """Ask the free-tier LLM for [(food, grams)]. None on any failure."""
    try:
        from rag import llm  # lazy: backend still runs with no LLM configured
        prompt = f"{LLM_PARSE_INSTRUCTIONS}\n\nMeal description: {text}"
        raw = llm.complete(LLM_PARSE_INSTRUCTIONS, [{"role": "user", "content": prompt}])
    except Exception as e:  # missing key, quota, timeout, network
        print(f"[food/parse] LLM unavailable, using regex: {type(e).__name__}")
        return None

    m = re.search(r"\[.*\]", raw, re.DOTALL)
    if not m:
        return None
    try:
        data = json.loads(m.group(0))
    except ValueError:
        return None
    out: list[tuple[str, Optional[float]]] = []
    for el in data[:MAX_LLM_ITEMS] if isinstance(data, list) else []:
        if not isinstance(el, dict) or not str(el.get("food", "")).strip():
            continue
        g = el.get("portion_g")
        grams = float(g) if isinstance(g, (int, float)) and 0 < g <= 2000 else None
        out.append((str(el["food"]).strip(), grams))
    return out or None


@router.post("/parse", response_model=ParseMealResponse)
def parse_meal(req: ParseMealRequest, user_id: str = Depends(get_current_user)):
    """
    Parse a natural language meal description into structured food items.
    Example: "I had 1 plate of rice with chicken and kangkung"

    Auth required: the LLM step spends the shared free-tier quota.
    """
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text cannot be empty")
    if len(text) > 500:
        raise HTTPException(status_code=400, detail="Description too long (max 500 characters)")

    # Sync handler: llm.complete blocks, so FastAPI runs this in its thread pool.
    # Over the hourly limit the regex parser still answers.
    llm_items = _llm_extract(text) if cache.allow("parse", user_id, RATE_LIMIT_PER_HOUR) else None
    if llm_items:
        return ParseMealResponse(items=[_to_item(n, g) for n, g in llm_items], raw_text=text, method="llm")

    # Split on common separators: "and", "with", ","  
    # But keep "chicken rice" together — split on connectors only
    segments = re.split(r'\s+(?:and|with|,)\s+', text, flags=re.IGNORECASE)
    # Also handle "I had X, Y, and Z" patterns
    cleaned_segments = []
    for seg in segments:
        seg = seg.strip().rstrip('.')
        if seg:
            cleaned_segments.append(seg)

    items = [_to_item(*parse_food_segment(seg)) for seg in cleaned_segments]
    return ParseMealResponse(items=items, raw_text=text, method="regex")
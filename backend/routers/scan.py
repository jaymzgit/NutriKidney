"""
routers/scan.py

Food detection endpoint.

Accepts an uploaded image, runs the detector, cross-references detected food
names against the local food database for nutrient data.

SCAN_PROVIDER=local (default) runs the same TFLite file the app bundles via
detector.py; SCAN_PROVIDER=roboflow calls the Roboflow serverless API.
"""

import base64
import io
import os
import threading

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel

import detector
from routers.auth import get_current_user
from routers.food import FOOD_DB

router = APIRouter()

# ── Roboflow client ─────────────────────────────────

SCAN_PROVIDER = os.getenv("SCAN_PROVIDER", "local").lower()
ROBOFLOW_API_KEY = os.getenv("ROBOFLOW_API_KEY", "")
MODEL_ID = "malaysian-food-recognition-ourez/5"

def _get_client():
    if not ROBOFLOW_API_KEY:
        print("[scan] ROBOFLOW_API_KEY not set")
        raise HTTPException(status_code=503, detail="Food detection is not available.")
    from inference_sdk import InferenceHTTPClient

    return InferenceHTTPClient(
        api_url="https://serverless.roboflow.com",
        api_key=ROBOFLOW_API_KEY,
    )

# ── Upload limits ───────────────────────────────────
# main.py rejects a body over MAX_UPLOAD_BYTES before it is stored. A small file
# can still decode to a huge bitmap, so pixels are checked from the header too.
MAX_UPLOAD_BYTES = 15 * 1024 * 1024
MAX_PIXELS = 64_000_000  # fits a 50 MP phone photo (~190 MB decoded)
_decode_slots = threading.BoundedSemaphore(2)  # photos in memory at once

# ── Response models ─────────────────────────────────

class BBox(BaseModel):
    """Top-left corner + size, as fractions of the image (0–1)."""
    x: float
    y: float
    w: float
    h: float

class DetectedItem(BaseModel):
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
    bbox: BBox | None = None  # None when the provider gives no geometry

class DetectResponse(BaseModel):
    items: list[DetectedItem]
    raw_predictions: list[dict]
    provider: str = SCAN_PROVIDER
    model_version: str | None = None


# Portion estimation from bounding-box area.
# Mirrors app/(tabs)/scan.tsx so the API-fallback path and the on-device path
# produce the same numbers for the same photo. Each dish has its own usual box
# size (`ref_area` in food_db.json, made by eval/reference_area.py).
MIN_PORTION_SCALE = 0.5
MAX_PORTION_SCALE = 2.0

# ── Dish hierarchy ──────────────────────────────────
# Mirrors COMPONENT_CLASSES in lib/yolo.ts — keep the two lists in sync.
# An ingredient box inside a recognised dish box is already covered by that
# dish's nutrient row, so logging both double-counts the meal.
COMPONENT_CLASSES = {
    "rice",
    "peanuts",
    "anchovies",
    "sambal",
    "slices-cucumber",
    "boiled-egg",
    "fried-egg",
    "fried-chicken",
}
DISH_CONTAINMENT = detector.DISH_CONTAINMENT
DISH_MIN_CONFIDENCE = detector.DISH_MIN_CONFIDENCE


def _class_key(name: str) -> str:
    return name.strip().lower().replace("_", "-").replace(" ", "-")


DISH_BY_CLASS = {_class_key(f["class_label"]): f for f in FOOD_DB}


def _pred_box(pred):
    """(x1, y1, x2, y2) in normalised image coords, or None."""
    if not isinstance(pred, dict):
        return None
    try:
        cx = float(pred.get("x"))
        cy = float(pred.get("y"))
        w = float(pred.get("width") or 0)
        h = float(pred.get("height") or 0)
    except (TypeError, ValueError):
        return None
    if w <= 0 or h <= 0:
        return None
    return cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2


def _containment(inner, outer) -> float:
    """Fraction of the inner box that falls inside the outer box."""
    ix = max(0.0, min(inner[2], outer[2]) - max(inner[0], outer[0]))
    iy = max(0.0, min(inner[3], outer[3]) - max(inner[1], outer[1]))
    area = (inner[2] - inner[0]) * (inner[3] - inner[1])
    return (ix * iy) / area if area > 0 else 0.0


def drop_parts_inside_dishes(predictions):
    """Drop ingredient detections that sit inside a recognised dish."""
    dishes = []
    for pred in predictions:
        if not isinstance(pred, dict):
            continue
        box = _pred_box(pred)
        if box is None or _class_key(str(pred.get("class", ""))) in COMPONENT_CLASSES:
            continue
        if float(pred.get("confidence", 0) or 0) >= DISH_MIN_CONFIDENCE:
            dishes.append(box)
    if not dishes:
        return predictions

    kept = []
    for pred in predictions:
        if isinstance(pred, dict) and _class_key(str(pred.get("class", ""))) in COMPONENT_CLASSES:
            box = _pred_box(pred)
            if box is not None and any(
                _containment(box, dish) >= DISH_CONTAINMENT for dish in dishes
            ):
                continue
        kept.append(pred)
    return kept


def portion_scale(pred, ref_area: float) -> float:
    """Bbox area → multiplier of the food's default portion.

    Roboflow returns x/y as the box CENTER plus width/height, all normalized
    to [0,1], so w*h is already the image-area fraction. Missing or invalid
    geometry (classification-style responses, bare class-name strings) → 1.0.
    """
    if not isinstance(pred, dict):
        return 1.0
    try:
        bw = float(pred.get("width") or 0)
        bh = float(pred.get("height") or 0)
    except (TypeError, ValueError):
        return 1.0
    if bw <= 0 or bh <= 0:
        return 1.0
    scale = (bw * bh) / ref_area
    return max(MIN_PORTION_SCALE, min(MAX_PORTION_SCALE, scale))

def _local_predictions(contents: bytes) -> list[dict]:
    """Run detector.py and return Roboflow-shaped dicts (center x/y, w/h in [0,1])."""
    with _decode_slots:
        try:
            img = Image.open(io.BytesIO(contents))  # reads the header only
            if img.width * img.height > MAX_PIXELS:
                raise HTTPException(status_code=413, detail="Photo is too large. Use a smaller one.")
            img.load()
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError):
            raise HTTPException(status_code=400, detail="Could not read image")
        try:
            dets, w, h = detector.detect(img)
        except detector.ModelMissing:
            raise HTTPException(status_code=503, detail={"code": "model_missing", "message": "Detector weights not found"})
    return [{
        "class": d.class_name,
        "confidence": d.confidence,
        "x": (d.x + d.width / 2) / w,
        "y": (d.y + d.height / 2) / h,
        "width": d.width / w,
        "height": d.height / h,
    } for d in dets]


def _roboflow_predictions(contents: bytes) -> list:
    b64_image = base64.b64encode(contents).decode("utf-8")
    client = _get_client()
    try:
        result = client.infer(b64_image, model_id=MODEL_ID)
    except Exception as e:
        print(f"[scan] Roboflow failed: {type(e).__name__}")
        raise HTTPException(status_code=502, detail="Food detection failed. Try again.")

    # Parse predictions — classification or detection model
    predictions = result.get("predictions", [])
    if not predictions and "predicted_classes" in result:
        # Classification model returns top predictions
        predictions = result.get("predicted_classes", [])

    # Handle classification-style response (top, confidence)
    if isinstance(result.get("top"), str):
        predictions = [{
            "class": result["top"],
            "confidence": result.get("confidence", 0.5),
        }]
    return predictions

# ── POST /scan/detect ───────────────────────────────

@router.post("/detect", response_model=DetectResponse)
def detect_food(file: UploadFile = File(...), _user: str = Depends(get_current_user)):
    """
    Accept a meal photo, run the detector (local TFLite or Roboflow), and
    return detected food items with nutrient data from the food database.
    Sync on purpose: decoding and inference block, so this runs in the thread pool.
    """
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    contents = file.file.read()
    if SCAN_PROVIDER == "roboflow":
        predictions = _roboflow_predictions(contents)
    else:
        predictions = _local_predictions(contents)

    raw_predictions = predictions if isinstance(predictions, list) else []
    raw_predictions = drop_parts_inside_dishes(raw_predictions)

    # One item per detection — do NOT dedupe by class: two servings of rice
    # are two portions (same fix as lib/yolo.ts). Roboflow runs NMS
    # server-side, so remaining rows are distinct physical foods.
    items: list[DetectedItem] = []
    seen: dict[str, float] = {}
    for pred in raw_predictions:
        if isinstance(pred, str):
            # predicted_classes returns bare class-name strings
            class_name, conf = pred, 0.5
        elif isinstance(pred, dict):
            class_name = str(pred.get("class", "") or "")
            conf = float(pred.get("confidence", 0) or 0)
        else:
            continue
        if not class_name:
            continue
        box = _pred_box(pred)
        if box is None and class_name in seen:
            # Same class again without a box, so we can't tell instances apart:
            # skip near-identical confidence to avoid double-count. With boxes,
            # NMS has already removed duplicates (same as lib/yolo.ts).
            if abs(conf - seen[class_name]) < 0.05:
                continue
        seen[class_name] = conf

        bbox = BBox(x=box[0], y=box[1], w=box[2] - box[0], h=box[3] - box[1]) if box else None

        # Only the trained dishes: an exact class label, never a near match
        # (another Roboflow model could return "rice" or "sambal").
        food = DISH_BY_CLASS.get(_class_key(class_name))
        if food is None:
            continue
        # Same heuristic as the on-device path (see portion_scale above).
        scale = portion_scale(pred, food["ref_area"])
        items.append(DetectedItem(
            name=food["name"],
            portion_g=round(food["portion_g"] * scale, 1),
            calories=round(food["calories"] * scale, 1),
            potassium_mg=round(food["potassium_mg"] * scale, 1),
            phosphorus_mg=round(food["phosphorus_mg"] * scale, 1),
            sodium_mg=round(food["sodium_mg"] * scale, 1),
            protein_g=round(food["protein_g"] * scale, 1),
            carbs_g=round(food["carbs_g"] * scale, 1),
            fat_g=round(food["fat_g"] * scale, 1),
            confidence=round(conf, 2),
            bbox=bbox,
        ))

    return DetectResponse(
        items=items,
        raw_predictions=raw_predictions,
        model_version=detector.model_version() if SCAN_PROVIDER != "roboflow" else MODEL_ID,
    )

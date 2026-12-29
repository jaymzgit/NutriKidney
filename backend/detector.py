"""
detector.py — server-side copy of the on-device YOLO pipeline (lib/yolo.ts).

Runs the SAME file the app bundles (assets/models/food_detect.tflite) with
LiteRT, and mirrors lib/yolo.ts step for step so device and server agree:
letterbox (pad 114) → NCHW/NHWC float [0,1] → raw [1, 4+C, anchors] or NMS
[1, N, 6] decode → confidence 0.25 → min box area 0.3% → class-agnostic
NMS IoU 0.3 → drop ingredients inside dishes → top 10.

Constants marked "mirror" must stay equal to lib/yolo.ts (PLAN 1.16/1.17).
"""

from __future__ import annotations

import hashlib
import os
import threading
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

DEFAULT_MODEL_PATH = Path(__file__).resolve().parent.parent / "assets" / "models" / "food_detect.tflite"
MODEL_PATH = Path(os.getenv("MODEL_PATH", str(DEFAULT_MODEL_PATH)))

# mirror lib/yolo.ts
CONFIDENCE_THRESHOLD = 0.25
IOU_THRESHOLD = 0.3
MIN_BOX_AREA_FRACTION = 0.003
MAX_DETECTIONS = 10
MAX_RAW_CANDIDATES = 300
DISH_CONTAINMENT = 0.75
DISH_MIN_CONFIDENCE = 0.25
PAD_VALUE = 114

# mirror lib/yolo.ts CLASS_NAMES — exact model order
CLASS_NAMES = [
    "Ang Ku Kueh", "Apam Balik", "Bak Kut Teh", "Cendol", "Char Kway Teow",
    "Chee Cheong Fun", "Chicken Rice", "Chicken-Rendang", "Chili Pan Mee", "Fish-Soup",
    "Fried-Chicken", "Fried-Rice", "Hokkien-Mee", "Karipap", "Lo-Mein", "Mee Goreng",
    "Mee-Rebus", "Mee-Siam", "Murtabak", "Nasi Briyani", "Nasi Kerabu", "Nasi Lemak",
    "Pisang Goreng", "Popiah", "Porridge", "Prawn-Noodle", "Roti Canai", "Roti Jala",
    "Sarawak Laksa", "Satay", "Soto", "Sweet And Sour Pork", "Tepung Pelita", "Tom Yum",
    "Wantan Mee", "kaya toast", "ondeh-ondeh",
]
COMPONENT_CLASSES = {"Fried-Chicken"}


@dataclass
class Detection:
    x: float  # top-left, original image pixels
    y: float
    width: float
    height: float
    class_name: str
    confidence: float


class ModelMissing(RuntimeError):
    pass


_interp = None
_interp_lock = threading.Lock()  # one interpreter, not thread-safe
_version: str | None = None


def model_version() -> str | None:
    """First 12 hex chars of the model's SHA-256, or None if the file is missing."""
    global _version
    if _version is None and MODEL_PATH.is_file():
        _version = hashlib.sha256(MODEL_PATH.read_bytes()).hexdigest()[:12]
    return _version


def load():
    """Load the interpreter once. Raises ModelMissing if the weights are absent."""
    global _interp
    if _interp is None:
        if not MODEL_PATH.is_file():
            raise ModelMissing(f"model not found at {MODEL_PATH}")
        from ai_edge_litert.interpreter import Interpreter

        _interp = Interpreter(model_path=str(MODEL_PATH), num_threads=2)  # same output as 1, 85 → 49 ms
        _interp.allocate_tensors()
    return _interp


def _layout(interp):
    shape = list(interp.get_input_details()[0]["shape"])
    channel_first = shape[1] == 3
    size = int(shape[2] if channel_first else shape[1])
    return size, channel_first


def _preprocess(img: Image.Image, size: int, channel_first: bool):
    w, h = img.size
    scale = min(size / w, size / h)
    new_w, new_h = round(w * scale), round(h * scale)
    pad_x, pad_y = (size - new_w) // 2, (size - new_h) // 2
    canvas = np.full((size, size, 3), PAD_VALUE, dtype=np.uint8)
    canvas[pad_y:pad_y + new_h, pad_x:pad_x + new_w] = np.asarray(
        img.resize((new_w, new_h), Image.BILINEAR)
    )
    x = canvas.astype(np.float32) / 255.0
    if channel_first:
        x = x.transpose(2, 0, 1)
    return x[None], scale, pad_x, pad_y


def _iou(a: Detection, b: Detection) -> float:
    x1, y1 = max(a.x, b.x), max(a.y, b.y)
    x2, y2 = min(a.x + a.width, b.x + b.width), min(a.y + a.height, b.y + b.height)
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    union = a.width * a.height + b.width * b.height - inter
    return inter / union if union > 0 else 0.0


def _nms(dets: list[Detection], threshold: float) -> list[Detection]:
    dets = sorted(dets, key=lambda d: d.confidence, reverse=True)
    keep: list[Detection] = []
    for d in dets:
        if all(_iou(k, d) <= threshold for k in keep):
            keep.append(d)
    return keep


def _contained(inner: Detection, outer: Detection) -> float:
    x1, y1 = max(inner.x, outer.x), max(inner.y, outer.y)
    x2 = min(inner.x + inner.width, outer.x + outer.width)
    y2 = min(inner.y + inner.height, outer.y + outer.height)
    area = inner.width * inner.height
    return max(0.0, x2 - x1) * max(0.0, y2 - y1) / area if area > 0 else 0.0


def _drop_parts_inside_dishes(dets: list[Detection]) -> list[Detection]:
    dishes = [d for d in dets if d.class_name not in COMPONENT_CLASSES and d.confidence >= DISH_MIN_CONFIDENCE]
    if not dishes:
        return dets
    return [
        d for d in dets
        if d.class_name not in COMPONENT_CLASSES
        or not any(_contained(d, dish) >= DISH_CONTAINMENT for dish in dishes)
    ]


def _decode(out: np.ndarray, size: int, w: int, h: int, scale: float, pad_x: int, pad_y: int,
            conf: float) -> list[Detection]:
    out = out[0]
    if out.shape[-1] == 6:  # NMS export: rows [x1, y1, x2, y2, score, cls]
        rows = out[out[:, 4] >= conf]
        coord = size if rows.size and rows[:, :4].max() <= 2 else 1
        boxes, scores, classes = rows[:, :4] * coord, rows[:, 4], rows[:, 5].round().astype(int)
    else:  # raw export: [4+C, anchors] (or transposed)
        if out.shape[0] != 4 + len(CLASS_NAMES):
            out = out.T
        step = max(1, out.shape[1] // 500)
        coord = size if out[:4, ::step].max() <= 2 else 1
        cls_scores = out[4:]
        classes, scores = cls_scores.argmax(0), cls_scores.max(0)
        mask = scores >= conf
        cx, cy, bw, bh = (out[:4, mask] * coord)
        boxes = np.stack([cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2], 1)
        scores, classes = scores[mask], classes[mask]

    dets: list[Detection] = []
    for (x1, y1, x2, y2), s, c in zip(boxes, scores, classes):
        if not 0 <= c < len(CLASS_NAMES):
            continue
        # reverse the letterbox, clamp to the image
        x1, x2 = [min(w, max(0.0, (v - pad_x) / scale)) for v in (x1, x2)]
        y1, y2 = [min(h, max(0.0, (v - pad_y) / scale)) for v in (y1, y2)]
        if x2 - x1 <= 0 or y2 - y1 <= 0:
            continue
        dets.append(Detection(float(x1), float(y1), float(x2 - x1), float(y2 - y1),
                              CLASS_NAMES[c], round(float(s), 2)))
    if len(dets) > MAX_RAW_CANDIDATES:
        dets = sorted(dets, key=lambda d: d.confidence, reverse=True)[:MAX_RAW_CANDIDATES]
    return dets


def detect(img: Image.Image, conf: float = CONFIDENCE_THRESHOLD, app_filters: bool = True):
    """Run the model on a PIL image → (detections, width, height).

    app_filters=False skips the app-only steps (min area, dish filter, top-10)
    so eval scripts can score the raw detector.
    """
    with _interp_lock:
        interp = load()
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    size, channel_first = _layout(interp)
    x, scale, pad_x, pad_y = _preprocess(img, size, channel_first)
    with _interp_lock:
        interp.set_tensor(interp.get_input_details()[0]["index"], x)
        interp.invoke()
        out = interp.get_tensor(interp.get_output_details()[0]["index"])  # a copy
    dets = _decode(out, size, w, h, scale, pad_x, pad_y, conf)
    if not app_filters:
        return _nms(dets, IOU_THRESHOLD), w, h
    dets = [d for d in dets if d.width * d.height / (w * h) >= MIN_BOX_AREA_FRACTION]
    dets = _drop_parts_inside_dishes(_nms(dets, IOU_THRESHOLD))
    return dets[:MAX_DETECTIONS], w, h

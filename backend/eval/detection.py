"""
eval/detection.py — score the SHIPPED TFLite model on a YOLO-format split.

    venv/bin/python -m eval.detection ~/Downloads/Malaysian-Food-Combined-1/test

Uses detector.py (same pre/post-processing as lib/yolo.ts), so the numbers
describe what the app actually runs, not the PyTorch checkpoint.

Reports
  - mAP@0.5 and mAP@0.5:0.95 (COCO 101-point interpolation), conf 0.001,
    class-agnostic NMS IoU 0.3 as in the app. Ultralytics `val` uses
    per-class NMS IoU 0.7, so expect small differences from its numbers.
  - precision / recall / F1 at the app's operating point (conf 0.25,
    min-area + dish filters, top 10), matching at IoU 0.5.
  - per-class AP@0.5, CPU latency (mean, p50, p95).
Writes eval/results/detection-<date>.json.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import platform
import statistics
import time
from pathlib import Path

import numpy as np
from PIL import Image

import detector

IOU_THRESHOLDS = np.linspace(0.5, 0.95, 10)


def load_labels(path: Path, w: int, h: int) -> list[tuple[int, np.ndarray]]:
    """YOLO txt → [(cls, [x1,y1,x2,y2] px)].

    Rows are either boxes (cls cx cy w h) or polygons (cls x1 y1 x2 y2 …);
    polygons become their bounding box, as Ultralytics does for detect.
    """
    if not path.is_file():
        return []
    gts = []
    for line in path.read_text().split("\n"):
        parts = line.split()
        if len(parts) < 5:
            continue
        c, vals = int(parts[0]), np.array(parts[1:], float)
        if len(vals) == 4:
            cx, cy, bw, bh = vals
            box = [cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2]
        else:
            xs, ys = vals[0::2], vals[1::2]
            box = [xs.min(), ys.min(), xs.max(), ys.max()]
        gts.append((c, np.array(box) * [w, h, w, h]))
    return gts


def iou_matrix(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    if not len(a) or not len(b):
        return np.zeros((len(a), len(b)))
    x1 = np.maximum(a[:, None, 0], b[None, :, 0])
    y1 = np.maximum(a[:, None, 1], b[None, :, 1])
    x2 = np.minimum(a[:, None, 2], b[None, :, 2])
    y2 = np.minimum(a[:, None, 3], b[None, :, 3])
    inter = np.clip(x2 - x1, 0, None) * np.clip(y2 - y1, 0, None)
    area = lambda r: (r[:, 2] - r[:, 0]) * (r[:, 3] - r[:, 1])  # noqa: E731
    return inter / (area(a)[:, None] + area(b)[None, :] - inter)


def match(dets, gts, thr: float) -> list[bool]:
    """Greedy match by confidence, same class only. Returns TP flag per det."""
    used = set()
    flags = []
    gt_boxes = np.array([g[1] for g in gts]) if gts else np.zeros((0, 4))
    det_boxes = np.array([[d.x, d.y, d.x + d.width, d.y + d.height] for d in dets]) if dets else np.zeros((0, 4))
    ious = iou_matrix(det_boxes, gt_boxes)
    for i, d in enumerate(dets):
        best, best_j = thr, -1
        for j, (gc, _) in enumerate(gts):
            cls = detector.CLASS_NAMES.index(d.class_name)
            if j in used or gc != cls:
                continue
            if ious[i, j] >= best:
                best, best_j = ious[i, j], j
        if best_j >= 0:
            used.add(best_j)
        flags.append(best_j >= 0)
    return flags


def average_precision(tp: np.ndarray, conf: np.ndarray, n_gt: int) -> float:
    if n_gt == 0:
        return float("nan")
    if not len(tp):
        return 0.0
    order = np.argsort(-conf)
    tp = tp[order]
    ctp, cfp = np.cumsum(tp), np.cumsum(1 - tp)
    recall = ctp / n_gt
    precision = ctp / (ctp + cfp)
    precision = np.maximum.accumulate(precision[::-1])[::-1]  # monotone envelope
    points = np.linspace(0, 1, 101)
    idx = np.searchsorted(recall, points, side="left")
    return float(np.mean([precision[i] if i < len(precision) else 0.0 for i in idx]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("split", type=Path, help="folder with images/ and labels/")
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    images = sorted(p for p in (args.split / "images").iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"})
    if args.limit:
        images = images[: args.limit]
    detector.load()
    n_cls = len(detector.CLASS_NAMES)

    # per IoU threshold, per class: list of (tp, conf)
    records = {t: {c: [] for c in range(n_cls)} for t in IOU_THRESHOLDS}
    n_gt = np.zeros(n_cls, dtype=int)
    op_tp = op_fp = op_fn = 0
    latencies = []

    for p in images:
        img = Image.open(p)
        t0 = time.perf_counter()
        app_dets, w, h = detector.detect(img)
        latencies.append((time.perf_counter() - t0) * 1000)
        raw_dets, _, _ = detector.detect(img, conf=0.001, app_filters=False)
        gts = load_labels(args.split / "labels" / (p.stem + ".txt"), w, h)
        for c, _ in gts:
            n_gt[c] += 1

        for t in IOU_THRESHOLDS:
            for d, ok in zip(raw_dets, match(raw_dets, gts, t)):
                records[t][detector.CLASS_NAMES.index(d.class_name)].append((ok, d.confidence))

        flags = match(app_dets, gts, 0.5)
        op_tp += sum(flags)
        op_fp += len(flags) - sum(flags)
        op_fn += len(gts) - sum(flags)

    def ap_for(t, c):
        r = records[t][c]
        return average_precision(np.array([x[0] for x in r], float), np.array([x[1] for x in r]), n_gt[c])

    present = [c for c in range(n_cls) if n_gt[c] > 0]
    ap50 = {detector.CLASS_NAMES[c]: round(ap_for(0.5, c), 4) for c in present}
    map50 = float(np.mean(list(ap50.values())))
    map5095 = float(np.mean([np.mean([ap_for(t, c) for c in present]) for t in IOU_THRESHOLDS]))
    precision = op_tp / (op_tp + op_fp) if op_tp + op_fp else 0.0
    recall = op_tp / (op_tp + op_fn) if op_tp + op_fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    lat = sorted(latencies)

    result = {
        "date": dt.date.today().isoformat(),
        "model_version": detector.model_version(),
        "split": str(args.split),
        "images": len(images),
        "instances": int(n_gt.sum()),
        "classes_present": len(present),
        "map50": round(map50, 4),
        "map50_95": round(map5095, 4),
        "operating_point": {
            "conf": detector.CONFIDENCE_THRESHOLD, "iou_match": 0.5,
            "precision": round(precision, 4), "recall": round(recall, 4), "f1": round(f1, 4),
            "tp": op_tp, "fp": op_fp, "fn": op_fn,
        },
        "latency_ms": {
            "mean": round(statistics.mean(lat), 1), "p50": round(lat[len(lat) // 2], 1),
            "p95": round(lat[int(len(lat) * 0.95) - 1], 1),
            "host": f"{platform.processor() or platform.machine()} / LiteRT CPU (XNNPACK)",
        },
        "ap50_per_class": dict(sorted(ap50.items(), key=lambda kv: kv[1])),
    }
    out = Path(__file__).parent / "results" / f"detection-{result['date']}.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps({k: v for k, v in result.items() if k != "ap50_per_class"}, indent=2))
    print(f"worst 5 classes: {list(result['ap50_per_class'].items())[:5]}")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()

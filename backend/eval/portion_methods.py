"""
eval/portion_methods.py — compare portion-size methods on photos with weighed food.

    uv run --no-project --with xlrd --with opencv-python-headless --with numpy \
        python eval/portion_methods.py <ECUSTFD-resized folder>

Dataset: ECUSTFD (Liang & Li, 2017, arXiv:1705.07632): phone photos of 19 foods
with food box, coin box (One Yuan, 25.0 mm) and weight in grams. Not in the repo.
None of its foods is a Malaysian dish, so this ranks the METHODS; it does not
measure the app's error in grams on Malaysian meals.

Every constant (serving weight, reference area, grams per cm2) is fitted per food on
the other items of that food and tested on the item left out (leave-one-item-out).
Writes eval/results/portion_methods.json.
"""

from __future__ import annotations

import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

COIN_CM = 2.5
NO_COIN = {"mix002T(2)", "mix005S(4)"}  # listed in the dataset README
APP_REF, LO, HI = 0.12, 0.5, 2.0  # first version of the app; it now uses one value per dish


def weights(xls: Path) -> dict[str, float]:
    import xlrd

    out = {}
    for sh in xlrd.open_workbook(str(xls)).sheets():
        head = [str(c).lower() for c in sh.row_values(0)]
        i = next(k for k, h in enumerate(head) if h.startswith("id"))
        w = next(k for k, h in enumerate(head) if "weight" in h)
        for r in range(1, sh.nrows):
            v = sh.row_values(r)
            if str(v[i]).strip() and isinstance(v[w], float) and v[w] > 0:
                out[str(v[i]).strip().lower()] = v[w]
    return out


def mask_area(img, box) -> float:
    """Food pixels inside the box (GrabCut, box as the prompt)."""
    s = 320 / max(img.shape[:2])
    small = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    x1, y1, x2, y2 = [int(round(v * s)) for v in box]
    m = np.zeros(small.shape[:2], np.uint8)
    cv2.setRNGSeed(0)
    try:
        cv2.grabCut(small, m, (x1, y1, max(x2 - x1, 2), max(y2 - y1, 2)), np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_RECT)
    except cv2.error:
        return float((box[2] - box[0]) * (box[3] - box[1]))
    n = float(np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).sum()) / s / s
    full = (box[2] - box[0]) * (box[3] - box[1])
    return n if n > 0.05 * full else full  # empty mask: fall back to the box


def read(args):
    xml, jpg = args
    t = ET.parse(xml).getroot()
    objs = [(o.findtext("name"), [float(o.find("bndbox").findtext(k)) for k in ("xmin", "ymin", "xmax", "ymax")]) for o in t.iter("object")]
    food = [o for o in objs if o[0] != "coin"]
    coin = [o for o in objs if o[0] == "coin"]
    m = re.fullmatch(r"([a-z_]+\d+)([ST])\((\d+)\)", xml.stem)
    if len(food) != 1 or len(coin) != 1 or not m or xml.stem in NO_COIN:
        return None
    img = cv2.imread(str(jpg))
    if img is None:
        return None
    h, w = img.shape[:2]
    b, c = food[0][1], coin[0][1]
    bw, bh = b[2] - b[0], b[3] - b[1]
    # Label errors in the dataset: a 2x3 px coin, and photos with coin/food swapped.
    if min(c[2] - c[0], c[3] - c[1]) < 10 or (c[2] - c[0]) * (c[3] - c[1]) >= bw * bh:
        return "bad"
    cm = COIN_CM / max(c[2] - c[0], c[3] - c[1])  # long side: the coin looks oval from the side
    return dict(item=m[1], food=re.sub(r"\d+$", "", m[1]), view=m[2], shot=int(m[3]), frac=bw * bh / (w * h),
                mfrac=mask_area(img, b) / (w * h), box=bw * bh * cm**2, mask=None, w=bw * cm, h=bh * cm, px=w * h * cm**2)


def ratio_fit(x, y):
    """Grams per unit of x: median of y/x, robust to a bad photo."""
    return float(np.median(np.asarray(y) / np.asarray(x)))


# name -> (feature, clamp to 0.5-2 servings?)
METHODS = {
    "fixed": None,
    "app": None,
    "recal": None,
    "box": ("frac", True),
    "box15": ("frac15", True),
    "mask": ("mfrac", True),
    "coinbox": ("box", False),
    "coinbox15": ("box15", False),
    "coinmask": ("mask", False),
    "coinmask15": ("mask15", False),
}


def main() -> None:
    root = Path(sys.argv[1])
    W = weights(root / "density.xls")
    files = [(x, root / "JPEGImages" / (x.stem + ".JPG")) for x in sorted((root / "Annotations").glob("*.xml"))]
    with Pool() as p:
        rows = [r for r in p.map(read, files, chunksize=16) if r]
    n_bad = rows.count("bad")
    rows = [r for r in rows if r != "bad"]
    rows = [r for r in rows if r["item"] in W]
    for r in rows:
        r["g"] = W[r["item"]]
        r["mask"] = r["mfrac"] * r["px"]
        r["frac15"], r["box15"], r["mask15"] = r["frac"] ** 1.5, r["box"] ** 1.5, r["mask"] ** 1.5
    by_food = defaultdict(list)
    for r in rows:
        by_food[r["food"]].append(r)
    by_food = {f: v for f, v in by_food.items() if len({r["item"] for r in v}) >= 3}

    clamp = lambda s: min(HI, max(LO, s))
    pred = []
    for food, v in by_food.items():
        for item in sorted({r["item"] for r in v}):
            tr = [r for r in v if r["item"] != item]
            serving = float(np.mean([W[i] for i in {r["item"] for r in tr}]))
            other = [r["frac"] for f, u in by_food.items() for r in u if r["item"] != item]
            gref = float(np.median(other))
            k = {(f, vw): ratio_fit([r[f] for r in tr if r["view"] == vw], [r["g"] for r in tr if r["view"] == vw])
                 for f, _ in filter(None, METHODS.values()) for vw in "ST" if any(r["view"] == vw for r in tr)}
            for r in (r for r in v if r["item"] == item):
                e = {"fixed": serving, "app": serving * clamp(r["frac"] / APP_REF), "recal": serving * clamp(r["frac"] / gref)}
                for name, spec in METHODS.items():
                    if spec:
                        g = k[(spec[0], r["view"])] * r[spec[0]]
                        e[name] = serving * clamp(g / serving) if spec[1] else g
                pred.append({"item": item, "food": food, "view": r["view"], "shot": r["shot"], "g": r["g"], **e})

    # Two photos: top gives width x depth, side gives height. Pair by shot order.
    vol = defaultdict(lambda: {"S": [], "T": []})
    for v in by_food.values():
        for r in v:
            vol[r["item"]][r["view"]].append(r)
    V = {i: [t["w"] * t["h"] * s["h"] for t, s in zip(sorted(d["T"], key=lambda r: r["shot"]), sorted(d["S"], key=lambda r: r["shot"]))] for i, d in vol.items()}
    two = []
    for food, v in by_food.items():
        items = [i for i in sorted({r["item"] for r in v}) if V[i]]
        for i in items:
            oth = [(x, W[j]) for j in items if j != i for x in V[j]]
            if oth:
                kk = ratio_fit([a for a, _ in oth], [b for _, b in oth])
                two += [{"item": i, "g": W[i], "two": kk * x} for x in V[i]]

    def score(data, name):
        items = defaultdict(list)
        for p in data:
            items[p["item"]].append((p[name] - p["g"], p["g"]))
        # one vote per weighed item, so items with many photos do not dominate
        ape = np.array([np.mean([abs(e) / g for e, g in x]) for x in items.values()]) * 100
        rng = np.random.default_rng(0)
        bs = [np.mean(rng.choice(ape, len(ape))) for _ in range(2000)]
        return {"mae_g": round(float(np.mean([np.mean([abs(e) for e, _ in x]) for x in items.values()])), 1),
                "mape": round(float(ape.mean()), 1), "ci": [round(float(np.percentile(bs, q)), 1) for q in (2.5, 97.5)],
                "bias_pct": round(float(np.mean([np.mean([e / g for e, g in x]) for x in items.values()]) * 100), 1),
                "within20": round(float(np.mean([np.mean([abs(e) / g <= 0.2 for e, g in x]) for x in items.values()]) * 100), 1)}

    # Foods whose items differ most in weight: where measuring size matters most.
    cv = {f: float(np.std(w) / np.mean(w)) for f, v in by_food.items() if (w := [W[i] for i in {r["item"] for r in v}])}
    out = {"dataset": "ECUSTFD-resized", "label_errors_excluded": n_bad, "photos": len(pred), "items": len({p["item"] for p in pred}), "foods": sorted(by_food),
           "median_box_fraction": round(float(np.median([r["frac"] for r in rows])), 3),
           "all": {m: score(pred, m) for m in METHODS} | {"two": score(two, "two")},
           "top": {m: score([p for p in pred if p["view"] == "T"], m) for m in METHODS},
           "side": {m: score([p for p in pred if p["view"] == "S"], m) for m in METHODS},
           "varied": {m: score([p for p in pred if cv[p["food"]] >= 0.2], m) for m in METHODS} | {"two": score([p for p in two if cv[re.sub(r"\d+$", "", p["item"])] >= 0.2], "two")},
           "varied_items": len({p["item"] for p in pred if cv[p["food"]] >= 0.2}),
           "two_photo_pairs": len(two), "two_items": len({p["item"] for p in two}),
           "weight_cv": {f: round(c, 2) for f, c in cv.items()}}
    res = Path(__file__).resolve().parent / "results" / "portion_methods.json"
    res.write_text(json.dumps(out, indent=1))
    print(json.dumps({k: v for k, v in out.items() if k not in ("all", "top", "side", "varied")}))
    for part in ("all", "top", "side", "varied"):
        print(part)
        for m, s in out[part].items():
            print(f"  {m:11}", s)


if __name__ == "__main__":
    main()

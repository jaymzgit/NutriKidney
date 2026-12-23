"""
eval/reference_area.py — usual box size of each dish, used as `ref_area` in food_db.json.

    python -m eval.reference_area <YOLO export folder>            # print
    python -m eval.reference_area <YOLO export folder> --write    # update food_db.json

ref_area = median (box area / photo area) over the train and valid labels. The test
split is left out so it can check the result. Files named IMG_<date> are left out too:
they are three sessions that show the same plate dozens of times, often from far away.
This assumes a typical photo shows one serving. It is not based on weighed food.
"""

from __future__ import annotations

import json
import re
import statistics
import sys
from collections import defaultdict
from pathlib import Path

DB = Path(__file__).resolve().parent.parent / "data" / "food_db.json"
SESSION = re.compile(r"IMG_\d{8}")


def box_area(values: list[float]) -> float:
    """YOLO box (cx cy w h) or polygon (x1 y1 x2 y2 ...), all 0-1."""
    if len(values) == 4:
        return values[2] * values[3]
    xs, ys = values[0::2], values[1::2]
    return (max(xs) - min(xs)) * (max(ys) - min(ys))


def reference_areas(root: Path, names: list[str]) -> dict[str, tuple[float, int]]:
    areas = defaultdict(list)
    for split in ("train", "valid"):
        for f in sorted((root / split / "labels").glob("*.txt")):
            if SESSION.match(f.name):
                continue
            for line in f.read_text().splitlines():
                if line.strip():
                    cls, *vals = map(float, line.split())
                    areas[names[int(cls)]].append(box_area(vals))
    return {c: (round(statistics.median(a), 2), len(a)) for c, a in areas.items()}


def main() -> None:
    root = Path(sys.argv[1])
    listed = re.search(r"names:\s*\[(.*?)\]", (root / "data.yaml").read_text(), re.S)[1]
    refs = reference_areas(root, [n.strip().strip("'\"") for n in listed.split(",")])
    text = DB.read_text()
    for food in json.loads(text):
        label = food["class_label"]
        ref, n = refs[label]
        print(f"{label:22} {ref:.2f}  ({n} boxes)")
        # edit the text, so the rest of the file keeps its layout
        text, hits = re.subn(
            rf'("class_label": {re.escape(json.dumps(label))},.*?"portion_g": [\d.]+,)(\s*)(?:"ref_area": [\d.]+,\s*)?',
            rf'\g<1>\g<2>"ref_area": {ref},\g<2>', text, count=1, flags=re.S)
        assert hits == 1, label
    if "--write" in sys.argv:
        DB.write_text(text)


if __name__ == "__main__":
    main()

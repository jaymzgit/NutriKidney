"""
rag/ingest_foods.py — one chunk per food in data/food_db.json (PLAN.md W2.4).

    python -m rag.ingest_foods            # replace all food_db chunks
    python -m rag.ingest_foods --dry-run  # print the chunks, no DB writes

source = "food_db.json#<name>", doc_id = "food_db" (doc_id is stored once
rag/migrations/002_metadata.sql has been run).
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from rag.chunking import Chunk

FOOD_DB = Path(__file__).resolve().parent.parent / "data" / "food_db.json"
SOURCE_PREFIX = "food_db.json#"

FLAG_NOTES = {
    "high_sodium": "High in sodium — keep to a small portion and skip extra sauce.",
    "high_potassium": "High in potassium — watch the portion if your potassium is restricted.",
    "high_phosphorus": "High in phosphorus — limit if your phosphate is high.",
    "high_protein": "High in protein — count it toward your daily protein limit.",
}


def ckd_notes(food: dict) -> list[str]:
    flag = str(food.get("_ckd_flag") or "")
    level = "High" if flag.startswith("high") else "Moderately high" if flag.startswith("moderate") else None
    notes = [
        n.replace("High", level, 1) for k, n in FLAG_NOTES.items()
        if level and k.split("_", 1)[1] in flag
    ]
    if food.get("sodium_mg", 0) >= 600:
        notes.append("One serving gives a large share of a 2,000 mg daily sodium limit.")
    return notes


def food_chunk(food: dict) -> Chunk:
    aliases = ", ".join(food.get("aliases") or [])
    lines = [
        f"{food['name']} (also called: {aliases})." if aliases else f"{food['name']}.",
        f"1 serving = {food['portion_g']} g.",
        (
            f"Per {food['portion_g']} g serving: {food['calories']} kcal, potassium {food['potassium_mg']} mg, "
            f"phosphorus {food['phosphorus_mg']} mg, sodium {food['sodium_mg']} mg, protein {food['protein_g']} g, "
            f"carbohydrate {food['carbs_g']} g, fat {food['fat_g']} g."
        ),
        *ckd_notes(food),
        f"Nutrient source: {food.get('source', 'unknown')}.",
    ]
    return Chunk(
        text=" ".join(lines),
        source=f"{SOURCE_PREFIX}{food['name']}",
        heading=f"{food['name']} — nutrients per serving",
        meta={"doc_id": "food_db", "section": "nutrients",
              "verification_note": f"Values from {food.get('source', 'unknown')}; not reviewed by a dietitian yet."},
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    foods = json.loads(FOOD_DB.read_text(encoding="utf-8"))
    chunks = [food_chunk(f) for f in foods]
    if args.dry_run:
        for c in chunks[:3]:
            print(f"--- {c.source}\n{c.text}\n")
        print(f"{len(chunks)} food chunks (dry run, nothing written)")
        return

    from rag import store
    from rag.embed import embed_texts

    store.delete_source_prefix(SOURCE_PREFIX)
    n = store.upsert_chunks(chunks, embed_texts([c.text for c in chunks]))
    print(f"Inserted {n} food chunks (expected {len(foods)}).")


if __name__ == "__main__":
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parents[2] / ".env")  # same .env as main.py
    main()

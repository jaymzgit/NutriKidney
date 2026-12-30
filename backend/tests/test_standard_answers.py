"""The chatbot's standard answers: whole, sourced, and in step with the food database."""
import json
import re
import unittest
from pathlib import Path

from rag.chunking import STANDARD_ANSWERS, chunk_file

BACKEND = Path(__file__).resolve().parent.parent
CHUNKS = chunk_file(BACKEND / "knowledge" / STANDARD_ANSWERS)
FOODS = json.loads((BACKEND / "data" / "food_db.json").read_text(encoding="utf-8"))


class StandardAnswersTests(unittest.TestCase):
    def test_one_chunk_per_question_with_a_source(self):
        self.assertGreaterEqual(len(CHUNKS), 27)
        for c in CHUNKS:
            self.assertTrue(c.heading.endswith("?"), c.heading)
            self.assertEqual(c.text.count("Source: "), 1, c.heading)
            # The embedding model reads 256 tokens and ignores the rest.
            self.assertLess(len(c.text) / 4, 256, c.heading)

    def test_dish_values_match_the_food_database(self):
        for nutrient in ("potassium", "sodium"):
            text = next(c.text for c in CHUNKS if c.heading.startswith("Which Malaysian dishes") and nutrient in c.heading)
            found = 0
            for f in FOODS:
                m = re.search(rf"\b{re.escape(f['name'])}(?: \(karipap\))? ([\d,]+) mg", text, re.I)
                if m:
                    found += 1
                    self.assertEqual(int(m.group(1).replace(",", "")), f[f"{nutrient}_mg"], f["name"])
            self.assertGreaterEqual(found, 11, nutrient)


if __name__ == "__main__":
    unittest.main()

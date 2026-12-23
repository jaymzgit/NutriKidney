"""PLAN.md 8.15 — recipe import parsing and SSRF guard (no network)."""

import sys
import types
import unittest

sys.modules.setdefault("inference_sdk", types.SimpleNamespace(InferenceHTTPClient=object))

from fastapi import HTTPException  # noqa: E402

from routers.recipes import _check_public, extract_recipe, to_imported  # noqa: E402

PAGE = """<html><head><script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":["Recipe"],
 "name":"Mee <b>Goreng</b> Mamak","recipeYield":["4 servings"],
 "recipeIngredient":["200 g yellow noodles","2 tbsp kicap manis","1 potato, cubed","1 tsp salt","1 egg"],
 "recipeInstructions":[{"@type":"HowToSection","itemListElement":[{"@type":"HowToStep","text":"Boil the potato."},{"@type":"HowToStep","text":"Fry everything."}]}],
 "nutrition":{"calories":"520 kcal","sodiumContent":"1.2 g","proteinContent":"18 g"}}]}
</script></head><body></body></html>"""


class RecipeImportTests(unittest.TestCase):
    def test_extract_and_map(self):
        r = to_imported(extract_recipe(PAGE), "https://example.com/mee")
        self.assertEqual(r.title, "Mee Goreng Mamak")
        self.assertEqual(r.servings, "4 servings")
        self.assertEqual(r.steps, ["Boil the potato.", "Fry everything."])
        self.assertEqual(r.nutrition["sodium_mg"], 1200)
        self.assertEqual(r.nutrition["protein_g"], 18)
        self.assertIsNone(r.nutrition["potassium_mg"])
        got = {(f.nutrient, f.ingredient) for f in r.flags}
        self.assertIn(("sodium", "2 tbsp kicap manis"), got)
        self.assertIn(("potassium", "1 potato, cubed"), got)
        self.assertIn(("sodium", "1 tsp salt"), got)

    def test_no_recipe(self):
        self.assertIsNone(extract_recipe("<html><script type='application/ld+json'>{\"@type\":\"Article\"}</script></html>"))
        self.assertIsNone(extract_recipe("<script type='application/ld+json'>not json</script>"))

    def test_ssrf_guard(self):
        for bad in ["file:///etc/passwd", "http://127.0.0.1/", "http://localhost:8000/", "http://169.254.169.254/latest/meta-data",
                    "http://10.0.0.5/", "http://[::1]/", "ftp://example.com/x"]:
            with self.subTest(bad), self.assertRaises(HTTPException):
                _check_public(bad)


if __name__ == "__main__":
    unittest.main()

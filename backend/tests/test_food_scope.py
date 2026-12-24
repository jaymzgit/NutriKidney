"""The app covers only the dishes the detector was trained on."""

import unittest

import detector
from routers.food import FOOD_DB, _to_item, match_dish


class FoodScopeTests(unittest.TestCase):
    def test_database_is_exactly_the_model_classes(self):
        self.assertEqual(sorted(f["class_label"] for f in FOOD_DB), sorted(detector.CLASS_NAMES))

    def test_every_name_and_alias_finds_its_own_dish(self):
        for food in FOOD_DB:
            for name in [food["name"], *food["aliases"]]:
                self.assertEqual(match_dish(name)["name"], food["name"], name)

    def test_trained_dishes_in_free_text(self):
        for text, want in {"nasi lemak ayam": "Nasi Lemak", "Nasi Lemk": None, "chicken rendng": "Chicken Rendang", "Hainanese chicken rice": "Chicken Rice"}.items():
            got = match_dish(text)
            self.assertEqual(got and got["name"], want, text)

    def test_every_value_names_a_published_source(self):
        fields = ("portion_g", "calories", "protein_g", "fat_g", "carbs_g", "sodium_mg", "potassium_mg", "phosphorus_mg")
        for food in FOOD_DB:
            self.assertEqual(sorted(food["sources"]), sorted(fields), food["name"])
            self.assertNotIn("stimate", str(food["sources"]) + food["source"], food["name"])
            for key in set(food["sources"].values()):
                self.assertTrue(any(k.startswith(key) or key == "MyFCD" and "MyFCD" in k for k in food["references"]), (food["name"], key))
            self.assertLessEqual(set(food.get("similar_dish", {})), set(fields), food["name"])

    def test_energy_matches_the_macronutrients(self):
        for food in FOOD_DB:
            kcal = 4 * food["protein_g"] + 9 * food["fat_g"] + 4 * food["carbs_g"]
            self.assertLess(abs(food["calories"] - kcal) / kcal, 0.07, food["name"])

    def test_untrained_foods_are_not_matched(self):
        for text in ["rice", "fried egg", "boiled egg", "sambal", "peanuts", "anchovies", "cucumber", "chicken", "roti", "grilled chicken",
                     "sotong", "apple", "chicken soup", "white bread", ""]:
            self.assertIsNone(match_dish(text), text)
        self.assertEqual(_to_item("fried egg", 50).calories, 0)

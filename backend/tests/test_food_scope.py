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

    def test_untrained_foods_are_not_matched(self):
        for text in ["rice", "fried egg", "boiled egg", "sambal", "peanuts", "anchovies", "cucumber", "chicken", "roti", "grilled chicken",
                     "sotong", "apple", "chicken soup", "white bread", ""]:
            self.assertIsNone(match_dish(text), text)
        self.assertEqual(_to_item("fried egg", 50).calories, 0)

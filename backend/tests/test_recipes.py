"""PLAN.md 8.15 — recipe import parsing and SSRF guard (no network)."""

import asyncio
import json
import socket
import sys
import time
import types
import unittest
from unittest import mock

sys.modules.setdefault("inference_sdk", types.SimpleNamespace(InferenceHTTPClient=object))

from fastapi import HTTPException  # noqa: E402

import httpx  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import cache  # noqa: E402
import jobs  # noqa: E402
from main import app  # noqa: E402
from routers import recipes  # noqa: E402
from routers.auth import get_current_user  # noqa: E402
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

    def test_connects_to_the_address_that_was_checked(self):
        seen = []

        def handler(request):
            seen.append(request)
            if len(seen) == 1:
                return httpx.Response(302, headers={"location": "/recipe"})
            return httpx.Response(200, html=PAGE)

        real = httpx.AsyncClient
        info = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]
        with mock.patch.object(recipes.socket, "getaddrinfo", return_value=info), \
             mock.patch.object(recipes.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw)):
            self.assertEqual(asyncio.run(recipes._fetch("https://example.com/a?b=1")), PAGE)
        for r in seen:
            self.assertEqual((r.url.host, r.headers["host"], r.extensions["sni_hostname"]), ("93.184.216.34", "example.com", "example.com"))
        self.assertEqual([r.url.raw_path for r in seen], [b"/a?b=1", b"/recipe"])

    def test_hostile_pages_stay_fast(self):
        nested = "[" * 100_000
        pages = ["<script " * 250_000, '<script type="application/ld+json">' * 50_000,
                 f'<script type="application/ld+json">{nested}</script>',
                 '<script type="application/ld+json">' + json.dumps({"@type": "Recipe", "name": "<" * 1_000_000}) + "</script>"]
        t0 = time.perf_counter()
        for page in pages:
            r = extract_recipe(page)
            if r:
                to_imported(r, "https://example.com")
        self.assertLess(time.perf_counter() - t0, 3)

    def test_odd_field_types(self):
        r = to_imported({"@type": "Recipe", "recipeIngredient": "1 tsp salt", "nutrition": ["x"]}, "https://example.com")
        self.assertEqual(r.ingredients, ["1 tsp salt"])


class ImportJobTests(unittest.TestCase):
    def setUp(self):
        cache.clear_local()
        self.user = "u1"
        app.dependency_overrides[get_current_user] = lambda: self.user
        self.addCleanup(app.dependency_overrides.clear)
        self.c = TestClient(app)

    def submit(self):
        r = self.c.post("/recipes/import/jobs", json={"url": "https://example.com/mee"})
        self.assertEqual((r.status_code, r.json()["status"]), (202, "queued"))
        return f"/recipes/import/jobs/{r.json()['job_id']}"

    def wait(self, path):
        for _ in range(200):
            body = self.c.get(path).json()
            if body["status"] in ("done", "error"):
                return body
            time.sleep(0.01)
        self.fail("job never finished")

    def test_done_matches_the_sync_route(self):
        with mock.patch.object(recipes, "_fetch", mock.AsyncMock(return_value=PAGE)):
            body = self.wait(self.submit())
            sync = self.c.post("/recipes/import", json={"url": "https://example.com/mee"}).json()
        self.assertEqual((body["status"], body["error"], body["result"]), ("done", None, sync))

    def test_error_carries_the_sync_status(self):
        with mock.patch.object(recipes, "_fetch", mock.AsyncMock(return_value="<html></html>")):
            body = self.wait(self.submit())
        self.assertEqual((body["status"], body["result"], body["error"]["status"]), ("error", None, 422))

    def test_only_the_owner_can_read_a_job(self):
        with mock.patch.object(recipes, "_fetch", mock.AsyncMock(return_value=PAGE)):
            path = self.submit()
            self.wait(path)
        self.user = "u2"
        self.assertEqual(self.c.get(path).status_code, 404)
        self.assertEqual(self.c.get("/recipes/import/jobs/nope").status_code, 404)

    def test_lost_job_reports_an_error(self):
        jobs._save("lost", cache.key("owner", "u1"), time.time() - jobs.MAX_AGE_S - 1, "running")
        self.assertEqual(self.c.get("/recipes/import/jobs/lost").json()["error"]["status"], 504)

    def test_full_queue_is_503(self):
        held = 0
        while jobs._slots.acquire(blocking=False):
            held += 1
        try:
            r = self.c.post("/recipes/import/jobs", json={"url": "https://example.com/mee"})
        finally:
            for _ in range(held):
                jobs._slots.release()
        self.assertEqual((held, r.status_code), (jobs.MAX_PENDING, 503))


if __name__ == "__main__":
    unittest.main()

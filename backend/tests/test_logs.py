"""/logs/meals against a fake PostgREST (no network)."""

import json
import unittest
from unittest import mock

import httpx
from fastapi.testclient import TestClient
from supabase import ClientOptions, create_client

from main import app
from routers import logs
from routers.auth import get_current_user

MEAL = "11111111-1111-1111-1111-111111111111"
ITEM = {"id": "i1", "food_name": "Satay", "calories": 100, "sodium_mg": None}


class LogsTests(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.fail_items = False
        http = httpx.Client(transport=httpx.MockTransport(self.postgrest))
        sb = create_client("http://supabase.invalid", "service-key", ClientOptions(httpx_client=http))
        p = mock.patch.object(logs, "get_client", return_value=sb)
        p.start()
        self.addCleanup(p.stop)
        app.dependency_overrides[get_current_user] = lambda: "u1"
        self.addCleanup(app.dependency_overrides.clear)
        self.c = TestClient(app)

    def postgrest(self, request):
        table = request.url.path.rsplit("/", 1)[-1]
        q = request.url.params
        self.calls.append((request.method, table, q))
        if request.method == "GET":
            row = {"id": MEAL, "method": "scan", "logged_at": "2026-12-01T23:59:59.5Z", "meal_items": [ITEM]}
            return httpx.Response(200, json=[row])
        if request.method == "POST" and table == "meal_items" and self.fail_items:
            return httpx.Response(400, json={"message": "secret table detail", "code": "23514"})
        if request.method == "DELETE" and q.get("user_id") == "eq.other":
            return httpx.Response(200, json=[])
        body = json.loads(request.content) if request.content else {}
        return httpx.Response(200, json=[{"id": MEAL, **(body if isinstance(body, dict) else {})}])

    def test_day_filter_covers_the_whole_day_and_pages(self):
        r = self.c.get("/logs/meals?date=2026-12-31&limit=10&offset=20")
        self.assertEqual(r.status_code, 200)
        q = self.calls[0][2]
        self.assertEqual(q.get_list("logged_at"), ["gte.2026-12-31T00:00:00Z", "lt.2027-01-01T00:00:00Z"])
        self.assertEqual((q["user_id"], q["limit"], q["offset"]), ("eq.u1", "10", "20"))
        meal = r.json()[0]
        self.assertEqual((meal["total_calories"], meal["total_sodium"], meal["meal_items"][0]["sodium_mg"]), (100, 0, 0))

    def test_bad_input_is_422_without_a_query(self):
        for path in ("date=nope", "limit=0", "limit=9999", "offset=-1"):
            self.assertEqual(self.c.get(f"/logs/meals?{path}").status_code, 422, path)
        self.assertEqual(self.c.delete("/logs/meals/not-a-uuid").status_code, 422)
        self.assertEqual(self.calls, [])

    def test_create_and_undo_when_items_fail(self):
        body = {"method": "manual", "items": [{"food_name": "Satay"}]}
        self.assertEqual(self.c.post("/logs/meals", json=body).json(), {"meal_id": MEAL, "items_count": 1, "status": "success"})
        self.fail_items = True
        r = self.c.post("/logs/meals", json=body)
        self.assertEqual(r.status_code, 500)
        self.assertNotIn("secret", r.text)
        self.assertEqual((self.calls[-1][0], self.calls[-1][1], self.calls[-1][2]["id"]), ("DELETE", "meal_logs", f"eq.{MEAL}"))

    def test_delete_is_limited_to_the_owner(self):
        self.assertEqual(self.c.delete(f"/logs/meals/{MEAL}").json(), {"status": "deleted", "meal_id": MEAL})
        self.assertEqual(self.calls[-1][2]["user_id"], "eq.u1")
        app.dependency_overrides[get_current_user] = lambda: "other"
        self.assertEqual(self.c.delete(f"/logs/meals/{MEAL}").status_code, 404)


if __name__ == "__main__":
    unittest.main()

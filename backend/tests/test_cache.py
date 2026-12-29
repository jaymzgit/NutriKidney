"""cache.py: TTL, atomic rate limit, unreadable keys, and Redis failure never failing a request.

Set TEST_REDIS_URL (a throwaway Redis) to run the same checks against Redis.
"""

import os
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

import cache


class CacheTests(unittest.TestCase):
    url = ""

    def setUp(self):
        p = mock.patch.dict(os.environ, {"REDIS_URL": self.url})
        p.start()
        self.addCleanup(p.stop)
        cache.clear_local()
        self.addCleanup(cache.clear_local)
        self.k = cache.key("test", self.id(), time.time())

    def test_get_set_and_ttl(self):
        self.assertIsNone(cache.get(self.k))
        cache.set(self.k, {"a": ["é", 1]}, 1)
        self.assertEqual(cache.get(self.k), {"a": ["é", 1]})
        time.sleep(1.1)
        self.assertIsNone(cache.get(self.k))

    def test_limit_holds_under_parallel_calls(self):
        with ThreadPoolExecutor(16) as pool:
            ok = list(pool.map(lambda _: cache.allow("t", self.k, 5), range(50)))
        self.assertEqual(sum(ok), 5)
        self.assertTrue(cache.allow("t", self.k + "other", 5))

    def test_window_slides(self):
        self.assertEqual([cache.allow("w", self.k, 1, 1) for _ in range(2)], [True, False])
        time.sleep(1.1)
        self.assertTrue(cache.allow("w", self.k, 1, 1))


@unittest.skipUnless(os.getenv("TEST_REDIS_URL"), "TEST_REDIS_URL not set")
class RedisCacheTests(CacheTests):
    url = os.getenv("TEST_REDIS_URL", "")

    def test_really_uses_redis(self):
        cache.set(self.k, 1, 5)
        self.assertEqual((cache.backend(), len(cache._items)), ("redis", 0))


class RedisDownTests(CacheTests):
    url = "redis://127.0.0.1:1/0"  # nothing listens here

    def test_outage_is_not_retried_on_every_call(self):
        cache.get(self.k)
        self.assertEqual(cache.backend(), "memory")
        t0 = time.perf_counter()
        for _ in range(100):
            cache.get(self.k)
        self.assertLess(time.perf_counter() - t0, 0.2)


class KeyTests(unittest.TestCase):
    def test_key_hides_its_parts(self):
        k = cache.key("answer", "is durian ok", "4")
        self.assertRegex(k, r"^nk:answer:[0-9a-f]{64}$")
        self.assertNotEqual(k, cache.key("answer", "is durian ok", "3a"))

    def test_local_store_is_bounded(self):
        with mock.patch.object(cache, "MAX_LOCAL_ITEMS", 3), mock.patch.dict(os.environ, {"REDIS_URL": ""}):
            cache.clear_local()
            for i in range(10):
                cache.set(str(i), i, 60)
            self.assertEqual(list(cache._items), ["7", "8", "9"])
        cache.clear_local()


if __name__ == "__main__":
    unittest.main()

"""Things that only matter with more than one replica. Run by run.sh with CHAT_RATE_LIMIT=20."""

import asyncio
import subprocess
import time

import httpx

API, STUB = "http://127.0.0.1:8090", "http://127.0.0.1:9000"


async def main():
    async with httpx.AsyncClient(timeout=60) as c:
        async def auth(user):
            return {"Authorization": f"Bearer {(await c.get(f'{STUB}/token/{user}')).json()}"}

        h = await auth(f"limit{time.time()}")
        rs = await asyncio.gather(*(c.post(f"{API}/chat", headers=h, json={"message": "is durian ok"}) for _ in range(40)))
        codes = [r.status_code for r in rs]
        print("rate limit 20, 40 parallel calls:", codes.count(200), "ok,", codes.count(429), "refused, by",
              len({r.headers["x-served-by"] for r in rs}), "replicas")
        assert (codes.count(200), codes.count(429)) == (20, 20)

        h = await auth(f"job{time.time()}")
        r = await c.post(f"{API}/recipes/import/jobs", headers=h, json={"url": "http://nothing.invalid/"})
        assert r.status_code == 202, r.text
        await asyncio.sleep(1)
        polls = await asyncio.gather(*(c.get(f"{API}/recipes/import/jobs/{r.json()['job_id']}", headers=h) for _ in range(30)))
        print("job polled on", len({p.headers["x-served-by"] for p in polls}), "replicas:", {(p.status_code, p.json()["status"]) for p in polls})
        assert {(p.status_code, p.json()["status"]) for p in polls} == {(200, "error")}

        subprocess.run(["docker", "stop", "-t", "0", "nk-loadtest-redis-1"], check=True, capture_output=True)
        h = await auth(f"down{time.time()}")
        t0 = time.perf_counter()
        rs = await asyncio.gather(*(c.post(f"{API}/chat", headers=h, json={"message": "is durian ok"}) for _ in range(10)))
        print("Redis stopped:", [r.status_code for r in rs], f"slowest answer within {time.perf_counter() - t0:.1f}s")
        assert all(r.status_code == 200 for r in rs)


asyncio.run(main())

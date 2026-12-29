"""Closed-loop load: N clients each send the next request when the last one is answered.

    python load.py <label> [--seconds 15] [--clients 32]

Prints one markdown row per scenario: requests/s, p50, p95, errors, and how many
database / LLM calls the stub received.
"""

import argparse
import asyncio
import io
import itertools
import statistics
import time

import httpx
from PIL import Image

API, STUB = "http://127.0.0.1:8090", "http://127.0.0.1:9000"
buf = io.BytesIO()
Image.effect_noise((1280, 960), 60).convert("RGB").save(buf, "JPEG", quality=80)
PHOTO = buf.getvalue()
serial = itertools.count(int(time.time()))  # unique across runs, so Redis never holds the "new" questions


def chat(c, h, q):
    return c.post(f"{API}/chat", headers=h, json={"message": q, "history": [], "ckd_stage": "3a"})


SCENARIOS = {
    "meals list": lambda c, h: c.get(f"{API}/logs/meals", headers=h),
    "chat, 20 common questions": lambda c, h: chat(c, h, f"can I eat {next(serial) % 20} bananas"),
    "chat, every question new": lambda c, h: chat(c, h, f"can I eat {next(serial)} bananas"),
    "scan a photo": lambda c, h: c.post(f"{API}/scan/detect", headers=h, files={"file": ("a.jpg", PHOTO, "image/jpeg")}),
}


async def run(send, clients: int, seconds: float, headers: list[dict]):
    times, errors = [], 0
    async with httpx.AsyncClient(timeout=60, limits=httpx.Limits(max_connections=clients + 1)) as c:
        end = time.perf_counter() + seconds

        async def client(i):
            nonlocal errors
            while (t0 := time.perf_counter()) < end:
                try:
                    ok = (await send(c, headers[i % len(headers)])).status_code == 200
                except httpx.HTTPError:
                    ok = False
                times.append(time.perf_counter() - t0)
                errors += not ok

        t0 = time.perf_counter()
        await asyncio.gather(*(client(i) for i in range(clients)))
        took = time.perf_counter() - t0
    return len(times) / took, statistics.median(times) * 1000, statistics.quantiles(times, n=20)[-1] * 1000, errors, len(times)


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("label")
    ap.add_argument("--seconds", type=float, default=15)
    ap.add_argument("--clients", type=int, default=32)
    a = ap.parse_args()
    async with httpx.AsyncClient(timeout=60) as c:
        headers = [{"Authorization": f"Bearer {(await c.get(f'{STUB}/token/user{i}')).json()}"} for i in range(a.clients)]
        for h in headers[:12]:  # every replica loads its models before the clock starts
            r = await chat(c, h, "is soup salty")
            r.raise_for_status()
        for name, send in SCENARIOS.items():
            await run(send, a.clients, 2, headers)  # warm up
            await c.get(f"{STUB}/calls?reset=true")
            rps, p50, p95, errors, n = await run(send, a.clients, a.seconds, headers)
            calls = (await c.get(f"{STUB}/calls")).json()
            llm = calls.pop("llm", 0)
            print(f"| {name} | {a.label} | {rps:.1f} | {p50:.0f} | {p95:.0f} | {errors}/{n} | {sum(calls.values())} | {llm} |", flush=True)


asyncio.run(main())

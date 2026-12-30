"""
eval/run_eval.py — retrieval Recall@k / MRR / latency on the gold QA set (PLAN.md 4.3, 4.4).

    cd backend
    venv/bin/python -m eval.run_eval                        # test split, all modes, k=5
    venv/bin/python -m eval.run_eval --split train --tune   # pick the BM25 weight on train
    venv/bin/python -m eval.run_eval --mode hybrid --k 3 --qa eval/qa_pairs.jsonl

Input: eval/qa_pairs.jsonl, one object per line (see qa_pairs.example.jsonl):
  {id, question, answer, gold_chunk_ids[], source, verified_by, verified_on, split}
  gold_chunk_ids are kb_chunks.id values; split is "train" or "test".
Tune on train, report on test — never tune on test.

Needs the same env as the backend (SUPABASE_URL/KEY, ingested kb_chunks).
--tune varies retrieval.W_BM25 / W_DENSE in-process (dense = 1 - w); rag/ is not edited.
Writes eval/results/recall_at_k-<split>-<date>.md and .csv (ids and metrics only,
never question text). Prints the SHA-256 of the test-split lines so the frozen
test set can be cited.
"""

from __future__ import annotations

import argparse
import contextlib
import csv
import datetime as dt
import hashlib
import json
import math
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
RESULTS = HERE / "results"
MODES = ["bm25", "dense", "hybrid", "hybrid+rerank"]
WEIGHTS = [0.5, 0.6, 0.7, 0.8, 0.9]
FIELDS = ["id", "question", "answer", "gold_chunk_ids", "source", "verified_by", "verified_on", "split"]


class QAError(ValueError):
    pass


def load_qa(path: Path, split: str) -> tuple[list[dict], str]:
    """Validated rows of `split` and the SHA-256 of the test-split lines."""
    if not path.exists():
        raise QAError(f"{path} not found — copy eval/qa_pairs.example.jsonl and fill in real pairs")
    rows, test_lines = [], []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as e:
            raise QAError(f"{path}:{n}: bad JSON ({e.msg})") from None
        if not isinstance(obj, dict):
            raise QAError(f"{path}:{n}: expected a JSON object")
        missing = [f for f in FIELDS if f not in obj]
        if missing:
            raise QAError(f"{path}:{n}: missing fields {missing}")
        if obj["split"] not in ("train", "test"):
            raise QAError(f"{path}:{n}: split must be 'train' or 'test', got {obj['split']!r}")
        if not isinstance(obj["gold_chunk_ids"], list) or not obj["gold_chunk_ids"]:
            raise QAError(f"{path}:{n}: gold_chunk_ids must be a non-empty list")
        if obj["split"] == "test":
            test_lines.append(line.strip())
        if obj["split"] == split:
            rows.append(obj)
    if not rows:
        raise QAError(f"{path}: no questions with split={split!r}")
    sha = hashlib.sha256("\n".join(test_lines).encode("utf-8")).hexdigest()
    return rows, sha


@contextlib.contextmanager
def bm25_weight(w: float):
    """Temporarily set the hybrid fusion weights (fuse() reads them per call)."""
    from rag import retrieval

    old = retrieval.W_BM25, retrieval.W_DENSE
    retrieval.W_BM25, retrieval.W_DENSE = w, round(1 - w, 4)
    try:
        yield
    finally:
        retrieval.W_BM25, retrieval.W_DENSE = old


STANDARD_GOLD = json.loads((HERE / "standard_gold.json").read_text(encoding="utf-8"))


def relevant(hit: dict, q: dict, gold: set[str]) -> bool:
    """A marked passage, the record of the dish asked about, or a standard answer marked for the question.

    Dishes go by name because rag/ingest_foods.py gives them new ids each time.
    """
    source = str(hit.get("source") or "")
    if source.startswith("food_db.json#"):
        return source == q.get("source")
    if source == "standard-answers.md":
        want = STANDARD_GOLD.get(q["id"])
        return bool(want) and str(hit.get("heading") or "").startswith(want)
    return str(hit["id"]) in gold


def run_mode(rows: list[dict], mode: str, k: int, retrieve) -> list[dict]:
    """One row per question: {id, mode, hit, rank, latency_ms}. rank is 1-based, 0 = miss."""
    out = []
    for q in rows:
        gold = {str(g) for g in q["gold_chunk_ids"]}
        t0 = time.perf_counter()
        hits = retrieve(q["question"], top_k=k, mode=mode)
        ms = (time.perf_counter() - t0) * 1000
        rank = next((i for i, h in enumerate(hits[:k], start=1) if relevant(h, q, gold)), 0)
        out.append({"id": q["id"], "mode": mode, "hit": rank > 0, "rank": rank, "latency_ms": round(ms, 1)})
    return out


def pct(values: list[float], p: float) -> float:
    """Nearest-rank percentile."""
    s = sorted(values)
    return s[max(0, math.ceil(p / 100 * len(s)) - 1)]


def summarise(per_q: list[dict]) -> dict:
    n = len(per_q)
    lat = [r["latency_ms"] for r in per_q]
    return {
        "n": n,
        "top1": sum(r["rank"] == 1 for r in per_q) / n,
        "recall": sum(r["hit"] for r in per_q) / n,
        "mrr": sum(1 / r["rank"] for r in per_q if r["rank"]) / n,
        "p50": pct(lat, 50),
        "p95": pct(lat, 95),
    }


def tune(rows: list[dict], k: int, retrieve) -> tuple[float, dict[float, dict], list[dict]]:
    """Recall@k of hybrid per BM25 weight. Best = highest recall, then MRR, then closest to 0.7."""
    results, per_q = {}, []
    for w in WEIGHTS:
        with bm25_weight(w):
            pq = run_mode(rows, "hybrid", k, retrieve)
        for r in pq:
            r["mode"] = f"hybrid w_bm25={w}"
        per_q += pq
        results[w] = summarise(pq)
    best = max(WEIGHTS, key=lambda w: (results[w]["recall"], results[w]["mrr"], -abs(w - 0.7)))
    return best, results, per_q


def markdown(title: str, sha: str, k: int, summaries: dict[str, dict], tuned: dict[float, dict] | None, best) -> str:
    lines = [f"# {title}", "", f"Test-split SHA-256: `{sha}`", ""]
    if summaries:
        lines += [f"| Mode | n | Recall@1 | Recall@{k} | MRR | p50 ms | p95 ms |", "|---|---|---|---|---|---|---|"]
        for m, s in summaries.items():
            lines.append(f"| {m} | {s['n']} | {s['top1']:.3f} | {s['recall']:.3f} | {s['mrr']:.3f} | {s['p50']:.0f} | {s['p95']:.0f} |")
        lines.append("")
    if tuned:
        lines += ["## Hybrid weight sweep (dense = 1 − w)", "",
                  f"| w_bm25 | Recall@{k} | MRR |", "|---|---|---|"]
        for w, s in tuned.items():
            mark = " **best**" if w == best else ""
            lines.append(f"| {w}{mark} | {s['recall']:.3f} | {s['mrr']:.3f} |")
        lines += ["", f"Set `RAG_W_BM25={best}` and `RAG_W_DENSE={round(1 - best, 4)}` to adopt it.", ""]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--split", choices=["train", "test"], default="test")
    ap.add_argument("--mode", choices=MODES + ["all"], default="all")
    ap.add_argument("--k", type=int, default=5)
    ap.add_argument("--qa", type=Path, default=HERE / "qa_pairs.jsonl")
    ap.add_argument("--tune", action="store_true", help="sweep the hybrid BM25 weight over " + ",".join(map(str, WEIGHTS)))
    args = ap.parse_args(argv)

    try:
        rows, sha = load_qa(args.qa, args.split)
    except QAError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    if args.tune and args.split == "test":
        print("warning: tuning on the test split — tune on train, report on test", file=sys.stderr)
    print(f"{len(rows)} {args.split} questions · test-split SHA-256 {sha}")

    from dotenv import load_dotenv

    load_dotenv(HERE.parent.parent / ".env")  # same .env as main.py
    from rag.retrieval import retrieve

    # Warm-up: BM25 index build, embed/rerank model load must not count as latency.
    for m in ["hybrid"] if args.tune else MODES if args.mode == "all" else [args.mode]:
        retrieve(rows[0]["question"], top_k=args.k, mode=m)

    per_q: list[dict] = []
    summaries: dict[str, dict] = {}
    tuned = best = None
    if args.tune:
        best, tuned, tq = tune(rows, args.k, retrieve)
        per_q += tq
    else:
        for m in MODES if args.mode == "all" else [args.mode]:
            pq = run_mode(rows, m, args.k, retrieve)
            per_q += pq
            summaries[m] = summarise(pq)

    today = dt.date.today().isoformat()
    md = markdown(f"Retrieval Recall@{args.k} — {args.split} split, {today}", sha, args.k, summaries, tuned, best)
    print(md)
    RESULTS.mkdir(exist_ok=True)
    stem = RESULTS / f"recall_at_k-{args.split}-{today}"
    stem.with_suffix(".md").write_text(md, encoding="utf-8")
    with stem.with_suffix(".csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["id", "mode", "hit", "rank", "latency_ms"])
        w.writeheader()
        w.writerows(per_q)
    print(f"wrote {stem}.md and .csv")
    return 0


if __name__ == "__main__":
    sys.exit(main())

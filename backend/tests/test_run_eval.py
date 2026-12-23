"""Offline tests for eval/run_eval.py — metric math, tuning, JSONL validation, hash.

    cd backend && venv/bin/python -m unittest tests.test_run_eval
"""

import hashlib
import json
import sys
import tempfile
import types
import unittest
from pathlib import Path

sys.modules.setdefault("inference_sdk", types.SimpleNamespace(InferenceHTTPClient=object))

from eval import run_eval  # noqa: E402
from rag import retrieval  # noqa: E402


def qa(i, gold, split="test"):
    return {"id": i, "question": f"q {i}", "answer": "a", "gold_chunk_ids": gold, "source": "s",
            "verified_by": "x", "verified_on": "2026-12-01", "split": split}


def write(lines):
    f = tempfile.NamedTemporaryFile("w", suffix=".jsonl", delete=False, encoding="utf-8")
    f.write("\n".join(lines) + "\n")
    f.close()
    return Path(f.name)


class LoadTests(unittest.TestCase):
    def test_split_and_hash(self):
        test_line = json.dumps(qa("t1", [1]))
        p = write([json.dumps(qa("r1", [2], "train")), test_line, ""])
        rows, sha = run_eval.load_qa(p, "train")
        self.assertEqual([r["id"] for r in rows], ["r1"])
        self.assertEqual(sha, hashlib.sha256(test_line.encode()).hexdigest())
        # Train lines don't change the test hash.
        _, sha2 = run_eval.load_qa(write([test_line]), "test")
        self.assertEqual(sha, sha2)

    def test_errors(self):
        cases = {
            "not found": Path("/nonexistent/qa.jsonl"),
            "bad JSON": write(["{oops"]),
            "missing fields": write([json.dumps({"id": "x", "split": "test"})]),
            "split must be": write([json.dumps(qa("x", [1], "dev"))]),
            "non-empty list": write([json.dumps(qa("x", []))]),
            "no questions": write([json.dumps(qa("x", [1], "train"))]),
        }
        for msg, path in cases.items():
            with self.subTest(msg), self.assertRaisesRegex(run_eval.QAError, msg):
                run_eval.load_qa(path, "test")


def fake_retrieve(results):
    """results: question id -> ranked chunk ids."""
    def retrieve(question, top_k, mode):
        return [{"id": c} for c in results[question.split()[1]]][:top_k]
    return retrieve


class MetricTests(unittest.TestCase):
    def test_recall_mrr(self):
        rows = [qa("a", [1]), qa("b", ["7"]), qa("c", [9]), qa("d", [3, 4])]
        ranked = {"a": [1, 2, 3], "b": [5, 6, 7], "c": [1, 2, 3, 4, 5, 9], "d": [4, 3]}
        pq = run_eval.run_mode(rows, "hybrid", 5, fake_retrieve(ranked))
        self.assertEqual([r["rank"] for r in pq], [1, 3, 0, 1])  # c's gold is at rank 6 > k
        s = run_eval.summarise(pq)
        self.assertEqual(s["n"], 4)
        self.assertAlmostEqual(s["recall"], 0.75)
        self.assertAlmostEqual(s["top1"], 2 / 4)
        self.assertAlmostEqual(s["mrr"], (1 + 1 / 3 + 0 + 1) / 4)

    def test_percentile(self):
        vals = list(range(1, 101))
        self.assertEqual(run_eval.pct(vals, 50), 50)
        self.assertEqual(run_eval.pct(vals, 95), 95)
        self.assertEqual(run_eval.pct([7.0], 95), 7.0)

    def test_tune_picks_best_weight_and_restores(self):
        before = retrieval.W_BM25, retrieval.W_DENSE

        def retrieve(question, top_k, mode):
            # Gold chunk 1 is first only when 0.75 <= w_bm25 <= 0.85.
            first = 1 if 0.75 <= retrieval.W_BM25 <= 0.85 else 2
            self.assertAlmostEqual(retrieval.W_BM25 + retrieval.W_DENSE, 1.0)
            return [{"id": first}]

        best, results, per_q = run_eval.tune([qa("a", [1]), qa("b", [1])], 5, retrieve)
        self.assertEqual(best, 0.8)
        self.assertEqual(results[0.8]["recall"], 1.0)
        self.assertEqual(results[0.5]["recall"], 0.0)
        self.assertEqual(len(per_q), 2 * len(run_eval.WEIGHTS))
        self.assertEqual((retrieval.W_BM25, retrieval.W_DENSE), before)

    def test_tune_tie_prefers_default(self):
        best, _, _ = run_eval.tune([qa("a", [1])], 5, lambda q, top_k, mode: [{"id": 1}])
        self.assertEqual(best, 0.7)


if __name__ == "__main__":
    unittest.main()

"""Offline tests: ingest MANIFEST.md provenance (3.3) and LLM provider fallback (3.5).

    cd backend && venv/bin/python -m unittest discover tests
"""

import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import httpx

from rag import ingest, llm
from rag.chunking import chunk_paths

MANIFEST = """# Sources

| File | Title | Publisher | Year | URL | Licence | Verified_By | Verified_On | Notes |
|------|-------|-----------|------|-----|---------|-------------|-------------|-------|
| guide.md | Guide | MOH | 2018 | https://x | public | Dietitian A | 2026-12-01 | extra |
| other.md | Other | NKF | 2020 | https://y | public |  |  | |
"""


class ManifestTests(unittest.TestCase):
    def test_parse_table(self):
        m = ingest.parse_manifest(MANIFEST)
        self.assertEqual(set(m), {"guide.md", "other.md"})
        self.assertEqual(m["guide.md"]["verified_by"], "Dietitian A")
        self.assertEqual(ingest.verification_note(m["guide.md"]), "Verified by Dietitian A on 2026-12-01")
        self.assertIsNone(ingest.verification_note(m["other.md"]))
        self.assertIsNone(ingest.verification_note(None))

    def test_skip_manifest_and_set_note(self):
        with tempfile.TemporaryDirectory() as d:
            for name in ("guide.md", "other.md", "unlisted.md"):
                (Path(d) / name).write_text(f"# {name}\n\nPotassium and sodium advice for CKD.\n")
            (Path(d) / "MANIFEST.md").write_text(MANIFEST)
            files = ingest.collect([Path(d)])
            self.assertEqual([f.name for f in files], ["guide.md", "other.md", "unlisted.md"])

            captured = {}

            def spy(paths):
                captured["chunks"], errs = chunk_paths(paths)
                return captured["chunks"], errs

            with mock.patch("sys.argv", ["ingest", "--dry-run", d]), \
                 mock.patch.object(ingest, "chunk_paths", side_effect=spy), \
                 mock.patch("builtins.print") as out:
                self.assertEqual(ingest.main(), 0)
            notes = {c.source: c.meta.get("verification_note") for c in captured["chunks"]}
            self.assertEqual(notes["guide.md"], "Verified by Dietitian A on 2026-12-01")
            self.assertIsNone(notes["other.md"])
            self.assertIsNone(notes["unlisted.md"])
            printed = " ".join(str(a) for call in out.call_args_list for a in call.args)
            self.assertIn("unlisted.md is not listed", printed)
            self.assertNotIn("guide.md is not listed", printed)


def _status_error(code: int) -> httpx.HTTPStatusError:
    req = httpx.Request("POST", "https://example.test")
    return httpx.HTTPStatusError("err", request=req, response=httpx.Response(code, request=req))


def _ok_openai(text: str) -> httpx.Response:
    req = httpx.Request("POST", "https://example.test")
    return httpx.Response(200, request=req, json={"choices": [{"message": {"content": text}}]})


class FallbackTests(unittest.TestCase):
    def _env(self, **keys):
        env = {"CHAT_PROVIDER": "gemini", "GEMINI_API_KEY": "g", "GROQ_API_KEY": "", "OPENROUTER_API_KEY": ""}
        env.update(keys)
        return mock.patch.dict(os.environ, env)

    def test_503_falls_back(self):
        calls = []

        def post(url, **kw):
            calls.append(url)
            if "googleapis" in url:
                raise _status_error(503)
            return _ok_openai("from groq")

        with self._env(GROQ_API_KEY="q"), mock.patch.object(llm.httpx, "post", side_effect=post):
            self.assertEqual(llm.complete("sys", [{"role": "user", "content": "hi"}], json_mode=True), "from groq")
            self.assertEqual(llm.provider_name(), "groq")
            self.assertEqual(llm.provider_name(), "gemini")  # back to configured once read
        self.assertEqual(len(calls), 2)

    def test_timeout_falls_back(self):
        def post(url, **kw):
            if "googleapis" in url:
                raise httpx.ReadTimeout("slow")
            return _ok_openai("ok")

        with self._env(OPENROUTER_API_KEY="o"), mock.patch.object(llm.httpx, "post", side_effect=post):
            self.assertEqual(llm.complete("sys", []), "ok")
            self.assertEqual(llm.provider_name(), "openrouter")

    def test_400_raises(self):
        with self._env(GROQ_API_KEY="q"), \
             mock.patch.object(llm.httpx, "post", side_effect=_status_error(400)) as post:
            with self.assertRaises(httpx.HTTPStatusError):
                llm.complete("sys", [])
        self.assertEqual(post.call_count, 1)

    def test_without_a_backup_only_a_busy_server_is_asked_again(self):
        for status, calls in ((503, 2), (429, 1)):
            err = _status_error(status)
            with self._env(), mock.patch.object(llm.httpx, "post", side_effect=err) as post, \
                 mock.patch.object(llm.time, "sleep"):
                with self.assertRaises(httpx.HTTPStatusError) as ctx:
                    llm.complete("sys", [])
            self.assertIs(ctx.exception, err)
            self.assertEqual(post.call_count, calls, status)


if __name__ == "__main__":
    unittest.main()

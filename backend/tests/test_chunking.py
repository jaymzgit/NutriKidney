"""W2.2 — prose chunks fit the 256-token window of the embedding model."""

import tempfile
import unittest
from pathlib import Path

from rag.chunking import approx_tokens, chunk_file

PARA = (
    "People with chronic kidney disease often need to limit sodium, potassium and phosphorus. "
    "Hawker meals can be salty because of sauces such as kicap and sambal. Ask for less sauce, "
    "choose steamed or grilled dishes, and flavour food with lemon, lime, garlic and herbs. "
)


class ChunkingTests(unittest.TestCase):
    def test_token_range(self):
        doc = "# Eating out\n\n" + "\n\n".join(PARA * 2 for _ in range(30))
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "guide.md"
            p.write_text(doc)
            chunks = chunk_file(p)
        toks = [approx_tokens(c.text) for c in chunks]
        within = sum(100 <= t <= 256 for t in toks) / len(toks)
        self.assertGreaterEqual(within, 0.9, toks)
        self.assertLessEqual(max(toks), 256)


if __name__ == "__main__":
    unittest.main()

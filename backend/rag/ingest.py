"""
rag/ingest.py — one-off CLI: parse documents → chunk → embed → store.

Run from the backend/ directory (so `rag` is importable):

    python -m rag.ingest knowledge/
    python -m rag.ingest knowledge/cpg_ckd.pdf knowledge/myfcd_tables.md
    python -m rag.ingest --dry-run knowledge/          # chunk only, no DB writes
    python -m rag.ingest --replace knowledge/nkf.pdf   # drop old chunks first

Supported: .pdf, .md, .txt, .markdown
Env: the .env in the project folder (SUPABASE_URL, SUPABASE_KEY) — embeddings are local.

Provenance: put a MANIFEST.md next to the documents (it is never ingested).
One row per file; a row with verified_by + verified_on sets each chunk's
verification_note. Extra columns are ignored, header case doesn't matter.

    | file | title | publisher | year | URL | licence | verified_by | verified_on |
    |------|-------|-----------|------|-----|---------|-------------|-------------|
    | cpg_ckd.pdf | CPG CKD | MOH Malaysia | 2018 | https://... | public | Dietitian A | 2026-12-01 |
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from rag.chunking import approx_tokens, chunk_paths
from rag.config import EMBED_MODEL
from rag.embed import embed_texts


MANIFEST = "MANIFEST.md"


def parse_manifest(text: str) -> dict[str, dict[str, str]]:
    """Markdown table → {filename: {lowercased column: value}}."""
    rows = [
        [cell.strip() for cell in line.strip().strip("|").split("|")]
        for line in text.splitlines()
        if line.strip().startswith("|")
    ]
    if not rows:
        return {}
    header = [h.lower() for h in rows[0]]
    out: dict[str, dict[str, str]] = {}
    for cells in rows[1:]:
        if all(set(c) <= set("-: ") for c in cells):  # |---|:--| separator
            continue
        row = dict(zip(header, cells))
        if row.get("file"):
            out[row["file"]] = row
    return out


def load_manifests(files: list[Path]) -> dict[str, dict[str, str]]:
    manifest: dict[str, dict[str, str]] = {}
    for folder in sorted({f.parent for f in files}):
        m = folder / MANIFEST
        if m.is_file():
            manifest.update(parse_manifest(m.read_text(encoding="utf-8")))
    return manifest


def verification_note(row: dict[str, str] | None) -> str | None:
    if row and row.get("verified_by") and row.get("verified_on"):
        return f"Verified by {row['verified_by']} on {row['verified_on']}"
    return None


def collect(paths: list[Path]) -> list[Path]:
    files: list[Path] = []
    for p in paths:
        if p.is_dir():
            files.extend(
                sorted(
                    f for f in p.rglob("*")
                    if f.suffix.lower() in {".pdf", ".md", ".txt", ".markdown"}
                )
            )
        elif p.is_file():
            files.append(p)
        else:
            print(f"  ! not found: {p}", file=sys.stderr)
    return [f for f in files if f.name != MANIFEST]


def main() -> int:
    ap = argparse.ArgumentParser(description="Ingest CKD documents into kb_chunks")
    ap.add_argument("paths", nargs="+", type=Path, help="files or folders")
    ap.add_argument("--dry-run", action="store_true", help="chunk + count, no writes")
    ap.add_argument(
        "--replace", action="store_true",
        help="delete existing chunks for each ingested source first",
    )
    args = ap.parse_args()

    files = collect(args.paths)
    if not files:
        print("No supported files found (.pdf/.md/.txt).", file=sys.stderr)
        return 1
    print(f"Found {len(files)} file(s). Embedding model: {EMBED_MODEL}")

    manifest = load_manifests(files)
    for f in files:
        if f.name not in manifest:
            print(f"  ! {f.name} is not listed in {MANIFEST} — no provenance/verification note")

    chunks, errors = chunk_paths(files)
    for e in errors:
        print(f"  ! {e}", file=sys.stderr)
    for c in chunks:
        note = verification_note(manifest.get(c.source))
        if note:
            c.meta["verification_note"] = note
    if not chunks:
        print("No chunks produced — nothing to ingest.", file=sys.stderr)
        return 1

    # Sanity-check chunk sizes before spending time on embedding.
    toks = sorted(approx_tokens(c.text) for c in chunks)
    pct = lambda q: toks[min(len(toks) - 1, int(q * len(toks)))]
    in_range = sum(t <= 256 for t in toks) / len(toks)
    print(
        f"Chunked {len(chunks)} chunks — tokens p10 {pct(0.1)}, p50 {pct(0.5)}, "
        f"p90 {pct(0.9)}, max {toks[-1]}; {in_range:.0%} within the 256-token embedding window"
    )
    if errors:
        print(f"{len(errors)} file(s) failed — see the ! lines above.")

    if args.dry_run:
        for c in chunks[:5]:
            head = c.text[:100].replace("\n", " ")
            print(f"  - [{c.source} p.{c.page or '-'}] {head}…")
        print("Dry run — nothing written.")
        return 0

    from rag import store  # lazy: dry-run shouldn't require SUPABASE_* env

    if not store.kb_ready():
        print(
            "\n! kb_chunks is not reachable — run rag/schema.sql in the "
            "Supabase SQL editor first, and check SUPABASE_URL / SUPABASE_KEY.",
            file=sys.stderr,
        )
        return 1

    total = 0
    by_source = {c.source for c in chunks}
    for source in sorted(by_source):
        group = [c for c in chunks if c.source == source]
        if args.replace:
            store.delete_source(source)
        embs = embed_texts([c.text for c in group])
        total += store.upsert_chunks(group, embs)
        print(f"  ✓ {source}: {len(group)} chunks")

    print(f"Done — {total} chunks stored. {store.count_chunks()} total in kb_chunks.")
    return 0


if __name__ == "__main__":
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parents[2] / ".env")  # same .env as main.py
    raise SystemExit(main())

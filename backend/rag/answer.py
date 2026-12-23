"""
rag/answer.py — structured LLM output + citation validator (PLAN.md 2.8).

The LLM must reply with JSON:
  {"answer": str,
   "claims": [{"text": str, "citation_ids": [int, ...]}],
   "refusal": bool,
   "off_topic": bool,
   "escalate": bool}

validate() keeps only claims whose citation ids all exist in the retrieved
set ("no citation → no claim"), rebuilds the reply text with [n] markers
that match citations[], and returns a safe refusal when nothing survives.
An off_topic reply becomes the fixed off-topic message, whatever else it contains.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

from rag.guardrails import REPLIES

JSON_INSTRUCTIONS = """

Output format — reply with ONLY this JSON object, no markdown fences:
{"answer": "<one short intro sentence, no facts>",
 "claims": [{"text": "<one factual sentence>", "citation_ids": [<source numbers>]}],
 "refusal": false,
 "off_topic": false,
 "escalate": false}
Rules: every factual sentence is a separate claim with at least one citation id \
from the numbered sources above. Never cite a number that is not listed. A claim \
says only what its cited source says, with the source's own terms and numbers. \
Reminders about the app or to ask a dietitian are not claims: leave them out. If the \
sources don't answer the question, return "claims": [] and "refusal": true. If the \
message is not about food, drink, nutrition or kidney disease (for example prices, news, \
travel, cleaning), or asks about diet for another condition such as acne or hair loss, \
return "claims": [] and "off_topic": true. Any question about whether a food or drink is \
suitable is on topic, even if the sources don't mention it."""

NO_SOURCE_REPLY = (
    "I don't have a trusted source that answers that yet, so I'd rather not guess. "
    "Please ask your dietitian or kidney doctor — and feel free to ask me another diet question."
)


@dataclass
class ValidatedAnswer:
    reply: str
    used_refs: list[int] = field(default_factory=list)
    refusal: bool = False
    off_topic: bool = False
    escalate: bool = False
    dropped_claims: int = 0
    parse_ok: bool = True


def _extract_json(raw: str) -> dict | None:
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw)
    m = re.search(r"\{.*\}", raw, re.DOTALL)
    if not m:
        return None
    try:
        data = json.loads(m.group(0))
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def validate(raw: str, n_sources: int) -> ValidatedAnswer:
    data = _extract_json(raw)
    if data is None:
        return ValidatedAnswer(NO_SOURCE_REPLY, refusal=True, parse_ok=False)

    if data.get("off_topic") is True:
        return ValidatedAnswer(REPLIES["off_topic"], refusal=True, off_topic=True)

    valid_ids = set(range(1, n_sources + 1))
    kept: list[tuple[str, list[int]]] = []
    dropped = 0
    for c in data.get("claims") or []:
        if not isinstance(c, dict):
            dropped += 1
            continue
        text = str(c.get("text") or "").strip()
        ids = c.get("citation_ids") or []
        ids = [int(i) for i in ids if isinstance(i, (int, float)) or (isinstance(i, str) and i.isdigit())]
        if not text or not ids or not set(ids) <= valid_ids:
            dropped += 1
            continue
        # Strip any [n] the model wrote inline; we re-add the validated ones.
        text = re.sub(r"\s*\[\d+(?:\s*,\s*\d+)*\]", "", text).strip()
        kept.append((text, sorted(set(ids))))

    escalate = bool(data.get("escalate"))
    if not kept:
        return ValidatedAnswer(NO_SOURCE_REPLY, refusal=True, escalate=escalate, dropped_claims=dropped)

    intro = str(data.get("answer") or "").strip()
    intro = re.sub(r"\s*\[\d+(?:\s*,\s*\d+)*\]", "", intro)
    def cite(text: str, ids: list[int]) -> str:
        marks = "".join(f"[{i}]" for i in ids)
        m = re.match(r"^(.*?)([.!?]*)$", text, re.DOTALL)
        return f"{m.group(1)} {marks}{m.group(2)}"

    lines = [cite(t, ids) for t, ids in kept]
    reply = (intro + "\n\n" if intro else "") + "\n".join(f"• {l}" for l in lines)
    used = sorted({i for _, ids in kept for i in ids})
    return ValidatedAnswer(reply, used_refs=used, escalate=escalate, dropped_claims=dropped)

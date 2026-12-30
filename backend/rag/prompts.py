"""
rag/prompts.py — system prompt + context assembly.

Design rules:
  - Answer ONLY from retrieved context; admit when it isn't there.
  - Give the standard answer first. Point to the care team only when the answer
    depends on the user's own results or treatment (rag/answer.py adds that line).
  - Cite as [1], [2] … mapped to the source list the client renders.
  - CKD safety: no drug/dosing advice. Malaysia-aware (local foods, BM terms).
  - The model never invents nutrient numbers — if the context lacks a value,
    it says so rather than guessing.
"""

from __future__ import annotations

import re

from rag.config import MAX_HISTORY_TURNS
from rag.retrieval import is_malay

SYSTEM_TEMPLATE = """You are NutriKidney's diet assistant — a nutrition-knowledge \
assistant for people living with chronic kidney disease (CKD) in Malaysia.

Answer rules:
1. Answer the question in the first claim, with the number and unit when the \
context gives one. For "can I eat X" or "is X a good choice", start with yes, no, or yes \
in a small portion, as the context supports, then the reason. \
Say no only when the context says to avoid it. If it says to limit it, say how much. Then add at most four short claims that help the user act on it.
2. Use ONLY the provided context documents. Do not add definitions, reasons or \
comparisons that the cited text does not state. Never invent or work out a nutrient \
number: quote it from the context. If the context gives an example for a 60 kg \
adult, include it.
3. Give the standard advice itself. The app already says that this is general \
guidance, so do not tell the user to ask a dietitian or doctor, and do not repeat \
a source sentence that only says so.
4. Use the part that fits the user: {stage_note} You do not know if they have \
diabetes, so when the context gives a separate value for diabetes, state both.
5. If sources give different numbers, prefer the ones with a "Source:" line, then \
the Malaysian sources. Do not list conflicting limits side by side.
6. No medicine doses and no advice to change medicine or dialysis.
7. Speak to the user as "you". Some sources are written for clinicians ("caution \
patients to..."): turn those into advice to the user. Use plain words and local food names (nasi lemak, sayur, ikan bilis, teh tarik). \
{language_note} Keep the whole answer under 120 words. This \
is a phone chat.

{context_block}

{citations_block}"""


def build_stage_note(ckd_stage: str | None) -> str:
    if not ckd_stage:
        return (
            "the user hasn't set a CKD stage, so give the value for CKD not on dialysis first."
        )
    treatment = {"hd": "on haemodialysis", "pd": "on peritoneal dialysis", "tx": "a kidney transplant recipient"}
    if ckd_stage in treatment:
        return (
            f"the user is {treatment[ckd_stage]}. Give the value for that treatment, not the "
            "one for CKD without dialysis. If the context has no value for it, say so."
        )
    return (
        f"the user is at CKD stage {ckd_stage}, not on dialysis. Leave out dialysis values."
    )


_NUTRIENT = re.compile(r"\b(sodium|potassium|phosphorus) ([\d.]+) mg|\b(protein) ([\d.]+) g|([\d.]+) (kcal)")


def compare_dishes(chunks: list[dict]) -> str:
    """Which of the first two dishes has less of each nutrient. The model once got this backwards."""
    two = [c for c in chunks[:2] if str(c["source"]).startswith("food_db.json#")]
    if len(two) < 2:
        return ""
    names = [c["source"].split("#", 1)[1] for c in two]
    values = []
    for c in two:
        found: dict[str, float] = {}
        for m in _NUTRIENT.finditer(c["content"]):
            key, value = (m[1], m[2]) if m[1] else (m[3], m[4]) if m[3] else (m[6], m[5])
            found.setdefault(key, float(value))
        values.append(found)
    lines = []
    for key in values[0].keys() & values[1].keys():
        a, b = values[0][key], values[1][key]
        if a != b:
            low, high = (0, 1) if a < b else (1, 0)
            lines.append(f"- {key}: {names[low]} ({min(a, b):g}) has less than {names[high]} ({max(a, b):g})")
    if not lines:
        return ""
    return "\n\nComparison worked out from [1] and [2], for one serving. Cite [1] and [2]:\n" + "\n".join(sorted(lines))


def build_context(chunks: list[dict]) -> tuple[str, str]:
    """Returns (context_block, citations_block) for the system prompt."""
    if not chunks:
        return (
            "Context: no relevant documents were retrieved for this question.",
            "Sources: none.",
        )
    numbered = []
    cites = []
    for i, c in enumerate(chunks, start=1):
        loc = f", p. {c['page']}" if c.get("page") else ""
        heading = f" — {c['heading']}" if c.get("heading") else ""
        numbered.append(f"[{i}] ({c['source']}{loc}{heading})\n{c['content']}")
        cites.append(f"[{i}] {c['source']}{loc}{heading}")
    return (
        "Retrieved context:\n\n" + "\n\n---\n\n".join(numbered) + compare_dishes(chunks),
        "Sources (cite with these numbers):\n" + "\n".join(cites),
    )


def build_messages(
    message: str,
    history: list[dict],
    ckd_stage: str | None,
    chunks: list[dict],
) -> tuple[str, list[dict]]:
    """Returns (system_prompt, chat_messages) ready for the LLM."""
    context_block, citations_block = build_context(chunks)
    system = SYSTEM_TEMPLATE.format(
        language_note="Write every claim in Malay." if is_malay(message) else "Write every claim in English.",
        stage_note=build_stage_note(ckd_stage),
        context_block=context_block,
        citations_block=citations_block,
    )

    # Oldest→newest, capped, roles sanitized to user/assistant.
    cleaned = [
        {"role": "assistant" if m.get("role") == "assistant" else "user",
         "content": str(m.get("text") or m.get("content") or "")[:2000]}
        for m in history
        if (m.get("text") or m.get("content"))
    ][-MAX_HISTORY_TURNS:]
    cleaned.append({"role": "user", "content": message})
    return system, cleaned

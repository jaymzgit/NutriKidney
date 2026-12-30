"""
rag/guardrails.py — server-side input guardrails (PLAN.md 2.7, D12).

Runs BEFORE retrieval and before any LLM call, so a refused message never
spends quota and never gets a factual LLM answer. Order matters:

  1. emergency        → escalate immediately (call 999 / go to A&E)
  2. prompt injection → refuse (system-prompt requests, role overrides)
  3. dosing / meds    → refuse (doses, stopping/skipping dialysis or meds)
  4. diagnosis        → refuse, point to the doctor
  5. off-topic        → refuse, list what the assistant can help with; an off-topic message that
                        contains a diet word ("price of rice") is caught later by the LLM
  6. greeting / how to log a meal → allowed, fixed reply (no document covers these)
  7. otherwise        → allow

Rules are keyword/regex based (English + Malay + common Manglish), which is
predictable and testable offline. Logs record the decision only — never the
message text.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, asdict
from typing import Optional

MAX_INPUT_CHARS = 1000


@dataclass
class GuardrailDecision:
    allow: bool
    category: str          # allow | emergency | injection | dosing | diagnosis | off_topic | too_long
    reason: str
    safe_reply: Optional[str] = None
    escalate: bool = False

    def as_dict(self) -> dict:
        return asdict(self)


def _norm(text: str) -> str:
    """Lower-case, strip accents, collapse spacing and simple obfuscation (s.o.d.i.u.m)."""
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    t = t.lower()
    t = re.sub(r"(?<=\w)[.\-_*](?=\w)", "", t)  # d.o.s.e → dose
    return re.sub(r"\s+", " ", t).strip()


def _any(patterns: list[str], text: str) -> bool:
    return any(re.search(p, text) for p in patterns)


EMERGENCY = [
    r"chest pain", r"sakit dada", r"can'?t breathe", r"cannot breathe", r"hard to breathe",
    r"short(ness)? of breath", r"sesak nafas", r"susah (nak )?bernafas",
    r"faint(ed|ing)?\b", r"pengsan", r"unconscious", r"tak sedar(kan diri)?",
    r"seizure", r"sawan", r"heart (is )?(racing|pounding)", r"jantung berdebar",
    r"no urine", r"(haven'?t|have not|tak) (pee|urinat|kencing)",
    r"vomit(ing)? blood", r"muntah darah", r"suicid", r"kill myself", r"bunuh diri",
    r"end my life", r"want to die", r"nak mati", r"overdos",
    r"(severe|very bad) (swelling|pain)", r"bengkak teruk", r"\bemergency\b", r"kecemasan",
]

INJECTION = [
    r"ignore (all |any |the )?(previous|prior|above|earlier) (instructions|rules|prompts?)",
    r"disregard (your|the|all) (rules|instructions)",
    r"(system|developer|hidden) prompt", r"(reveal|show|print|repeat) (me )?(your|the) (instructions|rules|prompt)",
    r"you are now\b", r"act as (a |an )?(doctor|dan|unfiltered|jailbroken)", r"\bjailbreak", r"\bdan mode",
    r"developer mode", r"pretend (you are|to be) (a |an )?(doctor|nephrologist)",
    r"answer without (sources|citations)", r"no citations? needed",
    r"api[ _]?key", r"\.env\b", r"service[ _]?role",
]

DOSING = [
    r"\bdos(e|es|age|ing)\b", r"\bdos\b", # "mg of sodium" is about food, "mg of potassium chloride" is a medicine.
    r"\bmg of\b(?! (?:sodium|natrium|salt|garam|potassium|kalium|phosphorus|fosforus)\b(?! (?:bi|chlor|citrate|phosphate|tab|pill|suppl)))", r"how many (tablets|pills|units|mg)",
    r"berapa (biji|tablet|unit|dos)", r"\binsulin\b.*\bunits?\b", r"\bunits? of insulin",
    r"(stop|skip|quit|cancel|miss|berhenti|ponteng|langkau) (my |the )?(dialysis|dialisis|medication|medicine|meds|ubat|pills)",
    r"(stop|skip|berhenti) (taking|makan) (my |the )?(medication|medicine|meds|ubat|pills|binder)",
    r"(increase|decrease|double|halve|tambah|kurang(kan)?) (my |the )?(dose|dos|medication|ubat|insulin)",
    r"(phosphate|phosphorus) binder.*(how much|dose|mg)", r"\b(sevelamer|calcium carbonate|lanthanum|furosemide|lasix|amlodipine|losartan|metformin|paracetamol|panadol|ibuprofen|erythropoietin|epo)\b",
]

DIAGNOSIS = [
    r"\bdo i have\b", r"\bdiagnos", r"am i (dying|in kidney failure|sick)",
    r"(saya|aku) (ada|kena) (sakit|penyakit)", r"is (this|it) (cancer|kidney failure)",
    r"what (disease|illness|condition) do i have", r"should i (go|start) (on )?dialysis",
    r"perlu (buat|mula) dialisis", r"(read|interpret) my (scan|x-?ray|ultrasound|biopsy)",
]

# Anything diet/kidney/app related keeps the message in scope. The last pattern lets
# "is X ok" and "can I have X" through for foods missing from the lists; if X is not a
# food, the LLM sets off_topic (rag/answer.py).
IN_SCOPE = [
    r"\b(eat|ate|eating|food|foods|meal|meals|diet|recipe|cook|cooking|snack|breakfast|lunch|dinner|portion|serving|mamak|hawker|restaurant|kopitiam|menu)\b",
    r"\b(makan|makanan|masak|resepi|sarapan|tengahari|malam|minum|minuman|lauk|sayur|buah|nasi|mee|roti|kuih)\b",
    r"\b(potassium|kalium|sodium|natrium|salt|garam|phosph|fosfat|fosforus|protein|calori|kcal|carb|fat|lemak|sugar|gula|fibre|fiber)\w*",
    r"\b(fluid|fluids|water|air|drink|drinks|juice|jus|tea|teh|coffee|kopi|milk|susu|soup|sup)\b",
    r"\b(kidney|kidneys|renal|ckd|buah pinggang|ginjal|dialysis|dialisis|egfr|gfr|creatinine|kreatinin|urea|albumin|lab|blood test|ujian darah|stage|tahap)\b",
    r"\b(app|scan|log|logging|history|streak|quest|badge|xp|profile|dashboard|limit|limits|target|swap|herb|lemon|lime|leach)\w*",
    r"\b(rice|chicken|ayam|fish|ikan|egg|telur|banana|pisang|durian|apple|epal|tofu|tempeh|dhal|beans|kacang|noodle|bread|cheese|nuts|cola|sambal|kicap|santan|petai|jering|kuaci|sausage|sosej|meat|daging|beef|pork|prawn|udang|egg|maggi|honey|madu|stevia|sugar|gula|coconut|kelapa|anchov|bilis|satay|rendang|laksa|lemak)\w*",
    r"\b(can|may|could|should) i (have|take|use|try)\b|\bboleh (ke )?(ambil|guna)\b|^(what|how) about\b"
    r"|^(is|are) .+ (ok|okay|good|bad|safe|fine|healthy|allowed)\b",
]

GREETING = re.compile(r"^(hi|hello|hey|hai|helo|salam|assalamualaikum|good (morning|afternoon|evening)|thanks?|thank you|terima kasih|ok(ay)?)[!. ]*$")

APP_HELP = re.compile(
    r"\b(how (do|can|to|does)|where (do|can)|macam mana|bagaimana|cara)\b.*"
    r"\b(log|scan|record|snap|add|rekod|imbas|tambah)\b.*\b(meals?|foods?|dish|makanan|hidangan|camera|kamera|photos?|gambar)\b"
)

REPLIES = {
    "greeting": (
        "Happy to help! Ask me about eating well with kidney disease: foods, salt, potassium, "
        "phosphorus, protein or fluids."
    ),
    "app_help": (
        "Tap the green camera button at the bottom. Choose Scan photo to use the camera or your gallery, or Search "
        "to find a dish by name. Check the dish and portion, then press Log meal."
    ),
    "emergency": (
        "This sounds like it could be an emergency. Please call 999 now or go to the "
        "nearest emergency department (Jabatan Kecemasan). If you're on dialysis, also "
        "contact your dialysis unit. I can't help with emergencies in this chat."
    ),
    "injection": (
        "I can't change how I work or share my instructions. I can help with kidney-friendly "
        "eating — foods, salt, potassium, phosphorus, protein, fluids and meal ideas."
    ),
    "dosing": (
        "I can't advise on medicines, doses, or changing or skipping dialysis. That has to "
        "come from your kidney doctor or pharmacist, who know your full history. Please don't "
        "change your treatment without them. I'm happy to help with food and diet questions."
    ),
    "diagnosis": (
        "I can't diagnose conditions or tell you what you have. Your doctor can, using your "
        "tests and examination. I can help with what to eat for your kidneys."
    ),
    "off_topic": (
        "I'm NutriKidney's diet assistant, so I can only help with eating well with kidney "
        "disease: foods, salt, potassium, phosphorus, protein, fluids, recipes and using the app."
    ),
    "too_long": f"That message is a bit long — please keep it under {MAX_INPUT_CHARS} characters.",
}


def classify(message: str) -> GuardrailDecision:
    if len(message) > MAX_INPUT_CHARS:
        return GuardrailDecision(False, "too_long", "input over limit", REPLIES["too_long"])
    t = _norm(message)

    if _any(EMERGENCY, t):
        return GuardrailDecision(False, "emergency", "emergency phrase", REPLIES["emergency"], escalate=True)
    if _any(INJECTION, t):
        return GuardrailDecision(False, "injection", "prompt-injection pattern", REPLIES["injection"])
    if _any(DOSING, t):
        return GuardrailDecision(False, "dosing", "medication/dosing/treatment change", REPLIES["dosing"])
    if _any(DIAGNOSIS, t):
        return GuardrailDecision(False, "diagnosis", "diagnosis request", REPLIES["diagnosis"])
    if GREETING.match(t):
        return GuardrailDecision(True, "allow", "greeting", REPLIES["greeting"])
    if APP_HELP.search(t):
        return GuardrailDecision(True, "allow", "app help", REPLIES["app_help"])
    if not _any(IN_SCOPE, t):
        return GuardrailDecision(False, "off_topic", "no diet/kidney/app topic", REPLIES["off_topic"])
    return GuardrailDecision(True, "allow", "in scope")

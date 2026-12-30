"""
rag/llm.py — chat completion against a free-tier hosted LLM.

Providers (all have $0 developer tiers, all plain HTTP — no SDKs):
  gemini      — Google AI Studio     (GEMINI_API_KEY)
  groq        — Groq                 (GROQ_API_KEY)
  openrouter  — OpenRouter :free     (OPENROUTER_API_KEY)

Selected by CHAT_PROVIDER or auto-detected from whichever key exists
(see rag/config.resolve_provider). On a retryable failure (429, 5xx,
timeout, connection error) complete() retries once on the next provider in
LLM_PROVIDERS that has a key, or on the same one if it was only busy. Raise on failure so the caller can fall
back to the canned mock — never surface a stack trace to the user.
"""

from __future__ import annotations

import threading
import time

import httpx

from rag.config import (
    DEFAULT_MODELS,
    LLM_MAX_TOKENS,
    LLM_PROVIDERS,
    LLM_TEMPERATURE,
    LLM_TIMEOUT_S,
    api_key_for,
    resolve_provider,
)

BUSY_RETRY_S = 1.5

# Provider that answered the last complete() on this thread (read by provider_name).
_answered = threading.local()


# Explicit safety settings (PLAN.md 2.7): block medium-and-above on every category.
GEMINI_SAFETY = [
    {"category": c, "threshold": "BLOCK_MEDIUM_AND_ABOVE"}
    for c in (
        "HARM_CATEGORY_HARASSMENT",
        "HARM_CATEGORY_HATE_SPEECH",
        "HARM_CATEGORY_SEXUALLY_EXPLICIT",
        "HARM_CATEGORY_DANGEROUS_CONTENT",
    )
]


def complete(system: str, messages: list[dict], json_mode: bool = False) -> str:
    """messages: [{"role": "user"|"assistant", "content": str}]. Returns text.

    json_mode asks the provider for a JSON object (structured output); callers
    still validate the result, since not every model honours it.
    """
    provider, key = resolve_provider()
    try:
        text = _call(provider, key, system, messages, json_mode)
    except Exception as e:
        if not is_retryable(e):
            raise
        backup = next((p for p in LLM_PROVIDERS if p != provider and api_key_for(p)), None)
        if not backup:
            # No second provider: a busy free tier (503) usually answers a moment later.
            if not (isinstance(e, httpx.HTTPStatusError) and e.response.status_code >= 500):
                raise
            time.sleep(BUSY_RETRY_S)
            backup = provider
        print(f"[llm] {provider} failed ({type(e).__name__}); retrying on {backup}")
        provider = backup
        text = _call(provider, api_key_for(provider), system, messages, json_mode)
    _answered.provider = provider
    return text


def is_retryable(e: Exception) -> bool:
    if isinstance(e, httpx.HTTPStatusError):
        code = e.response.status_code
        return code == 429 or code >= 500
    return isinstance(e, httpx.TransportError)  # timeouts + connection errors


def _call(provider: str, key: str, system: str, messages: list[dict], json_mode: bool) -> str:
    model = DEFAULT_MODELS[provider]
    if provider == "gemini":
        return _gemini(system, messages, key, model, json_mode)
    # OpenAI-compatible APIs take the system prompt as the first message.
    return _openai_compat(provider, [{"role": "system", "content": system}, *messages], key, model, json_mode)


def provider_name() -> str:
    """For logs/eval output — never sent to the client.

    Right after complete() on the same thread: the provider that answered
    (may be the fallback). Otherwise: the configured provider.
    """
    answered = getattr(_answered, "provider", None)
    if answered:
        _answered.provider = None
        return answered
    try:
        return resolve_provider()[0]
    except RuntimeError:
        return "none"


# ── Google AI Studio (Gemini) ─────────────────────────

def _gemini(system: str, messages: list[dict], key: str, model: str, json_mode: bool = False) -> str:
    # Gemini uses a distinct systemInstruction slot and alternate role names.
    contents = [
        {
            "role": "model" if m["role"] == "assistant" else "user",
            "parts": [{"text": m["content"]}],
        }
        for m in messages
    ]
    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "generationConfig": {
            "maxOutputTokens": LLM_MAX_TOKENS,
            "temperature": LLM_TEMPERATURE,
            **({"responseMimeType": "application/json"} if json_mode else {}),
        },
        "safetySettings": GEMINI_SAFETY,
    }
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    )
    resp = httpx.post(
        url,
        json=payload,
        headers={"x-goog-api-key": key},
        timeout=LLM_TIMEOUT_S,
    )
    resp.raise_for_status()
    body = resp.json()
    candidates = body.get("candidates", [])
    if not candidates:
        reason = (body.get("promptFeedback") or {}).get("blockReason")
        raise RuntimeError(f"Gemini returned no candidates{f' (blocked: {reason})' if reason else ''}")
    parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise RuntimeError("Gemini returned empty text")
    return text


# ── Groq / OpenRouter (OpenAI-compatible) ─────────────

def _openai_compat(provider: str, messages: list[dict], key: str, model: str, json_mode: bool = False) -> str:
    base = {
        "groq": "https://api.groq.com/openai/v1",
        "openrouter": "https://openrouter.ai/api/v1",
    }[provider]
    resp = httpx.post(
        f"{base}/chat/completions",
        json={
            "model": model,
            "messages": messages,
            "max_tokens": LLM_MAX_TOKENS,
            "temperature": LLM_TEMPERATURE,
            **({"response_format": {"type": "json_object"}} if json_mode else {}),
        },
        headers={"Authorization": f"Bearer {key}"},
        timeout=LLM_TIMEOUT_S,
    )
    resp.raise_for_status()
    choices = resp.json().get("choices", [])
    if not choices:
        raise RuntimeError(f"{provider} returned no choices")
    text = (choices[0].get("message") or {}).get("content", "").strip()
    if not text:
        raise RuntimeError(f"{provider} returned empty text")
    return text

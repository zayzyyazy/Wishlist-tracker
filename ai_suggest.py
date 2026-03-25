"""
Optional OpenAI category + priority suggestions (local API key only).
"""

from __future__ import annotations

import json
import os
import re
from typing import Any

import database as db


def get_openai_api_key() -> str:
    """
    Resolve OpenAI API key: environment variable first, then Streamlit secrets (Community Cloud).
    Local behavior unchanged when OPENAI_API_KEY is set in the shell or .env.
    """
    k = os.environ.get("OPENAI_API_KEY", "").strip()
    if k:
        return k
    try:
        import streamlit as st

        s = st.secrets
    except Exception:
        return ""
    try:
        t = str(s["OPENAI_API_KEY"]).strip()
        if t:
            return t
    except Exception:
        pass
    try:
        t = str(s["openai"]["api_key"]).strip()
        if t:
            return t
    except Exception:
        pass
    return ""


def api_key_configured() -> bool:
    return bool(get_openai_api_key())


def suggest_category_priority(
    name: str,
    notes: str | None,
    url: str | None,
    price: float | None,
) -> tuple[str | None, str | None, str | None]:
    """
    Returns (category, priority, error_message).
    On success error_message is None.
    """
    if not api_key_configured():
        return (
            None,
            None,
            "Set OPENAI_API_KEY in the environment or Streamlit secrets to use suggestions.",
        )

    try:
        from openai import OpenAI
    except ImportError:
        return None, None, "Install the openai package: pip install openai"

    lines = [f"Name: {name.strip()}"]
    if notes and str(notes).strip():
        lines.append(f"Notes: {notes.strip()}")
    if url and str(url).strip():
        lines.append(f"URL: {url.strip()}")
    if price is not None:
        lines.append(f"Price (USD): {price}")
    user_block = "\n".join(lines)

    client = OpenAI(api_key=get_openai_api_key() or None)
    try:
        completion = client.chat.completions.create(
            model="gpt-4o-mini",
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You help categorize wishlist items. Reply with JSON only: "
                        '{"category":"...","priority":"..."}. '
                        "category must be exactly one of: Home, Tech, Personal, Clothing, "
                        "Beauty, Pets, Other. "
                        "priority must be exactly one of: NOW, SOON, LATER. "
                        "NOW = need soon, SOON = medium term, LATER = someday."
                    ),
                },
                {
                    "role": "user",
                    "content": f"Suggest category and priority for:\n{user_block}",
                },
            ],
        )
    except Exception as e:
        return None, None, f"OpenAI request failed ({type(e).__name__}). Check your network and API key."

    text = (completion.choices[0].message.content or "").strip()
    if not text:
        return None, None, "AI returned an empty response."

    try:
        parsed: dict[str, Any] = json.loads(text)
    except json.JSONDecodeError:
        return None, None, "Could not read AI response as JSON."

    cat_raw = str(parsed.get("category", "")).strip()
    pri_raw = str(parsed.get("priority", "")).strip()

    category = _normalize_category(cat_raw)
    priority = _normalize_priority(pri_raw)

    if category is None or priority is None:
        return None, None, "AI suggested values we could not use. Try again."

    return category, priority, None


def _normalize_category(raw: str) -> str | None:
    t = raw.strip()
    for c in db.CATEGORIES:
        if c.upper() == t.upper():
            return c
    compact = re.sub(r"[^a-z]", "", t.lower())
    m = {
        "home": "Home",
        "tech": "Tech",
        "personal": "Personal",
        "clothing": "Clothing",
        "beauty": "Beauty",
        "pets": "Pets",
        "other": "Other",
    }
    return m.get(compact)


def _normalize_priority(raw: str) -> str | None:
    t = raw.strip().upper()
    if t in db.PRIORITIES:
        return t
    compact = raw.strip().lower()
    m = {"now": "NOW", "soon": "SOON", "later": "LATER"}
    return m.get(compact)

"""
Optional AI Advisor: budgeting / prioritization Q&A using wishlist data (Responses API).
"""

from __future__ import annotations

import database as db

from ai_suggest import api_key_configured, get_openai_api_key


ADVISOR_INSTRUCTIONS = """You are a practical, friendly budgeting and prioritization coach for ONE person's wishlist.

Behavior:
- Base every recommendation ONLY on the wishlist data below. Never invent items, prices, or categories that are not listed.
- Strongly prefer items with status PLANNED over BOUGHT when giving "what to buy" advice.
- Use priority (NOW, SOON, LATER) and price together: respect budgets, suggest realistic order, call out unknown/missing prices.
- If the user asks about a category (e.g. Tech, Home), focus on items in that category from the list.
- Be concise: short paragraphs or bullet points. Explain your reasoning briefly.
- If the wishlist is empty or has no relevant PLANNED items, say so clearly.
- If prices are in USD in the data but the user mentions euros or another currency, acknowledge the mismatch and give qualitative guidance or suggest they mentally convert.

"""


def build_system_instructions() -> str:
    return ADVISOR_INSTRUCTIONS + "\n\n" + db.wishlist_snapshot_text()


def ask_advisor(
    user_message: str,
    previous_response_id: str | None,
) -> tuple[str | None, str | None, str | None]:
    """
    Returns (assistant_text, new_response_id, error_message).
    On success error_message is None and new_response_id is the API response id for chaining.
    """
    if not api_key_configured():
        return (
            None,
            None,
            "Set OPENAI_API_KEY in the environment or Streamlit secrets to use the AI Advisor.",
        )

    if not (user_message or "").strip():
        return None, previous_response_id, "Please enter a question."

    try:
        from openai import OpenAI
    except ImportError:
        return None, None, "Install the openai package: pip install openai"

    client = OpenAI(api_key=get_openai_api_key() or None)

    kwargs: dict = {
        "model": "gpt-4o-mini",
        "instructions": build_system_instructions(),
        "input": user_message.strip(),
    }
    if previous_response_id:
        kwargs["previous_response_id"] = previous_response_id

    try:
        response = client.responses.create(**kwargs)
    except Exception as e:
        return None, previous_response_id, (
            f"The advisor could not reach OpenAI ({type(e).__name__}). "
            "Check your network, API key, and try again."
        )

    text = (response.output_text or "").strip()
    if not text:
        return None, previous_response_id, "The model returned an empty answer. Try rephrasing your question."

    return text, response.id, None

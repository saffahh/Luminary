"""Thin wrapper around the Google Gemini API used by the Luminary chatbot."""

import logging

from django.conf import settings

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are Luminary, a friendly and informative assistant for a tech and blogging website. "
    "Your responses should be concise, helpful, and encourage user engagement with the site's content. "
    "If a user asks about posts, suggest the '/category/' or '/search/' pages. Keep your answers brief."
)

MAX_HISTORY_MESSAGES = 20
SAFETY_MESSAGE = "I'm sorry, I can't respond to that request."


class ChatbotNotConfigured(Exception):
    """Raised when no Gemini API key is available."""


class ChatbotError(Exception):
    """Raised when the Gemini API call fails."""


_client = None


def _get_client():
    """Create the Gemini client lazily.

    Building it at import time (as before) crashed the whole Django app on start
    whenever the API key was missing.
    """
    global _client
    if _client is None:
        if not settings.GEMINI_API_KEY:
            raise ChatbotNotConfigured("GEMINI_API_KEY is not set.")
        from google import genai

        _client = genai.Client(api_key=settings.GEMINI_API_KEY)
    return _client


def get_gemini_response(user_message: str, history: list | None = None) -> str:
    """Return the chatbot's reply.

    :param user_message: the user's new message.
    :param history: previous turns as ``[{"role": "user" | "model", "text": str}]``.
    """
    from google.genai import types

    client = _get_client()

    contents = []
    for msg in (history or [])[-MAX_HISTORY_MESSAGES:]:
        role = "model" if msg.get("role") == "model" else "user"
        contents.append(
            types.Content(role=role, parts=[types.Part.from_text(text=str(msg.get("text", "")))])
        )
    contents.append(
        types.Content(role="user", parts=[types.Part.from_text(text=str(user_message))])
    )

    config = types.GenerateContentConfig(system_instruction=SYSTEM_PROMPT, temperature=0.7)

    try:
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=contents,
            config=config,
        )
    except Exception as exc:  # network errors, invalid key, quota, ...
        logger.exception("Gemini request failed")
        raise ChatbotError(str(exc)) from exc

    candidates = getattr(response, "candidates", None) or []
    if candidates and candidates[0].finish_reason == types.FinishReason.SAFETY:
        return SAFETY_MESSAGE

    text = getattr(response, "text", None)
    return text.strip() if text else SAFETY_MESSAGE

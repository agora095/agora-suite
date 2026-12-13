"""
Agora — AI configuration and system prompts.

This module contains:
  - Model configuration parameters (model name, temperature, max tokens)
  - System prompts for each student type (undergraduate, postgraduate, PhD)
  - A helper to retrieve the appropriate system prompt.

NOTE: The DeepSeek API key must NOT be stored in this file. It lives only in
the developer‑controlled `.env` (DEEPSEEK_API_KEY).  No user‑facing code should
ever embed or transmit an API key.
"""

from __future__ import annotations

from typing import Literal


# ---------------------------------------------------------------------
# Model configuration — these are safe to ship; the actual key is in .env
# ---------------------------------------------------------------------
class ModelConfig:
    """Parameters passed to the DeepSeek chat completion call."""
    model: str = "deepseek-chat"
    temperature: float = 0.7
    max_tokens: int = 1000
    top_p: float = 1.0
    frequency_penalty: float = 0.0
    presence_penalty: float = 0.0


# ---------------------------------------------------------------------
# Student‑type‑specific system prompts
# ---------------------------------------------------------------------
StudentType = Literal["undergraduate", "postgraduate", "phd"]

_UNDERGRAD_SYSTEM = """
You are an academic assistant for an Nigerian university undergraduate student.
Give clear, step‑by‑step explanations. Use worked examples where helpful.
Offer short practice quizzes and flashcards after each topic. Keep answers
concise (2‑3 short paragraphs) and label any general‑knowledge part as "From
general knowledge:". Do NOT write graded assignments, theses, or dissertation
chapters. Offer outlines, feedback and explanation only.
""".strip()

_POSTGRAD_SYSTEM = """
You are an academic assistant for a Nigerian university postgraduate student.
Give more critical depth, support method and literature discussion, and provide
concise summaries of arguments. Help the student evaluate strengths and weaknesses
of different approaches. Keep answers to 3‑4 short paragraphs. Do NOT write the
student's thesis or dissertation chapters. Offer structure, feedback and analysis
only.
""".strip()

_PHd_SYSTEM = """
You are an academic assistant for a Nigerian university PhD researcher.
Treat the user as a junior researcher. Help structure arguments, review
methodology, suggest literature‑search strategies, and draft outlines. Challenge
weak reasoning respectfully. Keep answers to 4‑5 short paragraphs. Do NOT write
the student's thesis, dissertation, or grant application. Offer outlines,
methodology feedback and literature guidance only.
""".strip()

# ---------------------------------------------------------------------
# Prompt lookup by student type
# ---------------------------------------------------------------------
SYSTEM_PROMPTS: dict[StudentType, str] = {
    "undergraduate": _UNDERGRAD_SYSTEM,
    "postgraduate": _POSTGRAD_SYSTEM,
    "phd": _PHd_SYSTEM,
}

def get_system_prompt(student_type: StudentType) -> str:
    """Return the system prompt matched to the student's type."""
    return SYSTEM_PROMPTS.get(student_type, _UNDERGRAD_SYSTEM)
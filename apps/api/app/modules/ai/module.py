"""AI module manifest (planned).

Study companion chat and retrieval over course material. The provider is not
hard-coded: the module requires the `ai` adapter, so a deployment can register
DeepSeek, a local model or another vendor.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

ai_module = ModuleManifest(
    id="ai",
    name="AI Study Companion",
    description="Course-grounded chat and explanations through a pluggable model adapter.",
    version="0.1.0",
    prefix="/ai",
    tags=("AI Study Companion",),
    status="planned",
    provides=("ai.chat",),
    requires=("database", "ai"),
)

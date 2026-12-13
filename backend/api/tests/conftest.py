"""Test defaults.

The app reads `backend/.env` when present; these defaults let the suite run on
a clean machine where only the repository is checked out.
"""
import os

os.environ.setdefault(
    "DATABASE_URL", "postgresql+asyncpg://agora:agora@localhost:5432/agora"
)
os.environ.setdefault("JWT_SECRET", "test-secret-not-for-production-32bytes")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:5173")

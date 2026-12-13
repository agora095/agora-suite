"""Application settings.

Settings are loaded from `backend/api/.env` first, then from the process
environment. The root `.env` remains the source for local Docker Compose.
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/api/.env regardless of the process working directory.
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        # The suite `.env` also carries keys for the Office engine and other
        # services; the API only validates the keys it declares.
        extra="ignore",
    )

    # ------------------------------------------------------------------
    # Application
    # ------------------------------------------------------------------
    app_env: Literal["dev", "test", "prod"] = "dev"
    app_name: str = "Agora API"
    app_version: str = "0.1.0"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"
    api_base_url: str = "http://localhost:8000"

    # ------------------------------------------------------------------
    # Database
    # ------------------------------------------------------------------
    database_url: PostgresDsn  # postgresql+asyncpg://user:pw@host/db

    # ------------------------------------------------------------------
    # Cache and background work
    # ------------------------------------------------------------------
    redis_url: str = "redis://localhost:6379/0"

    # ------------------------------------------------------------------
    # Authentication
    # ------------------------------------------------------------------
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    refresh_cookie_name: str = "agora_refresh"
    refresh_cookie_secure: bool = True
    refresh_cookie_samesite: Literal["lax", "strict", "none"] = "lax"

    # Login throttling
    login_rate_limit: int = 10
    login_rate_window_seconds: int = 900

    # ------------------------------------------------------------------
    # CORS
    # ------------------------------------------------------------------
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # ------------------------------------------------------------------
    # File storage (object storage in production)
    # ------------------------------------------------------------------
    storage_backend: Literal["local", "s3"] = "local"
    storage_local_dir: str = "./uploads"
    s3_endpoint: str | None = None
    s3_bucket: str | None = None
    s3_access_key_id: str | None = None
    s3_secret_access_key: str | None = None
    s3_region: str = "auto"
    cdn_base_url: str | None = None

    # ------------------------------------------------------------------
    # AI
    # ------------------------------------------------------------------
    deepseek_api_key: str | None = None
    deepseek_base_url: str = "https://api.deepseek.com/v1"
    deepseek_model: str = "deepseek-chat"
    ai_daily_token_limit: int = 40000
    ai_provider: str = "deepseek"

    # ------------------------------------------------------------------
    # Notifications
    # ------------------------------------------------------------------
    fcm_project_id: str | None = None
    default_timezone: str = "Africa/Lagos"
    digest_default_time: str = "06:30"

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

__all__ = ["ENV_FILE", "Settings", "get_settings", "settings"]

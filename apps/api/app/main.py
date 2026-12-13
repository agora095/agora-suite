"""Agora API application assembly.

Only the shell lives here: settings, middleware, lifespan and the gateway
wiring. Feature endpoints and their prefixes are owned by
``app/modules/<id>/module.py``.
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Register every model with Base.metadata for Alembic and ORM lookups.
from app import models as _models  # noqa: F401
from app.api.v1 import api_v1_router
from app.core.config import settings
from app.core.database import dispose_engine
from app.core.exceptions import install_exception_handlers
from app.core.gateway import adapter_gateway, module_gateway
from app.core.logging import RequestContextMiddleware, configure_logging


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await dispose_engine()


def create_app() -> FastAPI:
    configure_logging()
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Agora — institutional academic platform API",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID", "ETag"],
    )
    application.add_middleware(RequestContextMiddleware)

    @application.middleware("http")
    async def security_headers(request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    install_exception_handlers(application)
    application.include_router(api_v1_router, prefix="/api")

    @application.get("/", include_in_schema=False)
    async def root() -> dict:
        return {
            "message": "Agora API is running",
            "docs": "/docs",
            "version": settings.app_version,
            "env": settings.app_env,
        }

    @application.get(f"{settings.api_v1_prefix}/health", include_in_schema=False)
    async def health() -> dict:
        return {
            "status": "ok",
            "env": settings.app_env,
            "version": settings.app_version,
            "modules": [module.id for module in module_gateway.active()],
            "adapters": [adapter.id for adapter in adapter_gateway.list()],
        }

    @application.get("/healthz", include_in_schema=False)
    async def healthz() -> JSONResponse:
        return JSONResponse({"status": "ok"})

    return application


app = create_app()

"""Application-level exceptions and consistent API error responses."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Base class for errors that are safe to expose to API clients."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        code: str = "bad_request",
        details: Any | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details


class UnauthorizedError(AppError):
    def __init__(self, message: str = "Authentication required", **kwargs: Any) -> None:
        super().__init__(
            message, status_code=status.HTTP_401_UNAUTHORIZED, code="unauthorized", **kwargs
        )


class ForbiddenError(AppError):
    def __init__(self, message: str = "Not permitted", **kwargs: Any) -> None:
        super().__init__(
            message, status_code=status.HTTP_403_FORBIDDEN, code="forbidden", **kwargs
        )


class NotFoundError(AppError):
    def __init__(self, message: str = "Not found", **kwargs: Any) -> None:
        super().__init__(
            message, status_code=status.HTTP_404_NOT_FOUND, code="not_found", **kwargs
        )


class ConflictError(AppError):
    def __init__(self, message: str, **kwargs: Any) -> None:
        super().__init__(
            message, status_code=status.HTTP_409_CONFLICT, code="conflict", **kwargs
        )


class RateLimitError(AppError):
    def __init__(self, message: str = "Too many attempts", **kwargs: Any) -> None:
        super().__init__(
            message,
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            code="rate_limited",
            **kwargs,
        )


def _payload(request: Request, code: str, message: str, details: Any | None = None) -> dict:
    body: dict[str, Any] = {
        "error": {"code": code, "message": message},
        "request_id": getattr(request.state, "request_id", None),
    }
    if details is not None:
        body["error"]["details"] = details
    return body


def install_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_payload(request, exc.code, exc.message, exc.details),
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content=_payload(
                request,
                "validation_error",
                "The request body or parameters are invalid.",
                exc.errors(),
            ),
        )

    @app.exception_handler(HTTPException)
    async def http_error_handler(request: Request, exc: HTTPException) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        details = None if isinstance(exc.detail, str) else exc.detail
        return JSONResponse(
            status_code=exc.status_code,
            content=_payload(request, "http_error", message, details),
            headers=exc.headers,
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_payload(
                request,
                "internal_error",
                "An unexpected error occurred.",
            ),
        )


__all__ = [
    "AppError",
    "ConflictError",
    "ForbiddenError",
    "NotFoundError",
    "RateLimitError",
    "UnauthorizedError",
    "install_exception_handlers",
]

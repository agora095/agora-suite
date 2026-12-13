"""Authentication routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_session
from app.core.dependencies import UserContext, get_current_user
from app.modules.auth.schemas import (
    LoginRequest,
    LogoutRequest,
    Portal,
    RefreshRequest,
    TokenResponse,
    UserSummary,
)
from app.modules.auth.service import AuthService

router = APIRouter(tags=["Authentication"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def _user_agent(request: Request) -> str | None:
    return request.headers.get("user-agent")


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=token,
        max_age=settings.refresh_token_days * 24 * 60 * 60,
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
        path="/api/v1/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        path="/api/v1/auth",
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
    )


async def _login(
    payload: LoginRequest,
    portal: Portal | None,
    request: Request,
    response: Response,
    db: AsyncSession,
) -> TokenResponse:
    tokens = await AuthService(db).login(
        payload,
        portal=portal,
        ip=_client_ip(request),
        user_agent=_user_agent(request),
    )
    _set_refresh_cookie(response, tokens.refresh_token)
    return tokens


@router.post("/login", response_model=TokenResponse, summary="Sign in")
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_session),
) -> TokenResponse:
    return await _login(payload, None, request, response, db)


@router.post("/lecturer/login", response_model=TokenResponse, summary="Lecturer sign in")
async def lecturer_login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_session),
) -> TokenResponse:
    return await _login(payload, "lecturer", request, response, db)


@router.post("/student/login", response_model=TokenResponse, summary="Student sign in")
async def student_login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_session),
) -> TokenResponse:
    return await _login(payload, "student", request, response, db)


@router.post("/admin/login", response_model=TokenResponse, summary="Administrator sign in")
async def admin_login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_session),
) -> TokenResponse:
    return await _login(payload, "admin", request, response, db)


@router.post("/refresh", response_model=TokenResponse, summary="Rotate a refresh token")
async def refresh(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    db: AsyncSession = Depends(get_session),
) -> TokenResponse:
    raw_token = payload.refresh_token if payload else None
    raw_token = raw_token or request.cookies.get(settings.refresh_cookie_name)
    tokens = await AuthService(db).refresh(
        raw_token or "",
        ip=_client_ip(request),
        user_agent=_user_agent(request),
    )
    _set_refresh_cookie(response, tokens.refresh_token)
    return tokens


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Sign out")
async def logout(
    request: Request,
    response: Response,
    payload: LogoutRequest | None = None,
    db: AsyncSession = Depends(get_session),
) -> Response:
    raw_token = payload.refresh_token if payload else None
    raw_token = raw_token or request.cookies.get(settings.refresh_cookie_name)
    await AuthService(db).logout(raw_token, ip=_client_ip(request))
    _clear_refresh_cookie(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=UserSummary, summary="Current signed-in identity")
async def me(current: UserContext = Depends(get_current_user)) -> UserSummary:
    return UserSummary(
        id=current.id,
        login_id=current.login_id,
        full_name=current.full_name,
        portal=current.portal,
        account_type=current.account_type,
        email=current.email,
    )


__all__ = ["router"]

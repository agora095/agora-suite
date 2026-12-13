"""Authentication business rules."""
from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import ForbiddenError, RateLimitError, UnauthorizedError
from app.core.security import (
    hash_refresh_token,
    login_rate_limiter,
    make_access_token,
    new_refresh_token,
    new_token_family,
    refresh_token_expiry,
    verify_password,
)
from app.models.identity import Users, get_portal_from_role
from app.modules.auth.repository import (
    AuditRepository,
    RefreshTokenRepository,
    UserRepository,
)
from app.modules.auth.schemas import (
    LoginRequest,
    Portal,
    TokenResponse,
    UserSummary,
)


class AuthService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.refresh_tokens = RefreshTokenRepository(db)
        self.audit = AuditRepository(db)

    # ------------------------------------------------------------------
    # Login
    # ------------------------------------------------------------------
    async def login(
        self,
        payload: LoginRequest,
        *,
        portal: Portal | None = None,
        ip: str | None = None,
        user_agent: str | None = None,
    ) -> TokenResponse:
        if not login_rate_limiter.hit(f"{ip or 'unknown'}:{payload.login_id}"):
            raise RateLimitError("Too many login attempts. Try again later.")

        user = await self.users.by_login_id(payload.login_id)
        if user is None or not user.is_active or user.deleted_at is not None:
            raise UnauthorizedError("Invalid credentials")

        actual_portal = get_portal_from_role(user.role_id)
        if actual_portal not in ("lecturer", "student", "admin"):
            actual_portal = "student"
        if portal is not None and actual_portal != portal:
            raise ForbiddenError(f"This account is not registered for the {portal} portal.")

        if portal == "lecturer" and user.account_type != "lecturer":
            raise ForbiddenError("This login ID is not a lecturer account.")
        if portal == "student" and user.account_type not in (
            "undergraduate",
            "postgraduate",
            "phd",
        ):
            raise ForbiddenError("This login ID is not a student account.")

        if not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Invalid credentials")

        user.last_login_at = datetime.now(UTC)
        login_rate_limiter.reset(f"{ip or 'unknown'}:{payload.login_id}")

        tokens = await self._issue_tokens(
            user,
            portal=actual_portal,
            ip=ip,
            user_agent=user_agent,
        )
        self.audit.add(
            actor_user_id=user.id,
            action=f"{actual_portal}_login",
            entity="user",
            entity_id=user.id,
            ip=ip,
            user_agent=user_agent,
        )
        await self.db.commit()
        return tokens

    # ------------------------------------------------------------------
    # Refresh rotation
    # ------------------------------------------------------------------
    async def refresh(
        self,
        raw_token: str,
        *,
        ip: str | None = None,
        user_agent: str | None = None,
    ) -> TokenResponse:
        row = await self.refresh_tokens.by_hash(hash_refresh_token(raw_token))
        if row is None:
            raise UnauthorizedError("Invalid refresh token")

        if row.revoked_at is not None:
            # A rotated token was replayed. Revoke the whole family.
            await self.refresh_tokens.revoke_family(row.family_id)
            await self.db.commit()
            raise UnauthorizedError("Refresh token has been revoked")

        if self._expired(row.expires_at):
            await self.refresh_tokens.revoke(row)
            await self.db.commit()
            raise UnauthorizedError("Refresh token has expired")

        user = await self.users.by_id(row.user_id)
        if user is None or not user.is_active or user.deleted_at is not None:
            await self.refresh_tokens.revoke_family(row.family_id)
            await self.db.commit()
            raise UnauthorizedError("User is no longer active")

        raw_refresh = new_refresh_token()
        replacement = self.refresh_tokens.add(
            user_id=user.id,
            token_hash=hash_refresh_token(raw_refresh),
            family_id=row.family_id,
            expires_at=refresh_token_expiry(),
            user_agent=user_agent,
            ip=ip,
        )
        await self.db.flush()
        await self.refresh_tokens.revoke(row, replaced_by=replacement.id)

        access_token = make_access_token(user.id, token_version=user.token_version)
        portal = get_portal_from_role(user.role_id)
        await self.db.commit()

        return TokenResponse(
            access_token=access_token,
            refresh_token=raw_refresh,
            expires_in=settings.access_token_minutes * 60,
            portal=portal,
            user=self._summary(user, portal),
        )

    # ------------------------------------------------------------------
    # Logout
    # ------------------------------------------------------------------
    async def logout(self, raw_token: str | None, *, ip: str | None = None) -> None:
        if not raw_token:
            return
        row = await self.refresh_tokens.by_hash(hash_refresh_token(raw_token))
        if row is None:
            return

        await self.refresh_tokens.revoke_family(row.family_id)
        self.audit.add(
            actor_user_id=row.user_id,
            action="logout",
            entity="refresh_token_family",
            entity_id=row.family_id,
            ip=ip,
        )
        await self.db.commit()

    # ------------------------------------------------------------------
    # Internals
    # ------------------------------------------------------------------
    async def _issue_tokens(
        self,
        user: Users,
        *,
        portal: Portal,
        ip: str | None,
        user_agent: str | None,
    ) -> TokenResponse:
        raw_refresh = new_refresh_token()
        self.refresh_tokens.add(
            user_id=user.id,
            token_hash=hash_refresh_token(raw_refresh),
            family_id=new_token_family(),
            expires_at=refresh_token_expiry(),
            user_agent=user_agent,
            ip=ip,
        )
        return TokenResponse(
            access_token=make_access_token(user.id, token_version=user.token_version),
            refresh_token=raw_refresh,
            expires_in=settings.access_token_minutes * 60,
            portal=portal,
            user=self._summary(user, portal),
        )

    @staticmethod
    def _summary(user: Users, portal: Portal) -> UserSummary:
        return UserSummary(
            id=str(user.id),
            login_id=user.login_id,
            full_name=user.full_name,
            portal=portal,
            account_type=user.account_type,
            email=user.email,
        )

    @staticmethod
    def _expired(value: datetime) -> bool:
        if value.tzinfo is None:
            value = value.replace(tzinfo=UTC)
        return value <= datetime.now(UTC)


__all__ = ["AuthService"]

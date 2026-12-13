"""Database access for the auth module."""
from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditLogs
from app.models.identity import RefreshTokens, Roles, Users


class UserRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def by_login_id(self, login_id: str) -> Users | None:
        result = await self.db.execute(select(Users).where(Users.login_id == login_id))
        return result.scalar_one_or_none()

    async def by_id(self, user_id: str) -> Users | None:
        return await self.db.get(Users, user_id)

    async def role_name(self, role_id: int) -> str | None:
        role = await self.db.get(Roles, role_id)
        return role.name if role else None


class RefreshTokenRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def by_hash(self, token_hash: str) -> RefreshTokens | None:
        result = await self.db.execute(
            select(RefreshTokens).where(RefreshTokens.token_hash == token_hash)
        )
        return result.scalar_one_or_none()

    def add(
        self,
        *,
        user_id: str,
        token_hash: str,
        family_id: str,
        expires_at: datetime,
        user_agent: str | None = None,
        ip: str | None = None,
    ) -> RefreshTokens:
        row = RefreshTokens(
            user_id=user_id,
            token_hash=token_hash,
            family_id=family_id,
            expires_at=expires_at,
            user_agent=user_agent,
            ip=ip,
        )
        self.db.add(row)
        return row

    async def revoke(self, row: RefreshTokens, *, replaced_by: str | None = None) -> None:
        await self.db.execute(
            update(RefreshTokens)
            .where(RefreshTokens.id == row.id, RefreshTokens.revoked_at.is_(None))
            .values(revoked_at=datetime.now(UTC), replaced_by=replaced_by)
        )

    async def revoke_family(self, family_id: str) -> int:
        result = await self.db.execute(
            update(RefreshTokens)
            .where(
                RefreshTokens.family_id == family_id,
                RefreshTokens.revoked_at.is_(None),
            )
            .values(revoked_at=datetime.now(UTC))
        )
        return result.rowcount or 0


class AuditRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    def add(
        self,
        *,
        actor_user_id: str | None,
        action: str,
        entity: str | None = None,
        entity_id: str | None = None,
        ip: str | None = None,
        user_agent: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        self.db.add(
            AuditLogs(
                actor_user_id=actor_user_id,
                action=action,
                entity=entity,
                entity_id=entity_id,
                ip=ip,
                user_agent=(user_agent or "")[:200] or None,
                metadata_=metadata,
            )
        )


__all__ = ["AuditRepository", "RefreshTokenRepository", "UserRepository"]

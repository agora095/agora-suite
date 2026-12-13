"""Office file and conversion-engine routes."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.dependencies import UserContext, get_current_lecturer
from app.modules.office.schemas import DeleteResult, OfficeFile, OfficeWorkspace
from app.modules.office.service import OfficeService, engine_health

router = APIRouter(tags=["Office"])


@router.get("/files", response_model=OfficeWorkspace, summary="List Office files")
async def list_files(
    current: UserContext = Depends(get_current_lecturer),
    db: AsyncSession = Depends(get_session),
) -> OfficeWorkspace:
    return await OfficeService(db).list_workspace(current)


@router.put("/files", response_model=OfficeWorkspace, summary="Save the Office workspace")
async def save_workspace(
    payload: OfficeWorkspace,
    current: UserContext = Depends(get_current_lecturer),
    db: AsyncSession = Depends(get_session),
) -> OfficeWorkspace:
    return await OfficeService(db).save_workspace(current, payload)


@router.get("/files/{file_id}", response_model=OfficeFile, summary="Read one Office file")
async def get_file(
    file_id: str,
    current: UserContext = Depends(get_current_lecturer),
    db: AsyncSession = Depends(get_session),
) -> OfficeFile:
    return await OfficeService(db).get_file(current, file_id)


@router.put("/files/{file_id}", response_model=OfficeFile, summary="Save one Office file")
async def save_file(
    file_id: str,
    payload: OfficeFile,
    current: UserContext = Depends(get_current_lecturer),
    db: AsyncSession = Depends(get_session),
) -> OfficeFile:
    return await OfficeService(db).save_file(
        current, payload.model_copy(update={"id": file_id})
    )


@router.delete(
    "/files/{file_id}",
    status_code=status.HTTP_200_OK,
    response_model=DeleteResult,
    summary="Delete one Office file",
)
async def delete_file(
    file_id: str,
    current: UserContext = Depends(get_current_lecturer),
    db: AsyncSession = Depends(get_session),
) -> DeleteResult:
    await OfficeService(db).delete_file(current, file_id)
    return DeleteResult(file_id=file_id)


@router.get("/engine", summary="Report the Office conversion engine")
async def engine() -> dict[str, Any]:
    """Return the engine health payload, or 503 when it is unavailable."""
    try:
        payload = await engine_health()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": str(exc),
                "hint": "Start the Office engine (services/office-engine/start-engine.bat) "
                "or register a different office-engine adapter.",
            },
        ) from exc
    return payload


__all__ = ["router"]

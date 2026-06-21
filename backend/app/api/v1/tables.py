"""
Table API Router
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.tables.models import TableStatus
from app.core.tables.schemas import (
    TableCreate, TableUpdate, TableStatusUpdate, TableResponse,
)
from app.core.tables.service import TableService

router = APIRouter(prefix="/tables", tags=["Tables"])


@router.get("", response_model=list[TableResponse])
async def list_tables(
    branch_id: Optional[int] = Query(None),
    status: Optional[TableStatus] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = TableService(db)
    return await service.list_tables(
        current_user.restaurant_id, branch_id=branch_id, status=status
    )


@router.post("", response_model=TableResponse, status_code=201)
async def create_table(
    data: TableCreate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = TableService(db)
    return await service.create_table(current_user.restaurant_id, data)


@router.put("/{table_id}", response_model=TableResponse)
async def update_table(
    table_id: int,
    data: TableUpdate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = TableService(db)
    return await service.update_table(current_user.restaurant_id, table_id, data)


@router.put("/{table_id}/status", response_model=TableResponse)
async def update_table_status(
    table_id: int,
    data: TableStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = TableService(db)
    return await service.update_status(current_user.restaurant_id, table_id, data)


@router.delete("/{table_id}")
async def delete_table(
    table_id: int,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = TableService(db)
    return await service.delete_table(current_user.restaurant_id, table_id)


@router.post("/bulk-create", response_model=list[TableResponse], status_code=201)
async def bulk_create_tables(
    branch_id: int = Query(...),
    count: int = Query(..., ge=1, le=100),
    capacity: int = Query(default=4, ge=1),
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple tables at once (e.g., 10 tables for quick setup)."""
    service = TableService(db)
    return await service.bulk_create_tables(
        current_user.restaurant_id, branch_id, count, capacity
    )

"""
Branch API Router
"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.branches.schemas import BranchCreate, BranchUpdate, BranchResponse
from app.core.branches.service import BranchService

router = APIRouter(prefix="/branches", tags=["Branches"])


@router.get("", response_model=list[BranchResponse])
async def list_branches(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = BranchService(db)
    return await service.list_branches(current_user.restaurant_id)


@router.post("", response_model=BranchResponse, status_code=201)
async def create_branch(
    data: BranchCreate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER)),
    db: AsyncSession = Depends(get_db),
):
    service = BranchService(db)
    return await service.create_branch(current_user.restaurant_id, data)


@router.put("/{branch_id}", response_model=BranchResponse)
async def update_branch(
    branch_id: int,
    data: BranchUpdate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = BranchService(db)
    return await service.update_branch(current_user.restaurant_id, branch_id, data)


@router.delete("/{branch_id}")
async def delete_branch(
    branch_id: int,
    current_user: User = Depends(require_roles(RoleEnum.OWNER)),
    db: AsyncSession = Depends(get_db),
):
    service = BranchService(db)
    return await service.delete_branch(current_user.restaurant_id, branch_id)

"""
Branch Service
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.branches.models import Branch
from app.core.branches.schemas import BranchCreate, BranchUpdate, BranchResponse
from app.utils.exceptions import NotFoundError


class BranchService:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_branches(self, restaurant_id: int) -> list[BranchResponse]:
        result = await self.db.execute(
            select(Branch)
            .where(Branch.restaurant_id == restaurant_id)
            .order_by(Branch.created_at)
        )
        branches = result.scalars().all()
        return [BranchResponse.model_validate(b) for b in branches]

    async def create_branch(
        self, restaurant_id: int, data: BranchCreate
    ) -> BranchResponse:
        branch = Branch(
            restaurant_id=restaurant_id,
            name=data.name,
            address=data.address,
            city=data.city,
            phone=data.phone,
        )
        self.db.add(branch)
        await self.db.commit()
        await self.db.refresh(branch)
        return BranchResponse.model_validate(branch)

    async def update_branch(
        self, restaurant_id: int, branch_id: int, data: BranchUpdate
    ) -> BranchResponse:
        result = await self.db.execute(
            select(Branch).where(
                Branch.id == branch_id, Branch.restaurant_id == restaurant_id
            )
        )
        branch = result.scalar_one_or_none()
        if not branch:
            raise NotFoundError("Branch", branch_id)

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(branch, field, value)

        await self.db.commit()
        await self.db.refresh(branch)
        return BranchResponse.model_validate(branch)

    async def delete_branch(self, restaurant_id: int, branch_id: int) -> dict:
        result = await self.db.execute(
            select(Branch).where(
                Branch.id == branch_id, Branch.restaurant_id == restaurant_id
            )
        )
        branch = result.scalar_one_or_none()
        if not branch:
            raise NotFoundError("Branch", branch_id)

        await self.db.delete(branch)
        await self.db.commit()
        return {"message": "Branch deleted successfully"}

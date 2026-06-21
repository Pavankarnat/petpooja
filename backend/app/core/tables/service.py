"""
Table Service
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.tables.models import Table, TableStatus
from app.core.tables.schemas import (
    TableCreate, TableUpdate, TableStatusUpdate, TableResponse,
)
from app.utils.exceptions import NotFoundError, BadRequestError


class TableService:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_tables(
        self, restaurant_id: int, branch_id: int = None, status: TableStatus = None
    ) -> list[TableResponse]:
        query = select(Table).where(Table.restaurant_id == restaurant_id)
        if branch_id:
            query = query.where(Table.branch_id == branch_id)
        if status:
            query = query.where(Table.status == status)
        query = query.order_by(Table.number)

        result = await self.db.execute(query)
        tables = result.scalars().all()
        return [TableResponse.model_validate(t) for t in tables]

    async def create_table(
        self, restaurant_id: int, data: TableCreate
    ) -> TableResponse:
        table = Table(
            restaurant_id=restaurant_id,
            branch_id=data.branch_id,
            number=data.number,
            name=data.name,
            capacity=data.capacity,
            section=data.section,
        )
        self.db.add(table)
        await self.db.commit()
        await self.db.refresh(table)
        return TableResponse.model_validate(table)

    async def update_table(
        self, restaurant_id: int, table_id: int, data: TableUpdate
    ) -> TableResponse:
        result = await self.db.execute(
            select(Table).where(
                Table.id == table_id, Table.restaurant_id == restaurant_id
            )
        )
        table = result.scalar_one_or_none()
        if not table:
            raise NotFoundError("Table", table_id)

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(table, field, value)

        await self.db.commit()
        await self.db.refresh(table)
        return TableResponse.model_validate(table)

    async def update_status(
        self, restaurant_id: int, table_id: int, data: TableStatusUpdate
    ) -> TableResponse:
        result = await self.db.execute(
            select(Table).where(
                Table.id == table_id, Table.restaurant_id == restaurant_id
            )
        )
        table = result.scalar_one_or_none()
        if not table:
            raise NotFoundError("Table", table_id)

        table.status = data.status
        await self.db.commit()
        await self.db.refresh(table)
        return TableResponse.model_validate(table)

    async def delete_table(self, restaurant_id: int, table_id: int) -> dict:
        result = await self.db.execute(
            select(Table).where(
                Table.id == table_id, Table.restaurant_id == restaurant_id
            )
        )
        table = result.scalar_one_or_none()
        if not table:
            raise NotFoundError("Table", table_id)

        await self.db.delete(table)
        await self.db.commit()
        return {"message": "Table deleted successfully"}

    async def bulk_create_tables(
        self, restaurant_id: int, branch_id: int, count: int, capacity: int = 4
    ) -> list[TableResponse]:
        """Create multiple tables at once (e.g., Table 1–10)."""
        # Find max existing table number
        result = await self.db.execute(
            select(Table.number)
            .where(Table.restaurant_id == restaurant_id, Table.branch_id == branch_id)
            .order_by(Table.number.desc())
            .limit(1)
        )
        max_num = result.scalar() or 0

        tables = []
        for i in range(1, count + 1):
            table = Table(
                restaurant_id=restaurant_id,
                branch_id=branch_id,
                number=max_num + i,
                name=f"Table {max_num + i}",
                capacity=capacity,
            )
            self.db.add(table)
            tables.append(table)

        await self.db.commit()
        for t in tables:
            await self.db.refresh(t)
        return [TableResponse.model_validate(t) for t in tables]

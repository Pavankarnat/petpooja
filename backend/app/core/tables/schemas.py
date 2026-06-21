"""
Table Schemas
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

from app.core.tables.models import TableStatus


class TableCreate(BaseModel):
    branch_id: int
    number: int
    name: Optional[str] = None
    capacity: int = Field(default=4, ge=1)
    section: Optional[str] = None


class TableUpdate(BaseModel):
    name: Optional[str] = None
    capacity: Optional[int] = None
    section: Optional[str] = None


class TableStatusUpdate(BaseModel):
    status: TableStatus


class MergeTablesRequest(BaseModel):
    table_ids: list[int] = Field(..., min_length=2)
    primary_table_id: int


class TableResponse(BaseModel):
    id: int
    restaurant_id: int
    branch_id: int
    number: int
    name: Optional[str] = None
    capacity: int
    section: Optional[str] = None
    status: TableStatus
    created_at: datetime

    model_config = {"from_attributes": True}

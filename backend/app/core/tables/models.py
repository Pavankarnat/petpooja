"""
Table Model — Dining tables within a branch
"""

import enum
from sqlalchemy import String, Integer, ForeignKey, Enum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import Optional

from app.database import Base, TimestampMixin


class TableStatus(str, enum.Enum):
    AVAILABLE = "available"
    OCCUPIED = "occupied"
    RESERVED = "reserved"


class Table(Base, TimestampMixin):
    """Dining table within a branch."""

    __tablename__ = "tables"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    restaurant_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    branch_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("branches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    number: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # e.g., "Window Seat 1"
    capacity: Mapped[int] = mapped_column(Integer, default=4)
    section: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # e.g., "Outdoor", "VIP"
    status: Mapped[TableStatus] = mapped_column(
        Enum(TableStatus, name="table_status_enum"),
        default=TableStatus.AVAILABLE,
        nullable=False,
    )

    # Relationships
    branch: Mapped["Branch"] = relationship("Branch", back_populates="tables")

    def __repr__(self) -> str:
        return f"<Table(id={self.id}, number={self.number}, status='{self.status}')>"


from app.core.branches.models import Branch  # noqa: E402, F401

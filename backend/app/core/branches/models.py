"""
Branch Model
"""

from sqlalchemy import String, Boolean, Integer, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import Optional, List

from app.database import Base, TimestampMixin


class Branch(Base, TimestampMixin):
    """Branch belonging to a restaurant tenant."""

    __tablename__ = "branches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    restaurant_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # Relationships
    restaurant: Mapped["Restaurant"] = relationship("Restaurant", back_populates="branches")
    users: Mapped[List["User"]] = relationship("User", back_populates="branch")
    tables: Mapped[List["Table"]] = relationship(
        "Table", back_populates="branch", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Branch(id={self.id}, name='{self.name}')>"


# Import for relationship resolution
from app.core.restaurants.models import Restaurant  # noqa: E402, F401
from app.core.auth.models import User  # noqa: E402, F401
from app.core.tables.models import Table  # noqa: E402, F401

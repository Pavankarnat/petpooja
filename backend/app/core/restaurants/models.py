"""
Restaurant & Restaurant Settings Models
"""

from sqlalchemy import String, Text, Boolean, JSON, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import Optional, List

from app.database import Base, TimestampMixin


class Restaurant(Base, TimestampMixin):
    """Multi-tenant root entity. Each restaurant is a separate tenant."""

    __tablename__ = "restaurants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    business_type: Mapped[str] = mapped_column(
        String(50), nullable=False, default="restaurant"
    )  # restaurant, cafe, bakery, cloud_kitchen, food_court, qsr
    gst_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    pincode: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    country: Mapped[str] = mapped_column(String(100), default="India")
    logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    currency: Mapped[str] = mapped_column(String(10), default="INR")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # JSON settings for flexibility
    settings: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True, default=dict)
    # settings schema: {
    #   "receipt_header": "...",
    #   "receipt_footer": "...",
    #   "tax_config": {"cgst": 2.5, "sgst": 2.5, "gst": 5.0},
    #   "business_hours": {"open": "09:00", "close": "23:00"},
    #   "order_prefix": "ORD",
    #   "invoice_prefix": "INV"
    # }

    # Relationships
    branches: Mapped[List["Branch"]] = relationship(
        "Branch", back_populates="restaurant", cascade="all, delete-orphan"
    )
    users: Mapped[List["User"]] = relationship(
        "User", back_populates="restaurant", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Restaurant(id={self.id}, name='{self.name}')>"


# Import at module level for relationship resolution
from app.core.branches.models import Branch  # noqa: E402, F401
from app.core.auth.models import User  # noqa: E402, F401

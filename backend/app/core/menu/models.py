"""
Menu Models — Category, Item, Variant, Modifier
"""

from sqlalchemy import String, Text, Boolean, Integer, ForeignKey, Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import Optional, List

from app.database import Base, TimestampMixin


class MenuCategory(Base, TimestampMixin):
    """Menu category (e.g., Starters, Main Course, Beverages)."""

    __tablename__ = "menu_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    restaurant_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    parent_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("menu_categories.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    items: Mapped[List["MenuItem"]] = relationship(
        "MenuItem", back_populates="category", cascade="all, delete-orphan"
    )
    subcategories: Mapped[List["MenuCategory"]] = relationship(
        "MenuCategory", back_populates="parent", cascade="all, delete-orphan"
    )
    parent: Mapped[Optional["MenuCategory"]] = relationship(
        "MenuCategory", back_populates="subcategories", remote_side="MenuCategory.id"
    )

    def __repr__(self) -> str:
        return f"<MenuCategory(id={self.id}, name='{self.name}')>"


class MenuItem(Base, TimestampMixin):
    """Individual menu item with pricing and tax configuration."""

    __tablename__ = "menu_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    restaurant_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    category_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("menu_categories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    tax_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=5.0)  # GST percentage
    is_veg: Mapped[bool] = mapped_column(Boolean, default=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    preparation_time: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # minutes
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    # Relationships
    category: Mapped["MenuCategory"] = relationship("MenuCategory", back_populates="items")
    variants: Mapped[List["MenuVariant"]] = relationship(
        "MenuVariant", back_populates="item", cascade="all, delete-orphan"
    )
    modifiers: Mapped[List["MenuItemModifier"]] = relationship(
        "MenuItemModifier", back_populates="item", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<MenuItem(id={self.id}, name='{self.name}', price={self.price})>"


class MenuVariant(Base, TimestampMixin):
    """Variant of a menu item (e.g., Small/Medium/Large, Half/Full)."""

    __tablename__ = "menu_variants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    item_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("menu_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g., "Half", "Full"
    price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)  # Absolute price, not adjustment
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)

    # Relationships
    item: Mapped["MenuItem"] = relationship("MenuItem", back_populates="variants")

    def __repr__(self) -> str:
        return f"<MenuVariant(id={self.id}, name='{self.name}', price={self.price})>"


class Modifier(Base, TimestampMixin):
    """Global modifier (e.g., Extra Cheese, Spicy, No Onion)."""

    __tablename__ = "modifiers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    restaurant_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    price: Mapped[float] = mapped_column(Numeric(10, 2), default=0.0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # Relationships
    menu_items: Mapped[List["MenuItemModifier"]] = relationship(
        "MenuItemModifier", back_populates="modifier", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Modifier(id={self.id}, name='{self.name}')>"


class MenuItemModifier(Base):
    """Junction table: which modifiers are available for which items."""

    __tablename__ = "menu_item_modifiers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    item_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("menu_items.id", ondelete="CASCADE"), nullable=False
    )
    modifier_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("modifiers.id", ondelete="CASCADE"), nullable=False
    )

    # Relationships
    item: Mapped["MenuItem"] = relationship("MenuItem", back_populates="modifiers")
    modifier: Mapped["Modifier"] = relationship("Modifier", back_populates="menu_items")

"""
Menu Schemas — Categories, Items, Variants, Modifiers
"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# --- Category ---

class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    sort_order: int = 0
    parent_id: Optional[int] = None


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None
    parent_id: Optional[int] = None


class CategoryResponse(BaseModel):
    id: int
    restaurant_id: int
    name: str
    description: Optional[str] = None
    sort_order: int
    is_active: bool
    parent_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Modifier ---

class ModifierCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    price: float = 0.0


class ModifierUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[float] = None
    is_active: Optional[bool] = None


class ModifierResponse(BaseModel):
    id: int
    restaurant_id: int
    name: str
    price: float
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Variant ---

class VariantCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    price: float = Field(..., gt=0)
    is_available: bool = True


class VariantResponse(BaseModel):
    id: int
    item_id: int
    name: str
    price: float
    is_available: bool

    model_config = {"from_attributes": True}


# --- Menu Item ---

class MenuItemCreate(BaseModel):
    category_id: int
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    price: float = Field(..., gt=0)
    tax_rate: float = Field(default=5.0, ge=0, le=100)
    is_veg: bool = True
    image_url: Optional[str] = None
    preparation_time: Optional[int] = None
    sort_order: int = 0
    variants: Optional[List[VariantCreate]] = None
    modifier_ids: Optional[List[int]] = None


class MenuItemUpdate(BaseModel):
    category_id: Optional[int] = None
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    tax_rate: Optional[float] = None
    is_veg: Optional[bool] = None
    is_available: Optional[bool] = None
    image_url: Optional[str] = None
    preparation_time: Optional[int] = None
    sort_order: Optional[int] = None


class MenuItemResponse(BaseModel):
    id: int
    restaurant_id: int
    category_id: int
    name: str
    description: Optional[str] = None
    price: float
    tax_rate: float
    is_veg: bool
    is_available: bool
    image_url: Optional[str] = None
    preparation_time: Optional[int] = None
    sort_order: int
    variants: List[VariantResponse] = []
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Bulk Operations ---

class BulkMenuItemCreate(BaseModel):
    items: List[MenuItemCreate]


class BulkToggleAvailability(BaseModel):
    item_ids: List[int]
    is_available: bool

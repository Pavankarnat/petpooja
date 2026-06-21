"""
Order Schemas
"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

from app.core.orders.models import OrderType, OrderStatus, OrderItemStatus


# --- Order Item ---

class OrderItemModifierCreate(BaseModel):
    modifier_name: str
    modifier_price: float = 0.0


class OrderItemCreate(BaseModel):
    menu_item_id: int
    variant_id: Optional[int] = None
    quantity: int = Field(default=1, ge=1)
    notes: Optional[str] = None
    modifiers: Optional[List[OrderItemModifierCreate]] = None


class OrderItemResponse(BaseModel):
    id: int
    order_id: int
    menu_item_id: Optional[int] = None
    variant_id: Optional[int] = None
    item_name: str
    variant_name: Optional[str] = None
    quantity: int
    unit_price: float
    tax_rate: float
    tax_amount: float
    total_price: float
    notes: Optional[str] = None
    status: OrderItemStatus
    modifiers: List["OrderItemModifierResponse"] = []
    created_at: datetime

    model_config = {"from_attributes": True}


class OrderItemModifierResponse(BaseModel):
    id: int
    modifier_name: str
    modifier_price: float

    model_config = {"from_attributes": True}


# --- Order ---

class OrderCreate(BaseModel):
    order_type: OrderType = OrderType.DINE_IN
    table_id: Optional[int] = None  # Required for DINE_IN
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    notes: Optional[str] = None
    items: List[OrderItemCreate] = Field(..., min_length=1)
    discount_amount: float = 0.0
    discount_reason: Optional[str] = None


class OrderUpdate(BaseModel):
    """Add or remove items from an existing order."""
    add_items: Optional[List[OrderItemCreate]] = None
    remove_item_ids: Optional[List[int]] = None
    notes: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    discount_amount: Optional[float] = None
    discount_reason: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


class OrderItemStatusUpdate(BaseModel):
    status: OrderItemStatus


class SplitBillRequest(BaseModel):
    """Split an order into multiple bills by item groups."""
    splits: List[List[int]]  # List of lists of order_item_ids


class OrderResponse(BaseModel):
    id: int
    restaurant_id: int
    branch_id: int
    table_id: Optional[int] = None
    order_number: str
    order_type: OrderType
    status: OrderStatus
    subtotal: float
    tax_amount: float
    discount_amount: float
    discount_reason: Optional[str] = None
    total: float
    notes: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    created_by: Optional[int] = None
    items: List[OrderItemResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class OrderSummary(BaseModel):
    """Lightweight order summary for lists."""
    id: int
    order_number: str
    order_type: OrderType
    status: OrderStatus
    total: float
    table_id: Optional[int] = None
    customer_name: Optional[str] = None
    item_count: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}

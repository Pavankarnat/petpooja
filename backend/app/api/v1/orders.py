"""
Order API Router
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from datetime import date

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.orders.models import OrderStatus, OrderType
from app.core.orders.schemas import (
    OrderCreate, OrderStatusUpdate, OrderResponse, OrderSummary,
)
from app.core.orders.service import OrderService
from app.websockets.manager import ws_manager

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.get("")
async def list_orders(
    status: Optional[OrderStatus] = Query(None),
    order_type: Optional[OrderType] = Query(None),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = OrderService(db)
    return await service.list_orders(
        current_user.restaurant_id,
        status=status,
        order_type=order_type,
        date_from=date_from,
        date_to=date_to,
        page=page,
        per_page=per_page,
    )


@router.post("", response_model=OrderResponse, status_code=201)
async def create_order(
    data: OrderCreate,
    current_user: User = Depends(
        require_roles(RoleEnum.OWNER, RoleEnum.MANAGER, RoleEnum.CASHIER, RoleEnum.WAITER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """Create a new order. Target: < 5 seconds."""
    service = OrderService(db)
    order = await service.create_order(
        current_user.restaurant_id, current_user.branch_id, current_user.id, data
    )

    # Broadcast to kitchen displays via WebSocket
    await ws_manager.send_order_event(
        current_user.restaurant_id,
        "new_order",
        order.model_dump(mode="json"),
    )

    return order


@router.get("/active", response_model=list[OrderResponse])
async def get_active_orders(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get all active orders for kitchen display."""
    service = OrderService(db)
    return await service.get_active_orders(current_user.restaurant_id)


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = OrderService(db)
    return await service.get_order(current_user.restaurant_id, order_id)


@router.put("/{order_id}/status", response_model=OrderResponse)
async def update_order_status(
    order_id: int,
    data: OrderStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update order status (e.g., PENDING → PREPARING → READY → SERVED)."""
    service = OrderService(db)
    order = await service.update_status(current_user.restaurant_id, order_id, data)

    # Determine event type
    event_map = {
        OrderStatus.PREPARING: "order_updated",
        OrderStatus.READY: "order_ready",
        OrderStatus.SERVED: "order_served",
        OrderStatus.CANCELLED: "order_cancelled",
    }
    event = event_map.get(data.status, "order_updated")

    await ws_manager.send_order_event(
        current_user.restaurant_id,
        event,
        order.model_dump(mode="json"),
    )

    return order


@router.delete("/{order_id}", response_model=OrderResponse)
async def cancel_order(
    order_id: int,
    current_user: User = Depends(
        require_roles(RoleEnum.OWNER, RoleEnum.MANAGER, RoleEnum.CASHIER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """Cancel an order."""
    service = OrderService(db)
    order = await service.cancel_order(current_user.restaurant_id, order_id)

    await ws_manager.send_order_event(
        current_user.restaurant_id,
        "order_cancelled",
        order.model_dump(mode="json"),
    )

    return order

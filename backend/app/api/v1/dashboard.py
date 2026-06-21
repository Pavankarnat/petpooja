"""
Dashboard API Router — Summary stats, top items, hourly breakdown
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case
from typing import Optional
from datetime import datetime, date, timezone

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.orders.models import Order, OrderItem, OrderStatus, OrderType
from app.core.payments.models import Payment, PaymentStatus
from app.core.tables.models import Table, TableStatus

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
async def get_dashboard_summary(
    current_user: User = Depends(
        require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """
    Get today's dashboard summary.
    Target: < 1 second load time.
    """
    restaurant_id = current_user.restaurant_id
    today = date.today()
    today_start = datetime.combine(today, datetime.min.time())
    today_end = datetime.combine(today, datetime.max.time())

    # Today's revenue
    revenue_result = await db.execute(
        select(
            func.coalesce(func.sum(Payment.amount), 0).label("revenue"),
            func.count(Payment.id).label("payment_count"),
        ).where(
            Payment.restaurant_id == restaurant_id,
            Payment.status == PaymentStatus.COMPLETED,
            Payment.created_at >= today_start,
            Payment.created_at <= today_end,
        )
    )
    revenue_row = revenue_result.one()

    # Today's orders by type
    orders_result = await db.execute(
        select(
            func.count(Order.id).label("total_orders"),
            func.coalesce(
                func.sum(case((Order.order_type == OrderType.DINE_IN, 1), else_=0)), 0
            ).label("dine_in"),
            func.coalesce(
                func.sum(case((Order.order_type == OrderType.TAKEAWAY, 1), else_=0)), 0
            ).label("takeaway"),
            func.coalesce(
                func.sum(case((Order.order_type == OrderType.DELIVERY, 1), else_=0)), 0
            ).label("delivery"),
        ).where(
            Order.restaurant_id == restaurant_id,
            Order.created_at >= today_start,
            Order.created_at <= today_end,
            Order.status != OrderStatus.CANCELLED,
        )
    )
    orders_row = orders_result.one()

    # Active orders count
    active_result = await db.execute(
        select(func.count(Order.id)).where(
            Order.restaurant_id == restaurant_id,
            Order.status.in_([OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY]),
        )
    )
    active_orders = active_result.scalar() or 0

    # Table stats
    tables_result = await db.execute(
        select(
            func.count(Table.id).label("total"),
            func.coalesce(
                func.sum(case((Table.status == TableStatus.AVAILABLE, 1), else_=0)), 0
            ).label("available"),
            func.coalesce(
                func.sum(case((Table.status == TableStatus.OCCUPIED, 1), else_=0)), 0
            ).label("occupied"),
        ).where(Table.restaurant_id == restaurant_id)
    )
    tables_row = tables_result.one()

    # Average order value
    avg_result = await db.execute(
        select(func.coalesce(func.avg(Order.total), 0)).where(
            Order.restaurant_id == restaurant_id,
            Order.status == OrderStatus.PAID,
            Order.created_at >= today_start,
            Order.created_at <= today_end,
        )
    )
    avg_order_value = float(avg_result.scalar() or 0)

    return {
        "today": {
            "revenue": float(revenue_row.revenue),
            "total_orders": orders_row.total_orders,
            "dine_in_orders": orders_row.dine_in,
            "takeaway_orders": orders_row.takeaway,
            "delivery_orders": orders_row.delivery,
            "active_orders": active_orders,
            "avg_order_value": round(avg_order_value, 2),
        },
        "tables": {
            "total": tables_row.total,
            "available": tables_row.available,
            "occupied": tables_row.occupied,
        },
    }


@router.get("/top-items")
async def get_top_selling_items(
    limit: int = Query(default=10, ge=1, le=50),
    current_user: User = Depends(
        require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """Get top selling items by quantity for today."""
    restaurant_id = current_user.restaurant_id
    today = date.today()
    today_start = datetime.combine(today, datetime.min.time())

    result = await db.execute(
        select(
            OrderItem.item_name,
            func.sum(OrderItem.quantity).label("total_qty"),
            func.sum(OrderItem.total_price).label("total_revenue"),
        )
        .join(Order, OrderItem.order_id == Order.id)
        .where(
            Order.restaurant_id == restaurant_id,
            Order.created_at >= today_start,
            Order.status != OrderStatus.CANCELLED,
        )
        .group_by(OrderItem.item_name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(limit)
    )
    rows = result.all()

    return [
        {
            "name": row.item_name,
            "quantity": int(row.total_qty),
            "revenue": float(row.total_revenue),
        }
        for row in rows
    ]


@router.get("/hourly")
async def get_hourly_breakdown(
    current_user: User = Depends(
        require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """Get hourly sales breakdown for today (for area chart)."""
    restaurant_id = current_user.restaurant_id
    today = date.today()
    today_start = datetime.combine(today, datetime.min.time())

    result = await db.execute(
        select(
            func.extract("hour", Order.created_at).label("hour"),
            func.count(Order.id).label("order_count"),
            func.coalesce(func.sum(Order.total), 0).label("revenue"),
        )
        .where(
            Order.restaurant_id == restaurant_id,
            Order.created_at >= today_start,
            Order.status != OrderStatus.CANCELLED,
        )
        .group_by(func.extract("hour", Order.created_at))
        .order_by(func.extract("hour", Order.created_at))
    )
    rows = result.all()

    # Fill all 24 hours
    hourly = {i: {"hour": i, "orders": 0, "revenue": 0.0} for i in range(24)}
    for row in rows:
        h = int(row.hour)
        hourly[h] = {
            "hour": h,
            "orders": row.order_count,
            "revenue": float(row.revenue),
        }

    return list(hourly.values())

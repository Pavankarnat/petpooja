"""
Order Service — Create, update, status management, split bills
"""

from datetime import datetime, timezone, date
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.core.orders.models import Order, OrderItem, OrderItemModifier, OrderType, OrderStatus, OrderItemStatus
from app.core.orders.schemas import (
    OrderCreate, OrderUpdate, OrderStatusUpdate, OrderResponse, OrderSummary,
)
from app.core.menu.models import MenuItem, MenuVariant
from app.core.tables.models import Table, TableStatus
from app.core.restaurants.models import Restaurant
from app.utils.exceptions import NotFoundError, BadRequestError


class OrderService:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def _generate_order_number(self, restaurant_id: int) -> str:
        """Generate sequential order number: ORD-0001, ORD-0002, etc."""
        # Get restaurant prefix
        result = await self.db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        prefix = "ORD"
        if restaurant and restaurant.settings:
            prefix = restaurant.settings.get("order_prefix", "ORD")

        # Count all orders for this restaurant to ensure uniqueness
        count_result = await self.db.execute(
            select(func.count(Order.id)).where(
                Order.restaurant_id == restaurant_id,
            )
        )
        count = count_result.scalar() or 0
        return f"{prefix}-{count + 1:04d}"

    async def _calculate_item_totals(
        self, item_data, menu_item: MenuItem, variant: MenuVariant = None
    ) -> dict:
        """Calculate price, tax, and total for a single order item."""
        unit_price = float(variant.price) if variant else float(menu_item.price)
        tax_rate = float(menu_item.tax_rate)

        # Add modifier prices
        modifier_total = 0.0
        if item_data.modifiers:
            for mod in item_data.modifiers:
                modifier_total += mod.modifier_price

        unit_price_with_mods = unit_price + modifier_total
        subtotal = unit_price_with_mods * item_data.quantity
        tax_amount = subtotal * (tax_rate / 100)
        total = subtotal + tax_amount

        return {
            "unit_price": unit_price_with_mods,
            "tax_rate": tax_rate,
            "tax_amount": round(tax_amount, 2),
            "total_price": round(total, 2),
        }

    async def create_order(
        self, restaurant_id: int, branch_id: int, user_id: int, data: OrderCreate
    ) -> OrderResponse:
        """Create a new order. Target: < 5 seconds end-to-end."""

        # Validate table for dine-in
        if data.order_type == OrderType.DINE_IN:
            if not data.table_id:
                raise BadRequestError("Table is required for dine-in orders")
            table_result = await self.db.execute(
                select(Table).where(
                    Table.id == data.table_id,
                    Table.restaurant_id == restaurant_id,
                )
            )
            table = table_result.scalar_one_or_none()
            if not table:
                raise NotFoundError("Table", data.table_id)
            # Mark table as occupied
            table.status = TableStatus.OCCUPIED

        # Generate order number
        order_number = await self._generate_order_number(restaurant_id)

        # Create order
        order = Order(
            restaurant_id=restaurant_id,
            branch_id=branch_id,
            table_id=data.table_id,
            order_number=order_number,
            order_type=data.order_type,
            status=OrderStatus.PENDING,
            customer_name=data.customer_name,
            customer_phone=data.customer_phone,
            notes=data.notes,
            discount_amount=data.discount_amount,
            discount_reason=data.discount_reason,
            created_by=user_id,
        )
        self.db.add(order)
        await self.db.flush()

        # Process items
        subtotal = 0.0
        tax_total = 0.0

        for item_data in data.items:
            # Fetch menu item
            item_result = await self.db.execute(
                select(MenuItem).where(
                    MenuItem.id == item_data.menu_item_id,
                    MenuItem.restaurant_id == restaurant_id,
                )
            )
            menu_item = item_result.scalar_one_or_none()
            if not menu_item:
                raise NotFoundError("Menu item", item_data.menu_item_id)
            if not menu_item.is_available:
                raise BadRequestError(f"'{menu_item.name}' is currently unavailable")

            # Fetch variant if specified
            variant = None
            variant_name = None
            if item_data.variant_id:
                var_result = await self.db.execute(
                    select(MenuVariant).where(MenuVariant.id == item_data.variant_id)
                )
                variant = var_result.scalar_one_or_none()
                if not variant:
                    raise NotFoundError("Variant", item_data.variant_id)
                variant_name = variant.name

            # Calculate totals
            totals = await self._calculate_item_totals(item_data, menu_item, variant)

            order_item = OrderItem(
                order_id=order.id,
                menu_item_id=menu_item.id,
                variant_id=item_data.variant_id,
                item_name=menu_item.name,
                variant_name=variant_name,
                quantity=item_data.quantity,
                unit_price=totals["unit_price"],
                tax_rate=totals["tax_rate"],
                tax_amount=totals["tax_amount"],
                total_price=totals["total_price"],
                notes=item_data.notes,
                status=OrderItemStatus.PENDING,
            )
            self.db.add(order_item)
            await self.db.flush()

            # Add modifiers
            if item_data.modifiers:
                for mod in item_data.modifiers:
                    order_mod = OrderItemModifier(
                        order_item_id=order_item.id,
                        modifier_name=mod.modifier_name,
                        modifier_price=mod.modifier_price,
                    )
                    self.db.add(order_mod)

            subtotal += totals["total_price"] - totals["tax_amount"]
            tax_total += totals["tax_amount"]

        # Update order totals
        order.subtotal = round(subtotal, 2)
        order.tax_amount = round(tax_total, 2)
        order.total = round(subtotal + tax_total - data.discount_amount, 2)

        await self.db.commit()

        # Reload with relationships
        return await self._get_order_with_items(order.id)

    async def _get_order_with_items(self, order_id: int) -> OrderResponse:
        result = await self.db.execute(
            select(Order)
            .options(
                selectinload(Order.items).selectinload(OrderItem.modifiers)
            )
            .where(Order.id == order_id)
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundError("Order", order_id)
        return OrderResponse.model_validate(order)

    async def get_order(self, restaurant_id: int, order_id: int) -> OrderResponse:
        result = await self.db.execute(
            select(Order)
            .options(
                selectinload(Order.items).selectinload(OrderItem.modifiers)
            )
            .where(Order.id == order_id, Order.restaurant_id == restaurant_id)
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundError("Order", order_id)
        return OrderResponse.model_validate(order)

    async def list_orders(
        self,
        restaurant_id: int,
        status: OrderStatus = None,
        order_type: OrderType = None,
        date_from: date = None,
        date_to: date = None,
        page: int = 1,
        per_page: int = 20,
    ) -> dict:
        query = select(Order).where(Order.restaurant_id == restaurant_id)

        if status:
            query = query.where(Order.status == status)
        if order_type:
            query = query.where(Order.order_type == order_type)
        if date_from:
            query = query.where(Order.created_at >= datetime.combine(date_from, datetime.min.time()))
        if date_to:
            query = query.where(Order.created_at <= datetime.combine(date_to, datetime.max.time()))

        # Count
        count_result = await self.db.execute(
            select(func.count()).select_from(query.subquery())
        )
        total = count_result.scalar()

        # Fetch
        query = query.order_by(Order.created_at.desc())
        query = query.offset((page - 1) * per_page).limit(per_page)
        result = await self.db.execute(query)
        orders = result.scalars().all()

        summaries = []
        for o in orders:
            # Get item count
            count_r = await self.db.execute(
                select(func.count(OrderItem.id)).where(OrderItem.order_id == o.id)
            )
            item_count = count_r.scalar() or 0
            summaries.append(
                OrderSummary(
                    id=o.id,
                    order_number=o.order_number,
                    order_type=o.order_type,
                    status=o.status,
                    total=float(o.total),
                    table_id=o.table_id,
                    customer_name=o.customer_name,
                    item_count=item_count,
                    created_at=o.created_at,
                )
            )

        return {
            "items": summaries,
            "total": total,
            "page": page,
            "per_page": per_page,
        }

    async def update_status(
        self, restaurant_id: int, order_id: int, data: OrderStatusUpdate
    ) -> OrderResponse:
        result = await self.db.execute(
            select(Order)
            .options(selectinload(Order.items).selectinload(OrderItem.modifiers))
            .where(Order.id == order_id, Order.restaurant_id == restaurant_id)
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundError("Order", order_id)

        order.status = data.status

        # If order is paid/cancelled, free the table
        if data.status in (OrderStatus.PAID, OrderStatus.CANCELLED) and order.table_id:
            table_result = await self.db.execute(
                select(Table).where(Table.id == order.table_id)
            )
            table = table_result.scalar_one_or_none()
            if table:
                table.status = TableStatus.AVAILABLE

        await self.db.commit()
        return await self._get_order_with_items(order.id)

    async def get_active_orders(self, restaurant_id: int) -> list[OrderResponse]:
        """Get all active orders for kitchen display."""
        active_statuses = [
            OrderStatus.PENDING,
            OrderStatus.CONFIRMED,
            OrderStatus.PREPARING,
            OrderStatus.READY,
        ]
        result = await self.db.execute(
            select(Order)
            .options(selectinload(Order.items).selectinload(OrderItem.modifiers))
            .where(
                Order.restaurant_id == restaurant_id,
                Order.status.in_(active_statuses),
            )
            .order_by(Order.created_at.asc())
        )
        orders = result.scalars().all()
        return [OrderResponse.model_validate(o) for o in orders]

    async def cancel_order(self, restaurant_id: int, order_id: int) -> OrderResponse:
        result = await self.db.execute(
            select(Order)
            .options(selectinload(Order.items).selectinload(OrderItem.modifiers))
            .where(Order.id == order_id, Order.restaurant_id == restaurant_id)
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundError("Order", order_id)

        if order.status == OrderStatus.PAID:
            raise BadRequestError("Cannot cancel a paid order. Process a refund instead.")

        order.status = OrderStatus.CANCELLED

        # Free table
        if order.table_id:
            table_result = await self.db.execute(
                select(Table).where(Table.id == order.table_id)
            )
            table = table_result.scalar_one_or_none()
            if table:
                table.status = TableStatus.AVAILABLE

        await self.db.commit()
        return await self._get_order_with_items(order.id)

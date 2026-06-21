"""
Payment Service — Process payments, refunds, daily summary
"""

from datetime import datetime, timezone, date, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case

from app.core.payments.models import Payment, PaymentMethod, PaymentStatus
from app.core.payments.schemas import PaymentCreate, RefundRequest, PaymentResponse, DailyPaymentSummary
from app.core.orders.models import Order, OrderStatus
from app.core.restaurants.models import Restaurant
from app.utils.exceptions import NotFoundError, BadRequestError


class PaymentService:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def _generate_invoice_number(self, restaurant_id: int) -> str:
        result = await self.db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        prefix = "INV"
        if restaurant and restaurant.settings:
            prefix = restaurant.settings.get("invoice_prefix", "INV")

        count_result = await self.db.execute(
            select(func.count(Payment.id)).where(
                Payment.restaurant_id == restaurant_id
            )
        )
        count = count_result.scalar() or 0
        return f"{prefix}-{count + 1:06d}"

    async def process_payment(
        self, restaurant_id: int, data: PaymentCreate
    ) -> PaymentResponse:
        """Process payment for an order. Target: < 2 seconds."""
        # Verify order
        result = await self.db.execute(
            select(Order).where(
                Order.id == data.order_id,
                Order.restaurant_id == restaurant_id,
            )
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundError("Order", data.order_id)

        if order.status == OrderStatus.PAID:
            raise BadRequestError("Order is already paid")
        if order.status == OrderStatus.CANCELLED:
            raise BadRequestError("Cannot pay for a cancelled order")

        # Generate invoice
        invoice_number = await self._generate_invoice_number(restaurant_id)

        # Create payment
        payment = Payment(
            restaurant_id=restaurant_id,
            order_id=data.order_id,
            amount=data.amount,
            method=data.method,
            status=PaymentStatus.COMPLETED,
            reference_number=data.reference_number,
            invoice_number=invoice_number,
            notes=data.notes,
        )
        self.db.add(payment)

        # Check if fully paid
        existing_result = await self.db.execute(
            select(func.sum(Payment.amount)).where(
                Payment.order_id == order.id,
                Payment.status == PaymentStatus.COMPLETED,
            )
        )
        existing_paid = existing_result.scalar() or 0
        total_paid = float(existing_paid) + data.amount

        if total_paid >= float(order.total):
            order.status = OrderStatus.PAID

        await self.db.commit()
        await self.db.refresh(payment)
        return PaymentResponse.model_validate(payment)

    async def get_payment(
        self, restaurant_id: int, order_id: int
    ) -> list[PaymentResponse]:
        result = await self.db.execute(
            select(Payment).where(
                Payment.order_id == order_id,
                Payment.restaurant_id == restaurant_id,
            )
        )
        payments = result.scalars().all()
        return [PaymentResponse.model_validate(p) for p in payments]

    async def refund_payment(
        self, restaurant_id: int, payment_id: int, data: RefundRequest
    ) -> PaymentResponse:
        result = await self.db.execute(
            select(Payment).where(
                Payment.id == payment_id,
                Payment.restaurant_id == restaurant_id,
            )
        )
        payment = result.scalar_one_or_none()
        if not payment:
            raise NotFoundError("Payment", payment_id)

        if payment.status in (PaymentStatus.REFUNDED, PaymentStatus.FAILED):
            raise BadRequestError("Payment cannot be refunded")

        if data.amount > float(payment.amount):
            raise BadRequestError("Refund amount exceeds payment amount")

        payment.refund_amount = data.amount
        payment.refund_reason = data.reason
        if data.amount >= float(payment.amount):
            payment.status = PaymentStatus.REFUNDED
        else:
            payment.status = PaymentStatus.PARTIALLY_REFUNDED

        await self.db.commit()
        await self.db.refresh(payment)
        return PaymentResponse.model_validate(payment)

    async def get_daily_summary(
        self, restaurant_id: int, target_date: date = None
    ) -> DailyPaymentSummary:
        if not target_date:
            target_date = date.today()

        day_start = datetime.combine(target_date, datetime.min.time())
        day_end = datetime.combine(target_date, datetime.max.time())

        result = await self.db.execute(
            select(
                func.count(Payment.id).label("order_count"),
                func.coalesce(func.sum(Payment.amount), 0).label("total_revenue"),
                func.coalesce(
                    func.sum(case((Payment.method == PaymentMethod.CASH, Payment.amount), else_=0)), 0
                ).label("cash_amount"),
                func.coalesce(
                    func.sum(case((Payment.method == PaymentMethod.UPI, Payment.amount), else_=0)), 0
                ).label("upi_amount"),
                func.coalesce(
                    func.sum(case((Payment.method == PaymentMethod.CARD, Payment.amount), else_=0)), 0
                ).label("card_amount"),
                func.coalesce(
                    func.sum(case((Payment.method == PaymentMethod.WALLET, Payment.amount), else_=0)), 0
                ).label("wallet_amount"),
                func.coalesce(
                    func.sum(
                        case((Payment.method == PaymentMethod.BANK_TRANSFER, Payment.amount), else_=0)
                    ), 0
                ).label("bank_transfer_amount"),
                func.coalesce(func.sum(Payment.refund_amount), 0).label("refund_total"),
            ).where(
                Payment.restaurant_id == restaurant_id,
                Payment.status.in_([PaymentStatus.COMPLETED, PaymentStatus.PARTIALLY_REFUNDED]),
                Payment.created_at >= day_start,
                Payment.created_at <= day_end,
            )
        )
        row = result.one()

        return DailyPaymentSummary(
            date=target_date.isoformat(),
            total_revenue=float(row.total_revenue),
            order_count=row.order_count,
            cash_amount=float(row.cash_amount),
            upi_amount=float(row.upi_amount),
            card_amount=float(row.card_amount),
            wallet_amount=float(row.wallet_amount),
            bank_transfer_amount=float(row.bank_transfer_amount),
            refund_total=float(row.refund_total),
        )

"""
Payment API Router
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from datetime import date

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.payments.schemas import PaymentCreate, RefundRequest, PaymentResponse, DailyPaymentSummary
from app.core.payments.service import PaymentService

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("", response_model=PaymentResponse, status_code=201)
async def process_payment(
    data: PaymentCreate,
    current_user: User = Depends(
        require_roles(RoleEnum.OWNER, RoleEnum.MANAGER, RoleEnum.CASHIER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """Process payment for an order. Target: < 2 seconds."""
    service = PaymentService(db)
    return await service.process_payment(current_user.restaurant_id, data)


@router.get("/{order_id}", response_model=list[PaymentResponse])
async def get_payments(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get all payments for an order."""
    service = PaymentService(db)
    return await service.get_payment(current_user.restaurant_id, order_id)


@router.post("/{payment_id}/refund", response_model=PaymentResponse)
async def refund_payment(
    payment_id: int,
    data: RefundRequest,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    """Process a refund."""
    service = PaymentService(db)
    return await service.refund_payment(current_user.restaurant_id, payment_id, data)


@router.get("/daily/summary", response_model=DailyPaymentSummary)
async def get_daily_summary(
    target_date: Optional[date] = Query(None),
    current_user: User = Depends(
        require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """Get daily payment summary with breakdown by payment method."""
    service = PaymentService(db)
    return await service.get_daily_summary(current_user.restaurant_id, target_date)

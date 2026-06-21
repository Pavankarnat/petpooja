"""
Payment Schemas
"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

from app.core.payments.models import PaymentMethod, PaymentStatus


class PaymentCreate(BaseModel):
    order_id: int
    amount: float = Field(..., gt=0)
    method: PaymentMethod
    reference_number: Optional[str] = None
    notes: Optional[str] = None


class RefundRequest(BaseModel):
    amount: float = Field(..., gt=0)
    reason: str


class PaymentResponse(BaseModel):
    id: int
    restaurant_id: int
    order_id: int
    amount: float
    method: PaymentMethod
    status: PaymentStatus
    reference_number: Optional[str] = None
    invoice_number: Optional[str] = None
    notes: Optional[str] = None
    refund_amount: Optional[float] = None
    refund_reason: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class DailyPaymentSummary(BaseModel):
    date: str
    total_revenue: float
    order_count: int
    cash_amount: float
    upi_amount: float
    card_amount: float
    wallet_amount: float
    bank_transfer_amount: float
    refund_total: float

"""
Restaurant Schemas
"""

from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime


class RestaurantResponse(BaseModel):
    id: int
    name: str
    slug: str
    business_type: str
    gst_number: Optional[str] = None
    phone: str
    email: str
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    country: str
    logo_url: Optional[str] = None
    currency: str
    is_active: bool
    settings: Optional[Dict[str, Any]] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class UpdateRestaurantRequest(BaseModel):
    name: Optional[str] = None
    gst_number: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    logo_url: Optional[str] = None


class UpdateRestaurantSettingsRequest(BaseModel):
    receipt_header: Optional[str] = None
    receipt_footer: Optional[str] = None
    tax_config: Optional[Dict[str, float]] = None  # {"cgst": 2.5, "sgst": 2.5}
    business_hours: Optional[Dict[str, str]] = None  # {"open": "09:00", "close": "23:00"}
    order_prefix: Optional[str] = None
    invoice_prefix: Optional[str] = None

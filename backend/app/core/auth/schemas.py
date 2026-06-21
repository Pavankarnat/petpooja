"""
Auth Schemas — Request/Response models for authentication
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime

from app.core.auth.models import RoleEnum


# --- Registration ---

class RestaurantRegisterRequest(BaseModel):
    """Register a new restaurant + owner in one step."""
    # Owner details
    owner_name: str = Field(..., min_length=2, max_length=255)
    owner_email: EmailStr
    owner_phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=8, max_length=100)

    # Restaurant details
    restaurant_name: str = Field(..., min_length=2, max_length=255)
    business_type: str = Field(default="restaurant")  # restaurant, cafe, bakery, etc.
    gst_number: Optional[str] = None
    phone: str = Field(..., min_length=10, max_length=20)
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None

    # First branch (optional — auto-created as "Main Branch" if not provided)
    branch_name: Optional[str] = "Main Branch"
    branch_address: Optional[str] = None


class RestaurantRegisterResponse(BaseModel):
    restaurant_id: int
    restaurant_name: str
    owner_id: int
    owner_email: str
    branch_id: int
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


# --- Login ---

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


# --- User ---

class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    phone: Optional[str] = None
    role: RoleEnum
    restaurant_id: int
    branch_id: Optional[int] = None
    is_active: bool
    last_login: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class InviteStaffRequest(BaseModel):
    """Invite a staff member to the restaurant."""
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=255)
    phone: Optional[str] = None
    role: RoleEnum
    branch_id: Optional[int] = None
    password: str = Field(..., min_length=8, max_length=100)


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=100)

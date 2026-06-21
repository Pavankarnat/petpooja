"""
Auth API Router — Registration, Login, Token management, Staff
"""

from fastapi import APIRouter, Depends, Body
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.auth.schemas import (
    RestaurantRegisterRequest,
    RestaurantRegisterResponse,
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    TokenResponse,
    InviteStaffRequest,
    UserResponse,
    ChangePasswordRequest,
)
from app.core.auth.service import AuthService
from app.utils.security import verify_password, hash_password
from app.utils.exceptions import BadRequestError

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=RestaurantRegisterResponse, status_code=201)
async def register_restaurant(
    data: RestaurantRegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    """Register a new restaurant with owner account and first branch."""
    service = AuthService(db)
    return await service.register_restaurant(data)


@router.post("/login", response_model=LoginResponse)
async def login(
    data: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """Login and receive JWT access + refresh tokens."""
    service = AuthService(db)
    return await service.login(data)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    """Get new access token using refresh token."""
    service = AuthService(db)
    return await service.refresh_token(data.refresh_token)


@router.post("/logout")
async def logout(
    data: RefreshTokenRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Invalidate the current session."""
    service = AuthService(db)
    return await service.logout(current_user.id, data.refresh_token)


@router.get("/me", response_model=UserResponse)
async def get_current_profile(
    current_user: User = Depends(get_current_user),
):
    """Get current user profile."""
    return UserResponse.model_validate(current_user)


@router.post("/invite", response_model=UserResponse, status_code=201)
async def invite_staff(
    data: InviteStaffRequest,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    """Invite a new staff member to the restaurant."""
    service = AuthService(db)
    return await service.invite_staff(data, current_user.restaurant_id, current_user.id)


@router.get("/staff", response_model=list[UserResponse])
async def list_staff(
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    """List all staff members for the current restaurant."""
    service = AuthService(db)
    return await service.get_staff(current_user.restaurant_id)


@router.post("/change-password")
async def change_password(
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Change current user's password."""
    if not verify_password(data.current_password, current_user.password_hash):
        raise BadRequestError("Incorrect current password")

    current_user.password_hash = hash_password(data.new_password)
    await db.commit()
    return {"message": "Password changed successfully"}

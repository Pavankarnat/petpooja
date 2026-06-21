"""
Auth Service — Registration, Login, JWT management, Staff invitation
"""

import re
from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.auth.models import User, UserSession, RoleEnum
from app.core.restaurants.models import Restaurant
from app.core.branches.models import Branch
from app.core.auth.schemas import (
    RestaurantRegisterRequest,
    RestaurantRegisterResponse,
    LoginRequest,
    LoginResponse,
    InviteStaffRequest,
)
from app.core.auth.schemas import UserResponse
from app.utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.utils.exceptions import (
    ConflictError,
    UnauthorizedError,
    NotFoundError,
    BadRequestError,
    ForbiddenError,
)
from app.config import settings


def _slugify(name: str) -> str:
    """Generate URL-safe slug from restaurant name."""
    slug = name.lower().strip()
    slug = re.sub(r"[^a-z0-9\s-]", "", slug)
    slug = re.sub(r"[\s-]+", "-", slug)
    return slug


class AuthService:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def register_restaurant(
        self, data: RestaurantRegisterRequest
    ) -> RestaurantRegisterResponse:
        """
        Register a new restaurant with its owner and first branch.
        Target: < 15 minutes for the user to complete.
        """
        # Check if email already exists
        result = await self.db.execute(
            select(User).where(User.email == data.owner_email)
        )
        if result.scalar_one_or_none():
            raise ConflictError("Email already registered")

        # Check if restaurant name already exists
        slug = _slugify(data.restaurant_name)
        result = await self.db.execute(
            select(Restaurant).where(Restaurant.slug == slug)
        )
        if result.scalar_one_or_none():
            slug = f"{slug}-{int(datetime.now().timestamp())}"

        # 1. Create Restaurant
        restaurant = Restaurant(
            name=data.restaurant_name,
            slug=slug,
            business_type=data.business_type,
            gst_number=data.gst_number,
            phone=data.phone,
            email=data.owner_email,
            address=data.address,
            city=data.city,
            state=data.state,
            pincode=data.pincode,
            settings={
                "receipt_header": data.restaurant_name,
                "receipt_footer": "Thank you for dining with us!",
                "tax_config": {"cgst": 2.5, "sgst": 2.5},
                "business_hours": {"open": "09:00", "close": "23:00"},
                "order_prefix": "ORD",
                "invoice_prefix": "INV",
            },
        )
        self.db.add(restaurant)
        await self.db.flush()  # Get restaurant.id

        # 2. Create first Branch
        branch = Branch(
            restaurant_id=restaurant.id,
            name=data.branch_name or "Main Branch",
            address=data.branch_address or data.address,
            city=data.city,
            phone=data.phone,
        )
        self.db.add(branch)
        await self.db.flush()

        # 3. Create Owner user
        owner = User(
            email=data.owner_email,
            password_hash=hash_password(data.password),
            full_name=data.owner_name,
            phone=data.owner_phone,
            role=RoleEnum.OWNER,
            restaurant_id=restaurant.id,
            branch_id=branch.id,
        )
        self.db.add(owner)
        await self.db.flush()

        # 4. Generate tokens
        token_data = {
            "user_id": owner.id,
            "email": owner.email,
            "role": owner.role.value,
            "restaurant_id": restaurant.id,
            "branch_id": branch.id,
        }
        access_token = create_access_token(token_data)
        refresh_token = create_refresh_token(token_data)

        # 5. Save session
        session = UserSession(
            user_id=owner.id,
            refresh_token=refresh_token,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        self.db.add(session)

        await self.db.commit()

        return RestaurantRegisterResponse(
            restaurant_id=restaurant.id,
            restaurant_name=restaurant.name,
            owner_id=owner.id,
            owner_email=owner.email,
            branch_id=branch.id,
            access_token=access_token,
            refresh_token=refresh_token,
        )

    async def login(self, data: LoginRequest) -> LoginResponse:
        """Authenticate user and return JWT tokens."""
        result = await self.db.execute(
            select(User).where(User.email == data.email)
        )
        user = result.scalar_one_or_none()

        if not user or not verify_password(data.password, user.password_hash):
            raise UnauthorizedError("Invalid email or password")

        if not user.is_active:
            raise ForbiddenError("Your account has been deactivated. Contact your administrator.")

        # Update last login
        user.last_login = datetime.now(timezone.utc)

        # Generate tokens
        token_data = {
            "user_id": user.id,
            "email": user.email,
            "role": user.role.value,
            "restaurant_id": user.restaurant_id,
            "branch_id": user.branch_id,
        }
        access_token = create_access_token(token_data)
        refresh_token = create_refresh_token(token_data)

        # Save session
        session = UserSession(
            user_id=user.id,
            refresh_token=refresh_token,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        self.db.add(session)
        await self.db.commit()

        return LoginResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            user=UserResponse.model_validate(user),
        )

    async def refresh_token(self, refresh_token_str: str) -> dict:
        """Generate new access token from refresh token."""
        try:
            payload = decode_token(refresh_token_str)
        except ValueError:
            raise UnauthorizedError("Invalid refresh token")

        if payload.get("type") != "refresh":
            raise UnauthorizedError("Invalid token type")

        # Check session exists
        result = await self.db.execute(
            select(UserSession).where(
                UserSession.refresh_token == refresh_token_str,
                UserSession.is_active == True,
            )
        )
        session = result.scalar_one_or_none()
        if not session:
            raise UnauthorizedError("Session expired or invalid")

        if session.expires_at < datetime.now(timezone.utc):
            session.is_active = False
            await self.db.commit()
            raise UnauthorizedError("Refresh token expired")

        # Get user
        result = await self.db.execute(select(User).where(User.id == session.user_id))
        user = result.scalar_one_or_none()
        if not user or not user.is_active:
            raise UnauthorizedError("User not found or deactivated")

        # Generate new tokens
        token_data = {
            "user_id": user.id,
            "email": user.email,
            "role": user.role.value,
            "restaurant_id": user.restaurant_id,
            "branch_id": user.branch_id,
        }
        new_access = create_access_token(token_data)
        new_refresh = create_refresh_token(token_data)

        # Rotate refresh token
        session.is_active = False
        new_session = UserSession(
            user_id=user.id,
            refresh_token=new_refresh,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        self.db.add(new_session)
        await self.db.commit()

        return {
            "access_token": new_access,
            "refresh_token": new_refresh,
            "token_type": "bearer",
        }

    async def logout(self, user_id: int, refresh_token_str: str) -> dict:
        """Invalidate the user's session."""
        result = await self.db.execute(
            select(UserSession).where(
                UserSession.user_id == user_id,
                UserSession.refresh_token == refresh_token_str,
            )
        )
        session = result.scalar_one_or_none()
        if session:
            session.is_active = False
            await self.db.commit()
        return {"message": "Logged out successfully"}

    async def invite_staff(
        self, data: InviteStaffRequest, restaurant_id: int, invited_by: int
    ) -> UserResponse:
        """Invite a staff member to the restaurant."""
        # Check email not taken
        result = await self.db.execute(
            select(User).where(User.email == data.email)
        )
        if result.scalar_one_or_none():
            raise ConflictError("Email already registered")

        # If branch_id provided, verify it belongs to this restaurant
        if data.branch_id:
            result = await self.db.execute(
                select(Branch).where(
                    Branch.id == data.branch_id,
                    Branch.restaurant_id == restaurant_id,
                )
            )
            if not result.scalar_one_or_none():
                raise NotFoundError("Branch", data.branch_id)

        user = User(
            email=data.email,
            password_hash=hash_password(data.password),
            full_name=data.full_name,
            phone=data.phone,
            role=data.role,
            restaurant_id=restaurant_id,
            branch_id=data.branch_id,
        )
        self.db.add(user)
        await self.db.commit()
        await self.db.refresh(user)

        return UserResponse.model_validate(user)

    async def get_staff(self, restaurant_id: int) -> list[UserResponse]:
        """List all staff for a restaurant."""
        result = await self.db.execute(
            select(User).where(User.restaurant_id == restaurant_id).order_by(User.created_at.desc())
        )
        users = result.scalars().all()
        return [UserResponse.model_validate(u) for u in users]

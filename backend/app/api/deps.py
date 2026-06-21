"""
API Dependencies — Auth guards, tenant injection, permission checks.
Shared across all API v1 routers.
"""

from typing import Annotated, List
from fastapi import Depends, Header, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.core.auth.models import User, RoleEnum
from app.utils.security import decode_token
from app.utils.exceptions import UnauthorizedError, ForbiddenError


async def get_current_user(
    authorization: Annotated[str, Header(alias="Authorization")],
    db: AsyncSession = Depends(get_db),
) -> User:
    """Extract and validate JWT from Authorization header. Returns the current user."""
    if not authorization or not authorization.startswith("Bearer "):
        raise UnauthorizedError("Missing or invalid Authorization header")

    token = authorization.split(" ")[1]

    try:
        payload = decode_token(token)
    except ValueError:
        raise UnauthorizedError("Invalid or expired token")

    if payload.get("type") != "access":
        raise UnauthorizedError("Invalid token type")

    user_id = payload.get("user_id")
    if not user_id:
        raise UnauthorizedError("Invalid token payload")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise UnauthorizedError("User not found")
    if not user.is_active:
        raise ForbiddenError("User account is deactivated")

    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Ensure user is active."""
    if not current_user.is_active:
        raise ForbiddenError("User account is deactivated")
    return current_user


def require_roles(*roles: RoleEnum):
    """Factory for role-based access control. Usage: Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER))"""

    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise ForbiddenError(
                f"This action requires one of these roles: {', '.join(r.value for r in roles)}"
            )
        return current_user

    return role_checker


# Convenience dependencies for common role combinations
RequireOwner = Depends(require_roles(RoleEnum.OWNER))
RequireManager = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER))
RequireCashier = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER, RoleEnum.CASHIER))
RequireWaiter = Depends(
    require_roles(RoleEnum.OWNER, RoleEnum.MANAGER, RoleEnum.CASHIER, RoleEnum.WAITER)
)
RequireChef = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER, RoleEnum.CHEF))
RequireAnyStaff = Depends(
    require_roles(
        RoleEnum.OWNER, RoleEnum.MANAGER, RoleEnum.CASHIER, RoleEnum.WAITER, RoleEnum.CHEF
    )
)


def get_tenant_id(current_user: User = Depends(get_current_user)) -> int:
    """Extract restaurant_id from the current user for tenant-scoped queries."""
    return current_user.restaurant_id

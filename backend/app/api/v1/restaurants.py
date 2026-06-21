"""
Restaurant API Router
"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.restaurants.schemas import (
    RestaurantResponse,
    UpdateRestaurantRequest,
    UpdateRestaurantSettingsRequest,
)
from app.core.restaurants.service import RestaurantService

router = APIRouter(prefix="/restaurant", tags=["Restaurant"])


@router.get("", response_model=RestaurantResponse)
async def get_restaurant(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the current restaurant's profile."""
    service = RestaurantService(db)
    return await service.get_restaurant(current_user.restaurant_id)


@router.put("", response_model=RestaurantResponse)
async def update_restaurant(
    data: UpdateRestaurantRequest,
    current_user: User = Depends(require_roles(RoleEnum.OWNER)),
    db: AsyncSession = Depends(get_db),
):
    """Update restaurant profile. Owner only."""
    service = RestaurantService(db)
    return await service.update_restaurant(current_user.restaurant_id, data)


@router.put("/settings", response_model=RestaurantResponse)
async def update_settings(
    data: UpdateRestaurantSettingsRequest,
    current_user: User = Depends(require_roles(RoleEnum.OWNER)),
    db: AsyncSession = Depends(get_db),
):
    """Update restaurant settings (taxes, receipt config, etc). Owner only."""
    service = RestaurantService(db)
    return await service.update_settings(current_user.restaurant_id, data)

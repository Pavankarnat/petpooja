"""
Restaurant Service
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.restaurants.models import Restaurant
from app.core.restaurants.schemas import (
    RestaurantResponse,
    UpdateRestaurantRequest,
    UpdateRestaurantSettingsRequest,
)
from app.utils.exceptions import NotFoundError


class RestaurantService:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_restaurant(self, restaurant_id: int) -> RestaurantResponse:
        result = await self.db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        if not restaurant:
            raise NotFoundError("Restaurant", restaurant_id)
        return RestaurantResponse.model_validate(restaurant)

    async def update_restaurant(
        self, restaurant_id: int, data: UpdateRestaurantRequest
    ) -> RestaurantResponse:
        result = await self.db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        if not restaurant:
            raise NotFoundError("Restaurant", restaurant_id)

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(restaurant, field, value)

        await self.db.commit()
        await self.db.refresh(restaurant)
        return RestaurantResponse.model_validate(restaurant)

    async def update_settings(
        self, restaurant_id: int, data: UpdateRestaurantSettingsRequest
    ) -> RestaurantResponse:
        result = await self.db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        if not restaurant:
            raise NotFoundError("Restaurant", restaurant_id)

        current_settings = restaurant.settings or {}
        for field, value in data.model_dump(exclude_unset=True).items():
            current_settings[field] = value
        restaurant.settings = current_settings

        await self.db.commit()
        await self.db.refresh(restaurant)
        return RestaurantResponse.model_validate(restaurant)

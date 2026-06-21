"""
Menu Service — Categories, Items, Variants, Modifiers
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.core.menu.models import MenuCategory, MenuItem, MenuVariant, Modifier, MenuItemModifier
from app.core.menu.schemas import (
    CategoryCreate, CategoryUpdate, CategoryResponse,
    MenuItemCreate, MenuItemUpdate, MenuItemResponse,
    ModifierCreate, ModifierUpdate, ModifierResponse,
    VariantCreate, VariantResponse,
    BulkMenuItemCreate,
)
from app.utils.exceptions import NotFoundError


class MenuService:

    def __init__(self, db: AsyncSession):
        self.db = db

    # ── Categories ──────────────────────────────────────────

    async def list_categories(self, restaurant_id: int) -> list[CategoryResponse]:
        result = await self.db.execute(
            select(MenuCategory)
            .where(MenuCategory.restaurant_id == restaurant_id)
            .order_by(MenuCategory.sort_order, MenuCategory.name)
        )
        categories = result.scalars().all()
        return [CategoryResponse.model_validate(c) for c in categories]

    async def create_category(
        self, restaurant_id: int, data: CategoryCreate
    ) -> CategoryResponse:
        category = MenuCategory(
            restaurant_id=restaurant_id,
            name=data.name,
            description=data.description,
            sort_order=data.sort_order,
            parent_id=data.parent_id,
        )
        self.db.add(category)
        await self.db.commit()
        await self.db.refresh(category)
        return CategoryResponse.model_validate(category)

    async def update_category(
        self, restaurant_id: int, category_id: int, data: CategoryUpdate
    ) -> CategoryResponse:
        result = await self.db.execute(
            select(MenuCategory).where(
                MenuCategory.id == category_id,
                MenuCategory.restaurant_id == restaurant_id,
            )
        )
        category = result.scalar_one_or_none()
        if not category:
            raise NotFoundError("Category", category_id)

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(category, field, value)

        await self.db.commit()
        await self.db.refresh(category)
        return CategoryResponse.model_validate(category)

    async def delete_category(self, restaurant_id: int, category_id: int) -> dict:
        result = await self.db.execute(
            select(MenuCategory).where(
                MenuCategory.id == category_id,
                MenuCategory.restaurant_id == restaurant_id,
            )
        )
        category = result.scalar_one_or_none()
        if not category:
            raise NotFoundError("Category", category_id)

        await self.db.delete(category)
        await self.db.commit()
        return {"message": "Category deleted successfully"}

    # ── Menu Items ──────────────────────────────────────────

    async def list_items(
        self,
        restaurant_id: int,
        category_id: int = None,
        is_available: bool = None,
        is_veg: bool = None,
        search: str = None,
        page: int = 1,
        per_page: int = 50,
    ) -> dict:
        query = (
            select(MenuItem)
            .options(selectinload(MenuItem.variants))
            .where(MenuItem.restaurant_id == restaurant_id)
        )

        if category_id:
            query = query.where(MenuItem.category_id == category_id)
        if is_available is not None:
            query = query.where(MenuItem.is_available == is_available)
        if is_veg is not None:
            query = query.where(MenuItem.is_veg == is_veg)
        if search:
            query = query.where(MenuItem.name.ilike(f"%{search}%"))

        # Count total
        count_query = select(func.count()).select_from(query.subquery())
        total_result = await self.db.execute(count_query)
        total = total_result.scalar()

        # Paginate
        query = query.order_by(MenuItem.sort_order, MenuItem.name)
        query = query.offset((page - 1) * per_page).limit(per_page)

        result = await self.db.execute(query)
        items = result.scalars().all()

        return {
            "items": [MenuItemResponse.model_validate(i) for i in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "total_pages": (total + per_page - 1) // per_page if per_page > 0 else 0,
        }

    async def create_item(
        self, restaurant_id: int, data: MenuItemCreate
    ) -> MenuItemResponse:
        # Verify category belongs to this restaurant
        cat_result = await self.db.execute(
            select(MenuCategory).where(
                MenuCategory.id == data.category_id,
                MenuCategory.restaurant_id == restaurant_id,
            )
        )
        if not cat_result.scalar_one_or_none():
            raise NotFoundError("Category", data.category_id)

        item = MenuItem(
            restaurant_id=restaurant_id,
            category_id=data.category_id,
            name=data.name,
            description=data.description,
            price=data.price,
            tax_rate=data.tax_rate,
            is_veg=data.is_veg,
            image_url=data.image_url,
            preparation_time=data.preparation_time,
            sort_order=data.sort_order,
        )
        self.db.add(item)
        await self.db.flush()

        # Add variants
        if data.variants:
            for v in data.variants:
                variant = MenuVariant(
                    item_id=item.id,
                    name=v.name,
                    price=v.price,
                    is_available=v.is_available,
                )
                self.db.add(variant)

        # Add modifier associations
        if data.modifier_ids:
            for mod_id in data.modifier_ids:
                assoc = MenuItemModifier(item_id=item.id, modifier_id=mod_id)
                self.db.add(assoc)

        await self.db.commit()

        # Reload with relationships
        result = await self.db.execute(
            select(MenuItem)
            .options(selectinload(MenuItem.variants))
            .where(MenuItem.id == item.id)
        )
        item = result.scalar_one()
        return MenuItemResponse.model_validate(item)

    async def update_item(
        self, restaurant_id: int, item_id: int, data: MenuItemUpdate
    ) -> MenuItemResponse:
        result = await self.db.execute(
            select(MenuItem)
            .options(selectinload(MenuItem.variants))
            .where(MenuItem.id == item_id, MenuItem.restaurant_id == restaurant_id)
        )
        item = result.scalar_one_or_none()
        if not item:
            raise NotFoundError("Menu item", item_id)

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(item, field, value)

        await self.db.commit()
        await self.db.refresh(item)
        return MenuItemResponse.model_validate(item)

    async def delete_item(self, restaurant_id: int, item_id: int) -> dict:
        result = await self.db.execute(
            select(MenuItem).where(
                MenuItem.id == item_id, MenuItem.restaurant_id == restaurant_id
            )
        )
        item = result.scalar_one_or_none()
        if not item:
            raise NotFoundError("Menu item", item_id)

        await self.db.delete(item)
        await self.db.commit()
        return {"message": "Menu item deleted successfully"}

    async def toggle_availability(
        self, restaurant_id: int, item_id: int
    ) -> MenuItemResponse:
        result = await self.db.execute(
            select(MenuItem)
            .options(selectinload(MenuItem.variants))
            .where(MenuItem.id == item_id, MenuItem.restaurant_id == restaurant_id)
        )
        item = result.scalar_one_or_none()
        if not item:
            raise NotFoundError("Menu item", item_id)

        item.is_available = not item.is_available
        await self.db.commit()
        await self.db.refresh(item)
        return MenuItemResponse.model_validate(item)

    async def bulk_create_items(
        self, restaurant_id: int, data: BulkMenuItemCreate
    ) -> list[MenuItemResponse]:
        results = []
        for item_data in data.items:
            result = await self.create_item(restaurant_id, item_data)
            results.append(result)
        return results

    # ── Modifiers ───────────────────────────────────────────

    async def list_modifiers(self, restaurant_id: int) -> list[ModifierResponse]:
        result = await self.db.execute(
            select(Modifier)
            .where(Modifier.restaurant_id == restaurant_id)
            .order_by(Modifier.name)
        )
        modifiers = result.scalars().all()
        return [ModifierResponse.model_validate(m) for m in modifiers]

    async def create_modifier(
        self, restaurant_id: int, data: ModifierCreate
    ) -> ModifierResponse:
        modifier = Modifier(
            restaurant_id=restaurant_id,
            name=data.name,
            price=data.price,
        )
        self.db.add(modifier)
        await self.db.commit()
        await self.db.refresh(modifier)
        return ModifierResponse.model_validate(modifier)

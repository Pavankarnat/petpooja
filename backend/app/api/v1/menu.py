"""
Menu API Router — Categories, Items, Modifiers
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.database import get_db
from app.api.deps import get_current_user, require_roles
from app.core.auth.models import User, RoleEnum
from app.core.menu.schemas import (
    CategoryCreate, CategoryUpdate, CategoryResponse,
    MenuItemCreate, MenuItemUpdate, MenuItemResponse,
    ModifierCreate, ModifierResponse,
    BulkMenuItemCreate, BulkToggleAvailability,
)
from app.core.menu.service import MenuService

router = APIRouter(prefix="/menu", tags=["Menu"])


# ── Categories ──────────────────────────────────────────

@router.get("/categories", response_model=list[CategoryResponse])
async def list_categories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.list_categories(current_user.restaurant_id)


@router.post("/categories", response_model=CategoryResponse, status_code=201)
async def create_category(
    data: CategoryCreate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.create_category(current_user.restaurant_id, data)


@router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: int,
    data: CategoryUpdate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.update_category(current_user.restaurant_id, category_id, data)


@router.delete("/categories/{category_id}")
async def delete_category(
    category_id: int,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.delete_category(current_user.restaurant_id, category_id)


# ── Items ───────────────────────────────────────────────

@router.get("/items")
async def list_items(
    category_id: Optional[int] = Query(None),
    is_available: Optional[bool] = Query(None),
    is_veg: Optional[bool] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.list_items(
        current_user.restaurant_id,
        category_id=category_id,
        is_available=is_available,
        is_veg=is_veg,
        search=search,
        page=page,
        per_page=per_page,
    )


@router.post("/items", response_model=MenuItemResponse, status_code=201)
async def create_item(
    data: MenuItemCreate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.create_item(current_user.restaurant_id, data)


@router.put("/items/{item_id}", response_model=MenuItemResponse)
async def update_item(
    item_id: int,
    data: MenuItemUpdate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.update_item(current_user.restaurant_id, item_id, data)


@router.delete("/items/{item_id}")
async def delete_item(
    item_id: int,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.delete_item(current_user.restaurant_id, item_id)


@router.put("/items/{item_id}/toggle", response_model=MenuItemResponse)
async def toggle_availability(
    item_id: int,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    """Toggle menu item availability with one click."""
    service = MenuService(db)
    return await service.toggle_availability(current_user.restaurant_id, item_id)


@router.post("/items/bulk", response_model=list[MenuItemResponse], status_code=201)
async def bulk_create_items(
    data: BulkMenuItemCreate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    """Bulk create menu items for fast menu setup."""
    service = MenuService(db)
    return await service.bulk_create_items(current_user.restaurant_id, data)


# ── Modifiers ───────────────────────────────────────────

@router.get("/modifiers", response_model=list[ModifierResponse])
async def list_modifiers(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.list_modifiers(current_user.restaurant_id)


@router.post("/modifiers", response_model=ModifierResponse, status_code=201)
async def create_modifier(
    data: ModifierCreate,
    current_user: User = Depends(require_roles(RoleEnum.OWNER, RoleEnum.MANAGER)),
    db: AsyncSession = Depends(get_db),
):
    service = MenuService(db)
    return await service.create_modifier(current_user.restaurant_id, data)

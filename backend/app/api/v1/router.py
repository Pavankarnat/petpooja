"""
API v1 Router — Aggregates all v1 routers
"""

from fastapi import APIRouter

from app.api.v1.auth import router as auth_router
from app.api.v1.restaurants import router as restaurant_router
from app.api.v1.branches import router as branch_router
from app.api.v1.tables import router as table_router
from app.api.v1.menu import router as menu_router
from app.api.v1.orders import router as order_router
from app.api.v1.payments import router as payment_router
from app.api.v1.dashboard import router as dashboard_router

api_v1_router = APIRouter(prefix="/api/v1")

api_v1_router.include_router(auth_router)
api_v1_router.include_router(restaurant_router)
api_v1_router.include_router(branch_router)
api_v1_router.include_router(table_router)
api_v1_router.include_router(menu_router)
api_v1_router.include_router(order_router)
api_v1_router.include_router(payment_router)
api_v1_router.include_router(dashboard_router)

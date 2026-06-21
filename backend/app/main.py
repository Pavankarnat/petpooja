"""
RestroOS — Main FastAPI Application
Production-grade multi-tenant Restaurant Operating System
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.api.v1.router import api_v1_router
from app.websockets.manager import ws_manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle: startup and shutdown."""
    # Startup
    print("[INFO] RestroOS starting up...")
    await init_db()
    print("[SUCCESS] Database initialized")
    yield
    # Shutdown
    print("[INFO] RestroOS shutting down...")


app = FastAPI(
    title="RestroOS API",
    description="Production-grade multi-tenant Restaurant Operating System",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API v1 routes
app.include_router(api_v1_router)


# Health check
@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": "1.0.0",
        "environment": settings.APP_ENV,
    }


# WebSocket endpoint for Kitchen Display
@app.websocket("/api/v1/ws/kitchen/{restaurant_id}")
async def kitchen_websocket(websocket: WebSocket, restaurant_id: int):
    """
    WebSocket connection for real-time kitchen display updates.
    Kitchen displays connect to this endpoint to receive live order updates.
    """
    await ws_manager.connect(websocket, restaurant_id)
    try:
        while True:
            # Keep connection alive, listen for any messages from kitchen
            data = await websocket.receive_json()
            # Kitchen can send status updates back
            if data.get("event") == "item_status_update":
                # Broadcast the update to all connected displays
                await ws_manager.broadcast_to_restaurant(restaurant_id, data)
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, restaurant_id)
    except Exception:
        ws_manager.disconnect(websocket, restaurant_id)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.APP_HOST,
        port=settings.APP_PORT,
        reload=settings.APP_DEBUG,
    )

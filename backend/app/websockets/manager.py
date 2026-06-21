"""
WebSocket Connection Manager — Real-time kitchen display updates
"""

import json
from typing import Dict, List
from fastapi import WebSocket


class ConnectionManager:
    """
    Manages WebSocket connections per restaurant.
    Each restaurant has its own room so updates are tenant-isolated.
    """

    def __init__(self):
        # {restaurant_id: [websocket1, websocket2, ...]}
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, restaurant_id: int):
        await websocket.accept()
        if restaurant_id not in self.active_connections:
            self.active_connections[restaurant_id] = []
        self.active_connections[restaurant_id].append(websocket)

    def disconnect(self, websocket: WebSocket, restaurant_id: int):
        if restaurant_id in self.active_connections:
            self.active_connections[restaurant_id].remove(websocket)
            if not self.active_connections[restaurant_id]:
                del self.active_connections[restaurant_id]

    async def broadcast_to_restaurant(self, restaurant_id: int, message: dict):
        """Send message to all WebSocket clients of a specific restaurant."""
        if restaurant_id in self.active_connections:
            dead_connections = []
            for connection in self.active_connections[restaurant_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    dead_connections.append(connection)

            # Clean up dead connections
            for dead in dead_connections:
                self.active_connections[restaurant_id].remove(dead)

    async def send_order_event(self, restaurant_id: int, event_type: str, order_data: dict):
        """
        Broadcast order events to kitchen displays.

        event_type: "new_order", "order_updated", "order_ready", "order_served", "order_cancelled"
        """
        message = {
            "event": event_type,
            "data": order_data,
            "timestamp": json.dumps(None),  # Will be set by frontend
        }
        await self.broadcast_to_restaurant(restaurant_id, message)


# Global singleton
ws_manager = ConnectionManager()

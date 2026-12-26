"""Top-level API v1 router aggregating all domain sub-routers."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import auth, feedbacks, notifications, orders, products, users, waitlist

api_v1_router = APIRouter()
api_v1_router.include_router(auth.router)
api_v1_router.include_router(users.router)
api_v1_router.include_router(products.router)
api_v1_router.include_router(orders.router)
api_v1_router.include_router(feedbacks.router)
api_v1_router.include_router(waitlist.router)
api_v1_router.include_router(notifications.router)

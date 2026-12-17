"""Authentication and JWT security test suite."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import httpx
import jwt

from app.core.config import Settings
from app.core.security import create_access_token


async def test_register_success(client: httpx.AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "first_name": "Lina",
            "last_name": "Khelifi",
            "age": 22,
            "phone": "+216 22 111 333",
            "home_address": "8 Rue Ibn Khaldoun, Tunis",
            "password": "StrongPassword123!",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["first_name"] == "Lina"
    assert data["phone"] == "+21622111333"
    assert data["role"] == "USER"
    assert "password_hash" not in data


async def test_register_cannot_assign_admin_role(client: httpx.AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "first_name": "Attacker",
            "last_name": "User",
            "age": 25,
            "phone": "+21622999888",
            "home_address": "Somewhere",
            "password": "StrongPassword123!",
            "role": "ADMIN",
        },
    )
    assert resp.status_code == 422


async def test_register_duplicate_phone_returns_409(
    client: httpx.AsyncClient, regular_user: dict[str, Any]
) -> None:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "first_name": "Duplicate",
            "last_name": "Account",
            "age": 26,
            "phone": regular_user["phone"],
            "home_address": "Another address",
            "password": "StrongPassword123!",
        },
    )
    assert resp.status_code == 409


async def test_login_success_and_me_endpoint(
    client: httpx.AsyncClient, regular_user: dict[str, Any]
) -> None:
    login_resp = await client.post(
        "/api/v1/auth/login",
        json={"phone": regular_user["phone"], "password": "UserPass123!"},
    )
    assert login_resp.status_code == 200
    token_data = login_resp.json()
    assert token_data["token_type"] == "bearer"
    assert token_data["user"]["id"] == str(regular_user["id"])

    me_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["phone"] == regular_user["phone"]


async def test_login_incorrect_password_returns_401(
    client: httpx.AsyncClient, regular_user: dict[str, Any]
) -> None:
    resp = await client.post(
        "/api/v1/auth/login",
        json={"phone": regular_user["phone"], "password": "WrongPassword!"},
    )
    assert resp.status_code == 401


async def test_expired_and_invalid_jwt_rejected(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    test_settings: Settings,
) -> None:
    expired_token, _ = create_access_token(
        user_id=regular_user["id"],
        role=regular_user["role"],
        token_version=int(regular_user["token_version"]),
        expires_delta=timedelta(minutes=-5),
    )
    resp_expired = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert resp_expired.status_code == 401

    bad_sig_token = jwt.encode(
        {"sub": str(regular_user["id"]), "role": "USER", "tv": 1, "type": "access"},
        "wrong-secret-key-that-does-not-match",
        algorithm=test_settings.jwt_algorithm,
    )
    resp_bad_sig = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {bad_sig_token}"},
    )
    assert resp_bad_sig.status_code == 401

    resp_malformed = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-jwt"},
    )
    assert resp_malformed.status_code == 401


async def test_role_change_and_deactivation_invalidate_existing_tokens(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    # Token works initially
    assert (await client.get("/api/v1/auth/me", headers=user_headers)).status_code == 200

    # Admin promotes user -> old token with USER role & old token_version must be rejected
    promote_resp = await client.patch(
        f"/api/v1/users/{regular_user['id']}",
        headers=admin_headers,
        json={"role": "ADMIN"},
    )
    assert promote_resp.status_code == 200
    assert (await client.get("/api/v1/auth/me", headers=user_headers)).status_code == 401

    # Re-login succeeds with ADMIN role
    relogin = await client.post(
        "/api/v1/auth/login",
        json={"phone": regular_user["phone"], "password": "UserPass123!"},
    )
    assert relogin.status_code == 200
    new_headers = {"Authorization": f"Bearer {relogin.json()['access_token']}"}
    assert (await client.get("/api/v1/users", headers=new_headers)).status_code == 200

    # Admin deactivates user -> new token invalidated and login blocked
    deactivate_resp = await client.patch(
        f"/api/v1/users/{regular_user['id']}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deactivate_resp.status_code == 200
    assert (await client.get("/api/v1/auth/me", headers=new_headers)).status_code == 401
    blocked_login = await client.post(
        "/api/v1/auth/login",
        json={"phone": regular_user["phone"], "password": "UserPass123!"},
    )
    assert blocked_login.status_code == 401

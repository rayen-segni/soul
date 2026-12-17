"""User management, RBAC, and ownership test suite."""

from __future__ import annotations

from typing import Any

import httpx


async def test_admin_user_crud(
    client: httpx.AsyncClient, admin_headers: dict[str, str]
) -> None:
    create_resp = await client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "first_name": "Nour",
            "last_name": "Haddad",
            "age": 29,
            "phone": "+21655123456",
            "home_address": "4 Rue de Rome, Tunis",
            "password": "NourPassword123!",
            "role": "USER",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    user_id = created["id"]
    assert "password_hash" not in created

    list_resp = await client.get("/api/v1/users", headers=admin_headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] >= 2

    get_resp = await client.get(f"/api/v1/users/{user_id}", headers=admin_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["phone"] == "+21655123456"

    patch_resp = await client.patch(
        f"/api/v1/users/{user_id}",
        headers=admin_headers,
        json={"first_name": "Nour El Houda", "role": "ADMIN"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["first_name"] == "Nour El Houda"
    assert patch_resp.json()["role"] == "ADMIN"

    delete_resp = await client.delete(f"/api/v1/users/{user_id}", headers=admin_headers)
    assert delete_resp.status_code == 204
    assert (await client.get(f"/api/v1/users/{user_id}", headers=admin_headers)).status_code == 404


async def test_user_self_access_and_update(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
) -> None:
    uid = regular_user["id"]
    get_resp = await client.get(f"/api/v1/users/{uid}", headers=user_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == str(uid)

    patch_resp = await client.patch(
        f"/api/v1/users/{uid}",
        headers=user_headers,
        json={"home_address": "99 Updated Street, Ariana"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["home_address"] == "99 Updated Street, Ariana"


async def test_user_cannot_access_other_user_or_list_users(
    client: httpx.AsyncClient,
    other_user: dict[str, Any],
    user_headers: dict[str, str],
) -> None:
    assert (await client.get("/api/v1/users", headers=user_headers)).status_code == 403
    assert (
        await client.get(f"/api/v1/users/{other_user['id']}", headers=user_headers)
    ).status_code == 403
    assert (
        await client.patch(
            f"/api/v1/users/{other_user['id']}",
            headers=user_headers,
            json={"first_name": "Hacked"},
        )
    ).status_code == 403
    assert (
        await client.delete(f"/api/v1/users/{other_user['id']}", headers=user_headers)
    ).status_code == 403


async def test_user_cannot_escalate_own_privileges(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
) -> None:
    resp_role = await client.patch(
        f"/api/v1/users/{regular_user['id']}",
        headers=user_headers,
        json={"role": "ADMIN"},
    )
    assert resp_role.status_code == 403

    resp_active = await client.patch(
        f"/api/v1/users/{regular_user['id']}",
        headers=user_headers,
        json={"is_active": False},
    )
    assert resp_active.status_code == 403


async def test_guest_cannot_access_protected_user_endpoints(
    client: httpx.AsyncClient, regular_user: dict[str, Any]
) -> None:
    assert (await client.get("/api/v1/users")).status_code == 401
    assert (await client.get(f"/api/v1/users/{regular_user['id']}")).status_code == 401
    assert (
        await client.post(
            "/api/v1/users",
            json={
                "first_name": "A",
                "last_name": "B",
                "age": 20,
                "phone": "+21655000111",
                "home_address": "Addr",
                "password": "Password123!",
            },
        )
    ).status_code == 401


async def test_deleting_user_preserves_historical_orders(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
    admin_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    order_resp = await client.post(
        "/api/v1/orders",
        headers=user_headers,
        json={
            "product_id": str(sample_product["id"]),
            "quantity": 1,
            "selected_color": "Black",
            "selected_size": "M",
            "delivery_address": "Historical Delivery St",
        },
    )
    assert order_resp.status_code == 201
    order_id = order_resp.json()["id"]

    del_resp = await client.delete(f"/api/v1/users/{regular_user['id']}", headers=admin_headers)
    assert del_resp.status_code == 204

    fetched = await client.get(f"/api/v1/orders/{order_id}", headers=admin_headers)
    assert fetched.status_code == 200
    assert fetched.json()["user_id"] is None
    assert fetched.json()["customer_first_name"] == regular_user["first_name"]
    assert fetched.json()["customer_phone"] == regular_user["phone"]

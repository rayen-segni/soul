"""Preorder creation, pricing, locking, ownership, and concurrency test suite."""

from __future__ import annotations

import asyncio
from decimal import Decimal
from typing import Any
from uuid import uuid4

import httpx


async def test_authenticated_order_creation_and_snapshot_immutability(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    resp = await client.post(
        "/api/v1/orders",
        headers=user_headers,
        json={
            "product_id": str(sample_product["id"]),
            "quantity": 2,
            "selected_color": "black",
            "selected_size": "l",
            "delivery_address": "77 Delivery Avenue, Tunis",
        },
    )
    assert resp.status_code == 201
    order = resp.json()
    assert order["user_id"] == str(regular_user["id"])
    assert order["customer_first_name"] == regular_user["first_name"]
    assert order["customer_last_name"] == regular_user["last_name"]
    assert order["customer_age"] == regular_user["age"]
    assert order["customer_phone"] == regular_user["phone"]
    assert order["delivery_number"] == regular_user["phone"]
    assert order["selected_color"] == "Black"
    assert order["selected_size"] == "L"
    assert Decimal(order["unit_price"]) == Decimal("149.50")
    assert Decimal(order["total_price"]) == Decimal("299.00")
    assert order["status"] == "PENDING"

    # Stock decreased from 10 to 8
    prod = (await client.get(f"/api/v1/products/{sample_product['id']}")).json()
    assert prod["quantity"] == 8

    # Updating user profile must NOT modify historical order snapshot
    await client.patch(
        f"/api/v1/users/{regular_user['id']}",
        headers=user_headers,
        json={"first_name": "ChangedName", "phone": "+21677888999"},
    )
    fetched = (await client.get(f"/api/v1/orders/{order['id']}", headers=user_headers)).json()
    assert fetched["customer_first_name"] == "Amira"
    assert fetched["customer_phone"] == "+21699000002"
    assert fetched["delivery_number"] == "+21699000002"


async def test_authenticated_order_stores_a_different_delivery_number(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    alternate_number = "+21625554444"
    response = await client.post(
        "/api/v1/orders",
        headers=user_headers,
        json={
            "product_id": str(sample_product["id"]),
            "quantity": 1,
            "delivery_number": alternate_number,
            "delivery_address": "Different delivery contact",
        },
    )

    assert response.status_code == 201
    order = response.json()
    assert order["customer_phone"] == regular_user["phone"]
    assert order["delivery_number"] == alternate_number


async def test_guest_order_creation_and_protection(
    client: httpx.AsyncClient,
    sample_product: dict[str, Any],
    user_headers: dict[str, str],
) -> None:
    resp = await client.post(
        "/api/v1/orders/guest",
        json={
            "product_id": str(sample_product["id"]),
            "quantity": 3,
            "selected_color": "Sand",
            "selected_size": "M",
            "customer": {
                "first_name": "John",
                "last_name": "Doe",
                "age": 25,
                "phone": "+21620555444",
                "delivery_address": "12 Rue du Lac, Tunis",
            },
        },
    )
    assert resp.status_code == 201
    order = resp.json()
    assert order["user_id"] is None
    assert order["customer_first_name"] == "John"
    assert order["delivery_number"] == "+21620555444"
    assert Decimal(order["total_price"]) == Decimal("448.50")

    # Guest cannot list or retrieve orders
    assert (await client.get("/api/v1/orders")).status_code == 401
    assert (await client.get(f"/api/v1/orders/{order['id']}")).status_code == 401
    # Authenticated regular user cannot access guest order either
    assert (
        await client.get(f"/api/v1/orders/{order['id']}", headers=user_headers)
    ).status_code == 404


async def test_order_ownership_isolation(
    client: httpx.AsyncClient,
    user_headers: dict[str, str],
    other_user: dict[str, Any],
    other_user_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    create_resp = await client.post(
        "/api/v1/orders",
        headers=user_headers,
        json={
            "product_id": str(sample_product["id"]),
            "quantity": 1,
            "selected_color": "Black",
            "selected_size": "S",
            "delivery_address": "User 1 Address",
        },
    )
    order_id = create_resp.json()["id"]

    # Own list & detail succeed
    own_list = await client.get("/api/v1/orders", headers=user_headers)
    assert own_list.status_code == 200
    assert own_list.json()["total"] == 1

    # Other user sees 0 orders and 404 on direct UUID lookup
    other_list = await client.get("/api/v1/orders", headers=other_user_headers)
    assert other_list.status_code == 200
    assert other_list.json()["total"] == 0
    assert (
        await client.get(f"/api/v1/orders/{order_id}", headers=other_user_headers)
    ).status_code == 404
    assert (
        await client.get(
            "/api/v1/orders",
            headers=other_user_headers,
            params={"user_id": str(other_user["id"])},
        )
    ).status_code == 200


async def test_order_business_validation_errors(
    client: httpx.AsyncClient,
    user_headers: dict[str, str],
    sample_product: dict[str, Any],
    inactive_product: dict[str, Any],
) -> None:
    # Invalid quantity
    assert (
        await client.post(
            "/api/v1/orders",
            headers=user_headers,
            json={
                "product_id": str(sample_product["id"]),
                "quantity": 0,
                "delivery_address": "Addr",
            },
        )
    ).status_code == 422

    # Non-existent product
    assert (
        await client.post(
            "/api/v1/orders",
            headers=user_headers,
            json={
                "product_id": str(uuid4()),
                "quantity": 1,
                "delivery_address": "Addr",
            },
        )
    ).status_code == 404

    # Inactive product
    assert (
        await client.post(
            "/api/v1/orders",
            headers=user_headers,
            json={
                "product_id": str(inactive_product["id"]),
                "quantity": 1,
                "delivery_address": "Addr",
            },
        )
    ).status_code == 400

    # Unavailable color / size
    assert (
        await client.post(
            "/api/v1/orders",
            headers=user_headers,
            json={
                "product_id": str(sample_product["id"]),
                "quantity": 1,
                "selected_color": "NeonPink",
                "selected_size": "L",
                "delivery_address": "Addr",
            },
        )
    ).status_code == 400
    assert (
        await client.post(
            "/api/v1/orders",
            headers=user_headers,
            json={
                "product_id": str(sample_product["id"]),
                "quantity": 1,
                "selected_color": "Black",
                "selected_size": "XXXL",
                "delivery_address": "Addr",
            },
        )
    ).status_code == 400

    # Insufficient quantity
    assert (
        await client.post(
            "/api/v1/orders",
            headers=user_headers,
            json={
                "product_id": str(sample_product["id"]),
                "quantity": 999,
                "selected_color": "Black",
                "selected_size": "L",
                "delivery_address": "Addr",
            },
        )
    ).status_code == 400

    # Rejects client-supplied pricing fields
    assert (
        await client.post(
            "/api/v1/orders",
            headers=user_headers,
            json={
                "product_id": str(sample_product["id"]),
                "quantity": 1,
                "delivery_address": "Addr",
                "unit_price": "1.00",
            },
        )
    ).status_code == 422


async def test_admin_order_lifecycle_and_cancellation_restores_stock(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    create_resp = await client.post(
        "/api/v1/orders",
        headers=user_headers,
        json={
            "product_id": str(sample_product["id"]),
            "quantity": 4,
            "selected_color": "Black",
            "selected_size": "M",
            "delivery_address": "Addr",
        },
    )
    order_id = create_resp.json()["id"]
    assert (await client.get(f"/api/v1/products/{sample_product['id']}")).json()["quantity"] == 6

    # Non-admin cannot patch or delete orders
    assert (
        await client.patch(
            f"/api/v1/orders/{order_id}",
            headers=user_headers,
            json={"status": "CONFIRMED"},
        )
    ).status_code == 403

    # Admin cancels order -> stock restored to 10
    cancel_resp = await client.patch(
        f"/api/v1/orders/{order_id}",
        headers=admin_headers,
        json={"status": "CANCELLED"},
    )
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "CANCELLED"
    assert (await client.get(f"/api/v1/products/{sample_product['id']}")).json()["quantity"] == 10

    await client.patch(
        f"/api/v1/products/{sample_product['id']}",
        headers=admin_headers,
        json={"quantity": 0},
    )
    insufficient_stock_resp = await client.patch(
        f"/api/v1/orders/{order_id}",
        headers=admin_headers,
        json={"status": "CONFIRMED"},
    )
    assert insufficient_stock_resp.status_code == 400
    cancelled_order_resp = await client.get(f"/api/v1/orders/{order_id}", headers=admin_headers)
    assert cancelled_order_resp.json()["status"] == "CANCELLED"

    await client.patch(
        f"/api/v1/products/{sample_product['id']}",
        headers=admin_headers,
        json={"quantity": 10},
    )

    # Reopening a cancelled order reserves stock again.
    reopen_resp = await client.patch(
        f"/api/v1/orders/{order_id}",
        headers=admin_headers,
        json={"status": "CONFIRMED"},
    )
    assert reopen_resp.status_code == 200
    assert reopen_resp.json()["status"] == "CONFIRMED"
    assert (await client.get(f"/api/v1/products/{sample_product['id']}")).json()["quantity"] == 6

    # Administrators can also change a completed order back to pending.
    complete_resp = await client.patch(
        f"/api/v1/orders/{order_id}",
        headers=admin_headers,
        json={"status": "COMPLETED"},
    )
    assert complete_resp.status_code == 200
    pending_resp = await client.patch(
        f"/api/v1/orders/{order_id}",
        headers=admin_headers,
        json={"status": "PENDING"},
    )
    assert pending_resp.status_code == 200
    assert pending_resp.json()["status"] == "PENDING"
    assert (await client.get(f"/api/v1/products/{sample_product['id']}")).json()["quantity"] == 6


async def test_concurrent_orders_prevent_overselling(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
) -> None:
    prod_resp = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-LTD-001",
            "name": "Limited Drop Jacket",
            "unit_price": "250.00",
            "quantity": 5,
            "available_colors": ["Black"],
            "available_sizes": ["M", "L"],
        },
    )
    product_id = prod_resp.json()["id"]

    async def place_guest_order(idx: int) -> httpx.Response:
        return await client.post(
            "/api/v1/orders/guest",
            json={
                "product_id": product_id,
                "quantity": 2,
                "selected_color": "Black",
                "selected_size": "L",
                "customer": {
                    "first_name": f"Guest{idx}",
                    "last_name": "Tester",
                    "age": 24,
                    "phone": f"+2162000001{idx}",
                    "delivery_address": f"Street {idx}",
                },
            },
        )

    # 6 concurrent requests x 2 units when stock is 5 -> 2 succeed (4 sold), 4 fail (400)
    responses = await asyncio.gather(*(place_guest_order(i) for i in range(6)))
    statuses = [r.status_code for r in responses]
    assert statuses.count(201) == 2
    assert statuses.count(400) == 4

    final_prod = (await client.get(f"/api/v1/products/{product_id}")).json()
    assert final_prod["quantity"] == 1

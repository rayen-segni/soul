"""Product catalog, search, filtering, and RBAC test suite."""

from __future__ import annotations

from typing import Any

import httpx


async def test_public_product_listing_and_detail_exclude_inactive(
    client: httpx.AsyncClient,
    sample_product: dict[str, Any],
    inactive_product: dict[str, Any],
    admin_headers: dict[str, str],
) -> None:
    resp = await client.get("/api/v1/products")
    assert resp.status_code == 200
    body = resp.json()
    ids = {item["id"] for item in body["items"]}
    assert str(sample_product["id"]) in ids
    assert str(inactive_product["id"]) not in ids

    assert (await client.get(f"/api/v1/products/{inactive_product['id']}")).status_code == 404
    assert (
        await client.get("/api/v1/products", params={"include_inactive": "true"})
    ).status_code == 403

    admin_list = await client.get(
        "/api/v1/products",
        params={"include_inactive": "true"},
        headers=admin_headers,
    )
    assert admin_list.status_code == 200
    assert str(inactive_product["id"]) in {item["id"] for item in admin_list.json()["items"]}


async def test_product_search_and_filtering(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-PNT-009",
            "name": "Wide Cargo Trousers",
            "unit_price": "195.00",
            "quantity": 15,
            "available_colors": ["Olive", "Charcoal"],
            "available_sizes": ["M", "L"],
            "description": "Heavy ripstop utility cargo.",
        },
    )

    search_resp = await client.get("/api/v1/products", params={"search": "Cargo"})
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["reference"] == "SOUL-PNT-009"

    color_resp = await client.get("/api/v1/products", params={"color": "olive"})
    assert color_resp.status_code == 200
    assert color_resp.json()["total"] == 1

    price_resp = await client.get(
        "/api/v1/products",
        params={"min_price": "140", "max_price": "160", "size": "xl"},
    )
    assert price_resp.status_code == 200
    assert price_resp.json()["total"] == 1
    assert price_resp.json()["items"][0]["id"] == str(sample_product["id"])


async def test_admin_product_crud(
    client: httpx.AsyncClient, admin_headers: dict[str, str]
) -> None:
    create_resp = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-CAP-101",
            "name": "Washed Canvas Cap",
            "unit_price": "45.00",
            "quantity": 30,
            "available_colors": ["Beige", "Black"],
            "available_sizes": ["OneSize"],
        },
    )
    assert create_resp.status_code == 201
    product_id = create_resp.json()["id"]

    patch_resp = await client.patch(
        f"/api/v1/products/{product_id}",
        headers=admin_headers,
        json={"unit_price": "49.00", "quantity": 25},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["unit_price"] == "49.00"
    assert patch_resp.json()["quantity"] == 25

    del_resp = await client.delete(f"/api/v1/products/{product_id}", headers=admin_headers)
    assert del_resp.status_code == 204


async def test_guest_and_user_cannot_mutate_products(
    client: httpx.AsyncClient,
    user_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    payload = {
        "reference": "SOUL-UNAUTH",
        "name": "Unauthorized Tee",
        "unit_price": "50.00",
        "quantity": 10,
        "available_colors": ["Black"],
        "available_sizes": ["M"],
    }
    assert (await client.post("/api/v1/products", json=payload)).status_code == 401
    assert (
        await client.post("/api/v1/products", headers=user_headers, json=payload)
    ).status_code == 403
    assert (
        await client.delete(f"/api/v1/products/{sample_product['id']}", headers=user_headers)
    ).status_code == 403


async def test_invalid_product_data_rejected(
    client: httpx.AsyncClient, admin_headers: dict[str, str]
) -> None:
    resp = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-BAD",
            "name": "Invalid Price Item",
            "unit_price": "-10.00",
            "quantity": -1,
            "available_colors": [],
            "available_sizes": ["M"],
        },
    )
    assert resp.status_code == 422

"""Feedback creation, filtering, ownership, and moderation test suite."""

from __future__ import annotations

from typing import Any
from uuid import uuid4

import httpx


async def test_anonymous_and_authenticated_feedback_creation(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    anon_resp = await client.post(
        "/api/v1/feedbacks",
        json={
            "product_id": str(sample_product["id"]),
            "content": "Great heavyweight cotton quality!",
            "rating": 5,
        },
    )
    assert anon_resp.status_code == 201
    anon_data = anon_resp.json()
    assert anon_data["user_id"] is None
    assert anon_data["is_anonymous"] is True
    assert anon_data["rating"] == 5

    auth_resp = await client.post(
        "/api/v1/feedbacks",
        headers=user_headers,
        json={
            "content": "Fast preorder confirmation and friendly support.",
            "rating": 4,
        },
    )
    assert auth_resp.status_code == 201
    auth_data = auth_resp.json()
    assert auth_data["user_id"] == str(regular_user["id"])
    assert auth_data["is_anonymous"] is False
    assert auth_data["product_id"] is None


async def test_feedback_rejects_nonexistent_product(client: httpx.AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/feedbacks",
        json={"product_id": str(uuid4()), "content": "Missing product", "rating": 3},
    )
    assert resp.status_code == 404


async def test_feedback_public_listing_filtering_and_admin_user_filter(
    client: httpx.AsyncClient,
    regular_user: dict[str, Any],
    user_headers: dict[str, str],
    other_user_headers: dict[str, str],
    admin_headers: dict[str, str],
    sample_product: dict[str, Any],
) -> None:
    await client.post(
        "/api/v1/feedbacks",
        headers=user_headers,
        json={"product_id": str(sample_product["id"]), "content": "Love it", "rating": 5},
    )
    await client.post(
        "/api/v1/feedbacks",
        headers=other_user_headers,
        json={"content": "General brand note", "rating": 3},
    )

    public_list = await client.get(
        "/api/v1/feedbacks",
        params={"product_id": str(sample_product["id"]), "rating": 5},
    )
    assert public_list.status_code == 200
    assert public_list.json()["total"] == 1

    # Non-admin cannot filter by user_id
    assert (
        await client.get(
            "/api/v1/feedbacks",
            headers=user_headers,
            params={"user_id": str(regular_user["id"])},
        )
    ).status_code == 403

    # Admin can filter by user_id
    admin_filtered = await client.get(
        "/api/v1/feedbacks",
        headers=admin_headers,
        params={"user_id": str(regular_user["id"])},
    )
    assert admin_filtered.status_code == 200
    assert admin_filtered.json()["total"] == 1


async def test_feedback_ownership_and_admin_moderation(
    client: httpx.AsyncClient,
    user_headers: dict[str, str],
    other_user_headers: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    created = (
        await client.post(
            "/api/v1/feedbacks",
            headers=user_headers,
            json={"content": "Initial review", "rating": 4},
        )
    ).json()
    fb_id = created["id"]

    # Owner can update
    updated = await client.patch(
        f"/api/v1/feedbacks/{fb_id}",
        headers=user_headers,
        json={"content": "Updated review", "rating": 5},
    )
    assert updated.status_code == 200
    assert updated.json()["rating"] == 5

    # Other user cannot update or delete
    assert (
        await client.patch(
            f"/api/v1/feedbacks/{fb_id}",
            headers=other_user_headers,
            json={"content": "Tampered"},
        )
    ).status_code == 403
    assert (
        await client.delete(f"/api/v1/feedbacks/{fb_id}", headers=other_user_headers)
    ).status_code == 403

    # Admin can delete any feedback
    assert (
        await client.delete(f"/api/v1/feedbacks/{fb_id}", headers=admin_headers)
    ).status_code == 204
    assert (await client.get(f"/api/v1/feedbacks/{fb_id}")).status_code == 404

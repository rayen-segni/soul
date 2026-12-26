"""Product catalog, search, filtering, and RBAC test suite."""

from __future__ import annotations

import json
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


async def test_product_angle_images_create_replace_remove_and_delete(
    client: httpx.AsyncClient,
    app: Any,
    admin_headers: dict[str, str],
) -> None:
    png = b"\x89PNG\r\n\x1a\n" + b"test image bytes"
    product_data = {
        "reference": "SOUL-IMAGE-001",
        "name": "Multi-angle Jacket",
        "unit_price": "149.00",
        "quantity": 10,
        "available_colors": ["Black"],
        "available_sizes": ["M"],
    }

    missing_back = await client.post(
        "/api/v1/products/with-images",
        headers=admin_headers,
        files=[
            ("product_data", (None, json.dumps(product_data))),
            ("images", ("front.png", png, "image/png")),
            ("angles", (None, "front")),
        ],
    )
    assert missing_back.status_code == 400

    over_limit_files: list[tuple[str, tuple[Any, ...]]] = [
        ("product_data", (None, json.dumps(product_data)))
    ]
    for index in range(7):
        over_limit_files.extend(
            [
                ("images", (f"view-{index}.png", png, "image/png")),
                ("angles", (None, "front")),
            ]
        )
    over_limit = await client.post(
        "/api/v1/products/with-images",
        headers=admin_headers,
        files=over_limit_files,
    )
    assert over_limit.status_code == 422

    created = await client.post(
        "/api/v1/products/with-images",
        headers=admin_headers,
        files=[
            ("product_data", (None, json.dumps(product_data))),
            ("images", ("front.png", png, "image/png")),
            ("angles", (None, "front")),
            ("images", ("back.png", png, "image/png")),
            ("angles", (None, "back")),
        ],
    )
    assert created.status_code == 201
    product = created.json()
    product_id = product["id"]
    initial_images = {image["angle"]: image["url"] for image in product["images"]}
    assert set(initial_images) == {"front", "back"}
    assert product["image_url"] == initial_images["front"]
    picture_directory = app.state.pictures_dir / product_id
    front_path = picture_directory / initial_images["front"].rsplit("/", 1)[-1]
    assert front_path.is_file()
    assert (await client.get(initial_images["front"])).content == png

    failed_replace = await client.patch(
        f"/api/v1/products/{product_id}/with-images",
        headers=admin_headers,
        files=[
            ("product_data", (None, json.dumps({"name": "Must roll back"}))),
            ("images", ("front-new.png", png + b"new", "image/png")),
            ("angles", (None, "front")),
            ("images", ("invalid.png", b"not a PNG", "image/png")),
            ("angles", (None, "left")),
        ],
    )
    assert failed_replace.status_code == 400
    unchanged = await client.get(f"/api/v1/products/{product_id}")
    assert unchanged.json()["name"] == product_data["name"]
    assert unchanged.json()["image_url"] == initial_images["front"]
    assert front_path.is_file()
    assert len(list(picture_directory.iterdir())) == 2

    replaced = await client.patch(
        f"/api/v1/products/{product_id}/with-images",
        headers=admin_headers,
        files=[
            ("product_data", (None, json.dumps({"name": "Updated Jacket"}))),
            ("images", ("front-new.png", png + b"new", "image/png")),
            ("angles", (None, "front")),
            ("images", ("left.png", png, "image/png")),
            ("angles", (None, "left")),
        ],
    )
    assert replaced.status_code == 200
    replaced_images = {image["angle"]: image["url"] for image in replaced.json()["images"]}
    assert replaced_images["back"] == initial_images["back"]
    assert replaced_images["front"] != initial_images["front"]
    assert replaced_images["left"]
    assert not front_path.exists()

    removed = await client.patch(
        f"/api/v1/products/{product_id}/with-images",
        headers=admin_headers,
        files=[
            ("product_data", (None, json.dumps({}))),
            ("removed_angles", (None, "left")),
        ],
    )
    assert removed.status_code == 200
    remaining_images = {image["angle"]: image["url"] for image in removed.json()["images"]}
    assert set(remaining_images) == {"front", "back"}
    assert (await client.get(replaced_images["left"])).status_code == 404

    deleted = await client.delete(
        f"/api/v1/products/{product_id}",
        headers=admin_headers,
    )
    assert deleted.status_code == 204
    assert not picture_directory.exists()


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

    bad_url_resp = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-BAD-URL",
            "name": "Bad Image URL",
            "unit_price": "50.00",
            "quantity": 5,
            "available_colors": ["Black"],
            "available_sizes": ["M"],
            "image_url": "/pcitures/../secret.jpg",
        },
    )
    assert bad_url_resp.status_code == 422


async def test_waitlist_products_hide_price_and_customization_until_open(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    create_resp = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-WAIT-001",
            "name": "Coming Soon Jacket",
            "unit_price": "250.00",
            "quantity": 3,
            "available_colors": ["Black"],
            "available_sizes": ["M"],
            "description": "Private description for unopened collection.",
            "order_type": "WAITLIST",
            "is_customizable": False,
            "customization_opens_at": "2027-01-15",
        },
    )
    assert create_resp.status_code == 201
    product = create_resp.json()
    assert product["order_type"] == "WAITLIST"
    assert product["is_customizable"] is False
    assert product["customization_opens_at"] == "2027-01-15"

    public_list = await client.get("/api/v1/products")
    waitlist_product = next(
        item for item in public_list.json()["items"] if item["id"] == product["id"]
    )
    assert waitlist_product["unit_price"] is None
    assert waitlist_product["quantity"] == 0
    assert waitlist_product["description"] is None
    assert waitlist_product["available_colors"] == []
    assert waitlist_product["available_sizes"] == []
    assert (await client.get(f"/api/v1/products/{product['id']}")).status_code == 404
    assert (
        await client.get("/api/v1/products", params={"search": "unopened collection"})
    ).json()["total"] == 0
    assert (
        await client.get("/api/v1/products", params={"color": "Black"})
    ).json()["total"] == 0
    assert (
        await client.get("/api/v1/products", params={"size": "M"})
    ).json()["total"] == 0

    admin_product = await client.get(
        f"/api/v1/products/{product['id']}", headers=admin_headers
    )
    assert admin_product.status_code == 200
    assert admin_product.json()["unit_price"] == "250.00"

    invalid_product = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-PRIVATE-002",
            "name": "Invalid private product",
            "unit_price": "50.00",
            "quantity": 2,
            "available_colors": ["Black"],
            "available_sizes": ["M"],
            "order_type": "ORDER",
            "is_customizable": False,
            "customization_opens_at": "2027-01-15",
        },
    )
    assert invalid_product.status_code == 422

    hidden_order = await client.post(
        "/api/v1/orders",
        headers=user_headers,
        json={
            "product_id": product["id"],
            "quantity": 1,
            "delivery_address": "Test address",
        },
    )
    assert hidden_order.status_code == 400
    assert (await client.get(f"/api/v1/products/{product['id']}", headers=admin_headers)).json()[
        "quantity"
    ] == 3


async def test_waitlist_signup_does_not_reserve_stock_and_is_admin_only(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    product_resp = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-WAIT-002",
            "name": "Waitlist Tee",
            "unit_price": "70.00",
            "quantity": 3,
            "available_colors": ["Black"],
            "available_sizes": ["S", "M"],
            "order_type": "WAITLIST",
        },
    )
    product = product_resp.json()

    signup = await client.post(
        "/api/v1/waitlist",
        headers=user_headers,
        json={
            "product_id": product["id"],
            "first_name": "Amira",
            "last_name": "Trabelsi",
            "phone": "+21699000002",
            "selected_color": "black",
            "selected_size": "m",
        },
    )
    assert signup.status_code == 201
    entry = signup.json()
    assert entry["product_name"] == "Waitlist Tee"
    assert entry["delivery_number"] == "+21699000002"
    assert entry["selected_color"] == "Black"
    assert entry["selected_size"] == "M"
    assert (await client.get(f"/api/v1/products/{product['id']}", headers=admin_headers)).json()[
        "quantity"
    ] == 3

    alternate_number = "+21625550000"
    alternate_signup = await client.post(
        "/api/v1/waitlist",
        headers=user_headers,
        json={
            "product_id": product["id"],
            "first_name": "Amira",
            "last_name": "Trabelsi",
            "phone": alternate_number,
        },
    )
    assert alternate_signup.status_code == 201
    assert alternate_signup.json()["phone"] == "+21699000002"
    assert alternate_signup.json()["delivery_number"] == alternate_number

    other_product_resp = await client.post(
        "/api/v1/products",
        headers=admin_headers,
        json={
            "reference": "SOUL-WAIT-003",
            "name": "Waitlist Hoodie",
            "unit_price": "95.00",
            "quantity": 2,
            "available_colors": ["Sand"],
            "available_sizes": ["L"],
            "order_type": "WAITLIST",
        },
    )
    other_product = other_product_resp.json()
    other_signup = await client.post(
        "/api/v1/waitlist",
        headers=user_headers,
        json={
            "product_id": other_product["id"],
            "first_name": "Amira",
            "last_name": "Trabelsi",
            "phone": "+21699000002",
        },
    )
    assert other_signup.status_code == 201

    assert (await client.get("/api/v1/waitlist")).status_code == 401
    assert (await client.get("/api/v1/waitlist", headers=user_headers)).status_code == 403
    filtered_entries = await client.get(
        "/api/v1/waitlist",
        headers=admin_headers,
        params={"product_id": product["id"]},
    )
    assert filtered_entries.status_code == 200
    assert filtered_entries.json()["total"] == 2
    assert all(item["product_id"] == product["id"] for item in filtered_entries.json()["items"])

    admin_entries = await client.get("/api/v1/waitlist", headers=admin_headers)
    assert admin_entries.status_code == 200
    assert admin_entries.json()["total"] == 3
    assert {
        item["id"] for item in admin_entries.json()["items"]
    } == {
        entry["id"],
        alternate_signup.json()["id"],
        other_signup.json()["id"],
    }


_MINIMAL_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00"
    b"\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82"
)
_MINIMAL_JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"


async def test_admin_upload_replace_and_delete_product_picture(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    sample_product: dict[str, Any],
    test_settings: Any,
) -> None:
    product_id = sample_product["id"]
    pictures_dir = test_settings.pictures_dir

    # Upload PNG
    upload_resp = await client.post(
        f"/api/v1/products/{product_id}/picture",
        headers=admin_headers,
        files={"file": ("hoodie.png", _MINIMAL_PNG, "image/png")},
    )
    assert upload_resp.status_code == 200
    first_url = upload_resp.json()["image_url"]
    assert first_url.startswith("/pcitures/") and first_url.endswith(".png")
    first_file = pictures_dir / first_url.removeprefix("/pcitures/")
    assert first_file.is_file()

    # Served via static /pcitures mount
    static_resp = await client.get(first_url)
    assert static_resp.status_code == 200
    assert static_resp.content == _MINIMAL_PNG

    # Replace with JPEG and verify previous file is removed
    replace_resp = await client.post(
        f"/api/v1/products/{product_id}/picture",
        headers=admin_headers,
        files={"file": ("hoodie.jpg", _MINIMAL_JPEG, "image/jpeg")},
    )
    assert replace_resp.status_code == 200
    second_url = replace_resp.json()["image_url"]
    assert second_url.startswith("/pcitures/") and second_url.endswith(".jpg")
    second_file = pictures_dir / second_url.removeprefix("/pcitures/")
    assert second_file.is_file()
    assert not first_file.exists()

    # Remove picture explicitly
    remove_resp = await client.delete(
        f"/api/v1/products/{product_id}/picture",
        headers=admin_headers,
    )
    assert remove_resp.status_code == 200
    assert remove_resp.json()["image_url"] is None
    assert not second_file.exists()

    # Re-upload then delete product to confirm cleanup on product deletion
    reupload_resp = await client.post(
        f"/api/v1/products/{product_id}/picture",
        headers=admin_headers,
        files={"file": ("hoodie2.png", _MINIMAL_PNG, "image/png")},
    )
    assert reupload_resp.status_code == 200
    third_file = pictures_dir / reupload_resp.json()["image_url"].removeprefix("/pcitures/")
    assert third_file.is_file()

    del_resp = await client.delete(f"/api/v1/products/{product_id}", headers=admin_headers)
    assert del_resp.status_code == 204
    assert not third_file.exists()


async def test_product_picture_rbac_and_validation(
    client: httpx.AsyncClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    sample_product: dict[str, Any],
    test_settings: Any,
) -> None:
    product_id = sample_product["id"]

    # RBAC checks
    assert (
        await client.post(
            f"/api/v1/products/{product_id}/picture",
            files={"file": ("a.png", _MINIMAL_PNG, "image/png")},
        )
    ).status_code == 401
    assert (
        await client.post(
            f"/api/v1/products/{product_id}/picture",
            headers=user_headers,
            files={"file": ("a.png", _MINIMAL_PNG, "image/png")},
        )
    ).status_code == 403
    assert (
        await client.delete(f"/api/v1/products/{product_id}/picture", headers=user_headers)
    ).status_code == 403

    # Unsupported content type
    assert (
        await client.post(
            f"/api/v1/products/{product_id}/picture",
            headers=admin_headers,
            files={"file": ("bad.svg", b"<svg></svg>", "image/svg+xml")},
        )
    ).status_code == 400

    # Spoofed magic bytes
    assert (
        await client.post(
            f"/api/v1/products/{product_id}/picture",
            headers=admin_headers,
            files={"file": ("fake.png", b"not actually a png", "image/png")},
        )
    ).status_code == 400

    # Empty file
    assert (
        await client.post(
            f"/api/v1/products/{product_id}/picture",
            headers=admin_headers,
            files={"file": ("empty.png", b"", "image/png")},
        )
    ).status_code == 400

    # Oversized file
    too_big = b"\x89PNG\r\n\x1a\n" + (b"\x00" * (test_settings.max_picture_size_bytes + 1))
    assert (
        await client.post(
            f"/api/v1/products/{product_id}/picture",
            headers=admin_headers,
            files={"file": ("big.png", too_big, "image/png")},
        )
    ).status_code == 413

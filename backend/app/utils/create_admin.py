"""Secure CLI utility to provision an initial ADMIN account without hardcoded credentials."""

from __future__ import annotations

import argparse
import asyncio
import getpass
import os
import sys

from psycopg import AsyncConnection
from psycopg.rows import dict_row

from app.core.config import get_settings
from app.core.exceptions import ConflictError
from app.core.security import hash_password
from app.repositories.user_repository import UserRepository
from app.schemas.common import UserRole
from app.schemas.user import UserCreateRequest


def _prompt_if_missing(value: str | None, prompt_text: str) -> str:
    if value is not None:
        return value
    return input(prompt_text).strip()


def _resolve_password(password_env_var: str = "ADMIN_INITIAL_PASSWORD") -> str:
    env_pw = os.environ.get(password_env_var)
    if env_pw:
        return env_pw
    pw = getpass.getpass("Admin password (min 8 chars): ")
    confirm = getpass.getpass("Confirm admin password: ")
    if pw != confirm:
        raise ValueError("Passwords do not match.")
    return pw


async def _create_admin(payload: UserCreateRequest) -> None:
    settings = get_settings()
    repo = UserRepository()
    async with await AsyncConnection.connect(
        settings.database_url, row_factory=dict_row
    ) as conn, conn.transaction():
        user = await repo.create(
            conn,
            first_name=payload.first_name,
            last_name=payload.last_name,
            age=payload.age,
            phone=payload.phone,
            home_address=payload.home_address,
            role=UserRole.ADMIN.value,
            password_hash=hash_password(payload.password),
            is_active=True,
        )
    print(f"Created ADMIN user id={user['id']} phone={user['phone']}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Provision an initial ADMIN account for the Soul Clothing Brand API."
    )
    parser.add_argument("--first-name", help="Admin first name")
    parser.add_argument("--last-name", help="Admin last name")
    parser.add_argument("--age", type=int, help="Admin age (13-120)")
    parser.add_argument("--phone", help="Admin phone number (unique login identifier)")
    parser.add_argument("--home-address", help="Admin home address")
    args = parser.parse_args()

    try:
        first_name = _prompt_if_missing(args.first_name, "First name: ")
        last_name = _prompt_if_missing(args.last_name, "Last name: ")
        age_raw = str(args.age) if args.age is not None else input("Age: ").strip()
        phone = _prompt_if_missing(args.phone, "Phone (e.g. +21620123456): ")
        home_address = _prompt_if_missing(args.home_address, "Home address: ")
        password = _resolve_password()

        payload = UserCreateRequest(
            first_name=first_name,
            last_name=last_name,
            age=int(age_raw),
            phone=phone,
            home_address=home_address,
            password=password,
            role=UserRole.ADMIN,
            is_active=True,
        )
        asyncio.run(_create_admin(payload))
        return 0
    except ConflictError as exc:
        print(f"Conflict: {exc.detail}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"Failed to provision admin: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

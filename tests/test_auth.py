import os
import stat
import tempfile
import time
import unittest
from pathlib import Path
from typing import Any
from unittest.mock import patch

from fastapi.testclient import TestClient

import main


class AsyncFakeRedis:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}
        self.expirations: dict[str, float] = {}

    def _purge(self, key: str) -> None:
        if self.expirations.get(key, float("inf")) <= time.time():
            self.values.pop(key, None)
            self.expirations.pop(key, None)

    async def ping(self) -> bool:
        return True

    async def aclose(self) -> None:
        return None

    async def get(self, key: str) -> str | None:
        self._purge(key)
        return self.values.get(key)

    async def set(self, key: str, value: object, ex: int | str | None = None) -> bool:
        self.values[key] = str(value)
        if ex is not None:
            self.expirations[key] = time.time() + int(ex)
        else:
            self.expirations.pop(key, None)
        return True

    async def exists(self, key: str) -> int:
        return int(await self.get(key) is not None)

    async def delete(self, *keys: str) -> int:
        deleted = 0
        for key in keys:
            self._purge(key)
            deleted += int(key in self.values)
            self.values.pop(key, None)
            self.expirations.pop(key, None)
        return deleted

    async def eval(
        self,
        script: str,
        number_of_keys: int,
        *arguments: Any,
    ) -> int | list[int]:
        keys = arguments[:number_of_keys]
        args = arguments[number_of_keys:]

        if script == main.RATE_LIMIT_SCRIPT:
            key = keys[0]
            count = int(await self.get(key) or 0) + 1
            if count == 1:
                await self.set(key, count, ex=args[0])
            else:
                self.values[key] = str(count)
            ttl = max(int(self.expirations[key] - time.time()), 1)
            return [count, ttl]

        if script == main.ROTATE_REFRESH_SCRIPT:
            refresh_key, revoked_key, session_key = keys
            user_id, ttl = args
            if (
                await self.get(refresh_key) != user_id
                or await self.get(session_key) != user_id
            ):
                return 0
            await self.delete(refresh_key)
            await self.set(revoked_key, "1", ex=ttl)
            return 1

        if script == main.LOGOUT_SCRIPT:
            refresh_key, revoked_refresh_key, revoked_access_key, session_key = keys
            user_id, refresh_ttl, access_ttl = args
            if (
                await self.get(refresh_key) != user_id
                or await self.get(session_key) != user_id
            ):
                return 0
            await self.delete(refresh_key, session_key)
            await self.set(revoked_refresh_key, "1", ex=refresh_ttl)
            await self.set(revoked_access_key, "1", ex=access_ttl)
            return 1

        raise AssertionError("Unexpected Redis script")


class AuthenticationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = main.DB_PATH
        main.DB_PATH = Path(self.temp_dir.name) / "test.db"
        self.redis = AsyncFakeRedis()
        self.redis_patcher = patch.object(main.Redis, "from_url", return_value=self.redis)
        self.redis_patcher.start()

    def tearDown(self) -> None:
        self.redis_patcher.stop()
        main.DB_PATH = self.original_db_path
        self.temp_dir.cleanup()

    def register_and_login(
        self,
        client: TestClient,
        email: str = "user@example.com",
    ) -> tuple[dict[str, str], dict[str, Any], dict[str, str]]:
        account = {"email": email, "password": "StrongPass1!"}
        registered = client.post("/register", json=account)
        self.assertEqual(registered.status_code, 201)
        login = client.post("/login", json=account)
        self.assertEqual(login.status_code, 200, login.text)
        tokens = login.json()
        headers = {"Authorization": f"Bearer {tokens['access_token']}"}
        return account, tokens, headers

    def test_authentication_refresh_rotation_and_logout(self) -> None:
        account = {"email": "User@Example.com", "password": "StrongPass1!"}
        with TestClient(main.app) as client:
            self.assertEqual(client.get("/").status_code, 200)
            self.assertEqual(client.get("/me").status_code, 401)
            self.assertEqual(client.post("/register", json=account).status_code, 201)
            self.assertEqual(
                client.post("/register", json=account).status_code,
                409,
            )
            wrong_password = client.post(
                "/login",
                json={"email": "user@example.com", "password": "WrongPass1!"},
            )
            self.assertEqual(wrong_password.status_code, 401)
            self.assertEqual(wrong_password.json()["detail"], "E-mail ou senha inválidos.")

            login = client.post(
                "/login",
                json={"email": " user@EXAMPLE.com ", "password": account["password"]},
            )
            self.assertEqual(login.status_code, 200, login.text)
            old_tokens = login.json()
            old_headers = {"Authorization": f"Bearer {old_tokens['access_token']}"}
            profile = client.get("/me", headers=old_headers)
            self.assertEqual(profile.status_code, 200)
            self.assertEqual(profile.json()["email"], "user@example.com")

            refreshed = client.post(
                "/refresh",
                json={"refresh_token": old_tokens["refresh_token"]},
            )
            self.assertEqual(refreshed.status_code, 200, refreshed.text)
            new_tokens = refreshed.json()
            self.assertNotEqual(new_tokens["refresh_token"], old_tokens["refresh_token"])
            self.assertEqual(
                client.post(
                    "/refresh",
                    json={"refresh_token": old_tokens["refresh_token"]},
                ).status_code,
                401,
            )

            logout = client.post(
                "/logout",
                headers={"Authorization": f"Bearer {new_tokens['access_token']}"},
                json={"refresh_token": new_tokens["refresh_token"]},
            )
            self.assertEqual(logout.status_code, 200, logout.text)
            self.assertEqual(client.get("/me", headers=old_headers).status_code, 401)
            self.assertEqual(
                client.get(
                    "/me",
                    headers={"Authorization": f"Bearer {new_tokens['access_token']}"},
                ).status_code,
                401,
            )

    def test_login_rate_limit_returns_retry_after(self) -> None:
        with TestClient(main.app) as client:
            for _ in range(main.LOGIN_EMAIL_LIMIT):
                response = client.post(
                    "/login",
                    json={"email": "missing@example.com", "password": "WrongPass1!"},
                )
                self.assertEqual(response.status_code, 401)
            limited = client.post(
                "/login",
                json={"email": "missing@example.com", "password": "WrongPass1!"},
            )
        self.assertEqual(limited.status_code, 429)
        self.assertIn("Retry-After", limited.headers)

    def test_employee_records_are_private_cached_and_status_is_invalidated(self) -> None:
        record = {
            "full_name": "Pessoa de Teste",
            "cpf": "11111111111",
            "age": 35,
            "links_count": 1,
            "dependents_count": 2,
            "recenseado": True,
            "employment_status": "Ativo",
            "category": "Categoria de teste",
            "workplace": "Unidade de teste",
            "work_status": "Em exercício",
            "start_date": "2020-03-09",
        }

        with TestClient(main.app) as client:
            _, owner_tokens, owner_headers = self.register_and_login(client)
            self.assertEqual(client.get("/records").status_code, 401)
            created = client.post("/records", json=record, headers=owner_headers)
            self.assertEqual(created.status_code, 201, created.text)
            record_id = created.json()["id"]
            self.assertEqual(created.json()["validation_status"], "Pendente")

            owner_records = client.get("/records", headers=owner_headers).json()
            self.assertEqual(len(owner_records), 1)
            self.assertEqual(owner_records[0]["cpf_masked"], "***.***.***-11")
            self.assertNotIn(record["cpf"], str(owner_records))
            self.assertTrue(
                any(key.startswith("cache:user:") for key in self.redis.values)
            )

            changed = client.patch(
                f"/records/{record_id}/status",
                json={"validation_status": "Em validação"},
                headers=owner_headers,
            )
            self.assertEqual(changed.status_code, 200, changed.text)
            self.assertFalse(any(key.startswith("cache:user:") for key in self.redis.values))
            self.assertEqual(
                client.get("/records", headers=owner_headers).json()[0]["validation_status"],
                "Em validação",
            )
            invalid_status = client.patch(
                f"/records/{record_id}/status",
                json={"validation_status": "Outro"},
                headers=owner_headers,
            )
            self.assertEqual(invalid_status.status_code, 422)

            _, _, other_headers = self.register_and_login(client, "other@example.com")
            self.assertEqual(client.get("/records", headers=other_headers).json(), [])
            self.assertEqual(
                client.patch(
                    f"/records/{record_id}/status",
                    json={"validation_status": "Aprovado"},
                    headers=other_headers,
                ).status_code,
                404,
            )

            self.assertTrue(owner_tokens["refresh_token"])

    def test_validate_password_endpoint_examples(self) -> None:
        with TestClient(main.app) as client:
            valid = client.post(
                "/validate-password",
                json={"password": "Senha@1234"},
            )
            self.assertEqual(valid.status_code, 200)
            self.assertEqual(valid.json(), {
                "valid": True,
                "message": "Senha válida",
            })

            no_special = client.post(
                "/validate-password",
                json={"password": "Minhasenha123"},
            )
            self.assertEqual(no_special.status_code, 422)
            self.assertIn(
                "deve conter ao menos um caractere especial",
                no_special.json()["detail"]["errors"],
            )

            no_upper = client.post(
                "/validate-password",
                json={"password": "senha123!"},
            )
            self.assertEqual(no_upper.status_code, 422)
            self.assertIn(
                "deve conter ao menos uma letra maiúscula",
                no_upper.json()["detail"]["errors"],
            )

    def test_register_rejects_weak_password(self) -> None:
        with TestClient(main.app) as client:
            response = client.post(
                "/register",
                json={"email": "weak@example.com", "password": "WeakPass123"},
            )
        self.assertEqual(response.status_code, 422)

    @unittest.skipUnless(os.name == "posix", "POSIX file permissions are unavailable")
    def test_database_file_is_owner_only(self) -> None:
        with TestClient(main.app):
            permissions = stat.S_IMODE(main.DB_PATH.stat().st_mode)
        self.assertEqual(permissions, 0o600)

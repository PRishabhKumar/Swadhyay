import math
import os
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx
import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

# Ensure Backend/ is on sys.path and dummy env vars exist before importing app
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))
os.environ.setdefault("CLERK_JWKS_URL", "https://example.clerk.accounts.dev/.well-known/jwks.json")

from app.api.middleware.clerk_auth import clerk_auth
from app.core.redis_client import set_redis_client
from app.database.mongodb.connection import db
from app.main import app


class FakeRedis:
    """Deterministic in-memory test double for Redis sliding-window Lua evaluation."""

    def __init__(self, initial_ms: int = 1_700_000_000_000):
        self.now_ms = initial_ms
        self.zsets: dict[str, list[tuple[int, str]]] = {}
        self.fail_with: Exception | None = None

    def advance_ms(self, delta_ms: int) -> None:
        self.now_ms += delta_ms

    async def ping(self) -> bool:
        if self.fail_with:
            raise self.fail_with
        return True

    async def eval(self, script: str, numkeys: int, key: str, unique_id: str, max_window_ms: int, *args):
        if self.fail_with:
            raise self.fail_with

        now_ms = self.now_ms
        max_window_ms = int(max_window_ms)
        entries = [
            (score, member)
            for score, member in self.zsets.get(key, [])
            if score > now_ms - max_window_ms
        ]

        i = 0
        while i < len(args):
            limit = int(args[i])
            window_ms = int(args[i + 1])
            window_start = now_ms - window_ms
            in_window = [score for score, _ in entries if score > window_start]
            if len(in_window) >= limit:
                oldest = min(in_window) if in_window else now_ms
                retry_after_ms = window_ms - (now_ms - oldest)
                retry_after = max(1, math.ceil(retry_after_ms / 1000))
                self.zsets[key] = entries
                return [0, retry_after, limit, window_ms // 1000]
            i += 2

        entries.append((now_ms, f"{now_ms}:{unique_id}"))
        self.zsets[key] = entries
        return [1, 0, 0, 0]


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def fake_redis():
    client = FakeRedis()
    set_redis_client(client)
    yield client
    set_redis_client(None)


@pytest.fixture
def mock_db():
    original_client = db.client
    mock_admin = SimpleNamespace(command=AsyncMock(return_value={"ok": 1}))
    db.client = SimpleNamespace(admin=mock_admin)
    yield db.client
    db.client = original_client


@pytest.fixture(autouse=True)
def clear_dependency_overrides():
    yield
    app.dependency_overrides.clear()


def _make_auth(sub: str = "user_1"):
    return SimpleNamespace(decoded={"sub": sub, "username": sub})


@pytest.mark.anyio
async def test_health_is_unauthenticated_and_ip_limited_to_60_per_min(fake_redis, mock_db):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app, client=("10.0.0.1", 12345)),
        base_url="http://test",
    ) as client:
        for _ in range(60):
            resp = await client.get("/health")
            assert resp.status_code == 200

        blocked = await client.get("/health")
        assert blocked.status_code == 429
        assert int(blocked.headers["Retry-After"]) >= 1

        # Forging X-Forwarded-For must NOT bypass the IP limit
        spoofed = await client.get("/health", headers={"X-Forwarded-For": "203.0.113.99"})
        assert spoofed.status_code == 429

        # Advancing 60 seconds restores capacity (rolling window)
        fake_redis.advance_ms(60_000)
        recovered = await client.get("/health")
        assert recovered.status_code == 200


@pytest.mark.anyio
async def test_all_non_health_routers_require_clerk_auth(fake_redis):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app, client=("10.0.0.2", 12345)),
        base_url="http://test",
    ) as client:
        for method, path in [
            ("GET", "/shloka/"),
            ("GET", "/shloka/hierarchy"),
            ("GET", "/shloka/random"),
            ("GET", "/progress/user_1"),
            ("GET", "/chat/sessions?user_id=user_1"),
            ("GET", "/voice/listen/123"),
        ]:
            resp = await client.request(method, path)
            assert resp.status_code in (401, 403), f"{method} {path} returned {resp.status_code}"


@pytest.mark.anyio
async def test_api_ip_limit_90_per_min_across_users(fake_redis):
    current_user = {"sub": "user_a"}
    app.dependency_overrides[clerk_auth] = lambda: _make_auth(current_user["sub"])

    with patch("app.api.shloka.get_shloka_hierarchy", new=AsyncMock(return_value=[])):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, client=("10.0.0.3", 12345)),
            base_url="http://test",
        ) as client:
            for i in range(90):
                # Rotate users every 30 requests so user limit (45/min) isn't hit first
                current_user["sub"] = f"user_{i // 30}"
                resp = await client.get("/shloka/hierarchy")
                assert resp.status_code == 200

            current_user["sub"] = "user_fresh"
            blocked = await client.get("/shloka/hierarchy")
            assert blocked.status_code == 429
            assert int(blocked.headers["Retry-After"]) >= 1


@pytest.mark.anyio
async def test_general_user_limit_45_per_min_and_clerk_cached_once(fake_redis):
    call_count = 0

    def _counting_clerk_auth():
        nonlocal call_count
        call_count += 1
        return _make_auth("user_general")

    app.dependency_overrides[clerk_auth] = _counting_clerk_auth

    with patch("app.api.chat.list_user_sessions", new=AsyncMock(return_value=[])):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, client=("10.0.0.4", 12345)),
            base_url="http://test",
        ) as client:
            for _ in range(45):
                resp = await client.get("/chat/sessions?user_id=user_general")
                assert resp.status_code == 200

            # Clerk auth dependency should only run once per request
            assert call_count == 45

            blocked = await client.get("/chat/sessions?user_id=user_general")
            assert blocked.status_code == 429
            assert int(blocked.headers["Retry-After"]) >= 1


@pytest.mark.anyio
async def test_route_template_keying_for_shloka_enrich(fake_redis):
    app.dependency_overrides[clerk_auth] = lambda: _make_auth("user_enrich")

    async def _fake_get_shloka(shloka_id: str, include_embedding: bool = False):
        return {
            "id": shloka_id,
            "added_by": "user_enrich",
            "text": {"sanskrit": "ॐ", "english": "Om"},
            "breakdown": [{"word": "ॐ", "meaning": "Om"}],
            "embedding": [0.1, 0.2],
        }

    with patch("app.api.shloka.get_shloka_by_id", side_effect=_fake_get_shloka):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, client=("10.0.0.5", 12345)),
            base_url="http://test",
        ) as client:
            # 5 requests across 5 DIFFERENT shloka_ids share the /shloka/{shloka_id}/enrich bucket
            for i in range(5):
                resp = await client.post(f"/shloka/shloka_{i}/enrich")
                assert resp.status_code == 200

            # 6th request with yet another shloka_id must be rate-limited
            blocked = await client.post("/shloka/shloka_999/enrich")
            assert blocked.status_code == 429
            assert int(blocked.headers["Retry-After"]) >= 1


@pytest.mark.anyio
async def test_costly_chat_query_limit_10_per_min(fake_redis):
    app.dependency_overrides[clerk_auth] = lambda: _make_auth("user_chat")

    with (
        patch("app.api.chat.get_chat_session", new=AsyncMock(return_value={"messages": [], "retrieved_documents": []})),
        patch("app.api.chat.should_retrieve_more_context", new=AsyncMock(return_value=False)),
        patch("app.api.chat.save_chat", new=AsyncMock(return_value=None)),
        patch("app.api.chat.get_chat_response", new=AsyncMock(return_value=("Namaste", "gemini"))),
    ):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, client=("10.0.0.6", 12345)),
            base_url="http://test",
        ) as client:
            payload = {"user_id": "user_chat", "session_id": "s1", "query": "Hello"}
            for _ in range(10):
                resp = await client.post("/chat/query", json=payload)
                assert resp.status_code == 200

            blocked = await client.post("/chat/query", json=payload)
            assert blocked.status_code == 429
            assert int(blocked.headers["Retry-After"]) >= 1


@pytest.mark.anyio
async def test_costly_shloka_add_limit_5_per_min(fake_redis):
    app.dependency_overrides[clerk_auth] = lambda: _make_auth("user_add")

    with (
        patch("app.api.shloka.generate_full_shloka_data", new=AsyncMock(return_value={
            "english_translation": "Om",
            "breakdown": [],
            "overall_meaning": "Om",
        })),
        patch("app.api.shloka.generate_embedding", new=AsyncMock(return_value=[0.1])),
        patch("app.api.shloka.create_shloka", new=AsyncMock(return_value="new_id")),
    ):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, client=("10.0.0.7", 12345)),
            base_url="http://test",
        ) as client:
            payload = {"source": "Gita", "chapter": 1, "verse": 1, "sanskrit": "धर्मक्षेत्रे"}
            for _ in range(5):
                resp = await client.post("/shloka/add", json=payload)
                assert resp.status_code == 200

            blocked = await client.post("/shloka/add", json=payload)
            assert blocked.status_code == 429
            assert int(blocked.headers["Retry-After"]) >= 1


@pytest.mark.anyio
async def test_redis_outage_fails_open_on_general_routes_and_503_on_costly_routes(mock_db):
    failing_redis = FakeRedis()
    failing_redis.fail_with = RedisConnectionError("Redis down")
    set_redis_client(failing_redis)
    app.dependency_overrides[clerk_auth] = lambda: _make_auth("user_outage")

    try:
        with patch("app.api.shloka.get_shloka_hierarchy", new=AsyncMock(return_value=[])):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app, client=("10.0.0.8", 12345)),
                base_url="http://test",
            ) as client:
                # Health and ordinary routes fail open
                health_resp = await client.get("/health")
                assert health_resp.status_code == 200

                hierarchy_resp = await client.get("/shloka/hierarchy")
                assert hierarchy_resp.status_code == 200

                # Costly routes fail closed with 503
                chat_resp = await client.post(
                    "/chat/query",
                    json={"user_id": "user_outage", "session_id": "s1", "query": "Hi"},
                )
                assert chat_resp.status_code == 503

                add_resp = await client.post(
                    "/shloka/add",
                    json={"source": "Gita", "chapter": 1, "verse": 1, "sanskrit": "ॐ"},
                )
                assert add_resp.status_code == 503

                enrich_resp = await client.post("/shloka/abc/enrich")
                assert enrich_resp.status_code == 503

                listen_resp = await client.get("/voice/listen/abc")
                assert listen_resp.status_code == 503
    finally:
        set_redis_client(None)

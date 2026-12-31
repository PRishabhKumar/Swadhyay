import os
from typing import Iterable, Tuple

from fastapi import Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.api.middleware.clerk_auth import clerk_auth
from app.utils.rate_limiter import RedisSlidingWindowRateLimiter


def _env_flag(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


_FAIL_CLOSED_GENERAL = _env_flag("RATE_LIMIT_FAIL_CLOSED_GENERAL", default=False)

_health_ip_limiter = RedisSlidingWindowRateLimiter(
    limits=[(60, 60)],
    action_name="health check",
    key_prefix="rl:ip:health",
    fail_closed=False,
)

_api_ip_limiter = RedisSlidingWindowRateLimiter(
    limits=[(90, 60)],
    action_name="API requests",
    key_prefix="rl:ip:api",
    fail_closed=False,
)

_general_user_limiter = RedisSlidingWindowRateLimiter(
    limits=[(45, 60), (450, 3600)],
    action_name="API requests",
    key_prefix="rl:user:general",
    fail_closed=_FAIL_CLOSED_GENERAL,
)


class IPRateLimitMiddleware:
    """Layer 1 pure-ASGI middleware enforcing per-IP rate limits before routing/auth."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        method = scope.get("method", "").upper()
        if method == "OPTIONS":
            await self.app(scope, receive, send)
            return

        # Use only the client IP populated by ASGI / trusted proxy configuration;
        # never trust arbitrary X-Forwarded-For headers directly from callers.
        client = scope.get("client")
        client_ip = client[0] if client and client[0] else "unknown"

        path = scope.get("path", "")
        limiter = _health_ip_limiter if path == "/health" else _api_ip_limiter
        # check if the request is within the limits or not
        result = await limiter.evaluate(client_ip)
        # if it is not allowed, then we return a 429 - Too many requests error code
        if not result.allowed:
            response = JSONResponse(
                status_code=429,
                content={"detail": result.detail},
                headers={"Retry-After": str(result.retry_after)},
            )
            await response(scope, receive, send)
            return

        await self.app(scope, receive, send)


async def require_authenticated_user(auth_data=Depends(clerk_auth)):
    """Layer 2 shared router dependency: validate Clerk JWT and enforce general user limits."""
    user_id = None
    if auth_data and getattr(auth_data, "decoded", None):
        user_id = auth_data.decoded.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid authentication token")

    await _general_user_limiter.check(user_id)
    return auth_data


def rate_limit_route(
    limits: Iterable[Tuple[int, int]],
    action_name: str,
    fail_closed: bool = True,
):
    """Layer 3 route-level dependency factory for stricter per-user, per-route-template limits."""
    limiter = RedisSlidingWindowRateLimiter(
        limits=limits,
        action_name=action_name,
        key_prefix="rl:route",
        fail_closed=fail_closed,
    )

    async def _route_rate_limit(
        request: Request,
        auth_data=Depends(clerk_auth),
    ) -> None:
        user_id = None
        if auth_data and getattr(auth_data, "decoded", None):
            user_id = auth_data.decoded.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid authentication token")

        route = request.scope.get("route")
        route_template = getattr(route, "path", None) or request.url.path
        key = f"{user_id}:{request.method}:{route_template}"
        await limiter.check(key)

    return _route_rate_limit

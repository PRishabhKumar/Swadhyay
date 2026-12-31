import logging
import math
import uuid
from dataclasses import dataclass
from typing import Iterable, List, Optional, Tuple

from fastapi import HTTPException
from redis.exceptions import RedisError

from app.core.redis_client import get_redis_client

logger = logging.getLogger(__name__)

# Atomic sliding-window check and record script.
# KEYS[1]: sorted-set key
# ARGV[1]: unique member suffix
# ARGV[2]: max window in milliseconds (for pruning + key TTL)
# ARGV[3..]: pairs of (max_requests, window_ms)
SLIDING_WINDOW_LUA = """
local key = KEYS[1]
local unique_id = ARGV[1]
local max_window_ms = tonumber(ARGV[2])

local t = redis.call('TIME')
local now_ms = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)

redis.call('ZREMRANGEBYSCORE', key, '-inf', now_ms - max_window_ms)

local i = 3
while i <= #ARGV do
    local limit = tonumber(ARGV[i])
    local window_ms = tonumber(ARGV[i + 1])
    local window_start = now_ms - window_ms
    local count = redis.call('ZCOUNT', key, '(' .. tostring(window_start), '+inf')
    if count >= limit then
        local oldest = redis.call('ZRANGEBYSCORE', key, '(' .. tostring(window_start), '+inf', 'WITHSCORES', 'LIMIT', 0, 1)
        local retry_after_ms = window_ms
        if oldest[2] ~= nil then
            retry_after_ms = window_ms - (now_ms - tonumber(oldest[2]))
        end
        local retry_after = math.max(1, math.ceil(retry_after_ms / 1000))
        return {0, retry_after, limit, math.floor(window_ms / 1000)}
    end
    i = i + 2
end

redis.call('ZADD', key, now_ms, tostring(now_ms) .. ':' .. unique_id)
redis.call('PEXPIRE', key, max_window_ms)
return {1, 0, 0, 0}
"""


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    retry_after: int = 0
    detail: Optional[str] = None


class RedisSlidingWindowRateLimiter:
    """Redis-backed atomic sliding-window rate limiter supporting multiple time windows."""

    def __init__(
        self,
        limits: Iterable[Tuple[int, int]],
        action_name: str = "request",
        key_prefix: str = "rl",
        fail_closed: bool = False,
    ):
        self.limits: List[Tuple[int, int]] = []
        for max_requests, window_seconds in limits:
            if max_requests <= 0 or window_seconds <= 0:
                raise ValueError("Rate limit counts and windows must be positive integers.")
            self.limits.append((int(max_requests), int(window_seconds)))

        if not self.limits:
            raise ValueError("At least one (max_requests, window_seconds) limit is required.")

        self.action_name = action_name
        self.key_prefix = key_prefix
        self.fail_closed = fail_closed
        self._max_window_ms = max(w for _, w in self.limits) * 1000
        self._eval_args: List[int] = []
        for max_requests, window_seconds in self.limits:
            self._eval_args.append(max_requests)
            self._eval_args.append(window_seconds * 1000)

    def _build_key(self, key: str) -> str:
        return f"{self.key_prefix}:{key}"

    async def evaluate(self, key: str) -> RateLimitResult:
        """Evaluate rate limit for `key` without raising on 429; raises 503 if fail_closed and Redis fails."""
        client = get_redis_client()
        if client is None:
            if self.fail_closed:
                logger.error("Redis unavailable for fail-closed rate limiter (%s).", self.action_name)
                raise HTTPException(
                    status_code=503,
                    detail=f"Rate limiting service is temporarily unavailable for {self.action_name}.",
                )
            logger.warning("Redis unavailable; allowing %s without rate limit.", self.action_name)
            return RateLimitResult(allowed=True)

        redis_key = self._build_key(key)
        unique_id = uuid.uuid4().hex
        try:
            result = await client.eval(
                SLIDING_WINDOW_LUA,
                1,
                redis_key,
                unique_id,
                self._max_window_ms,
                *self._eval_args,
            )
        except (RedisError, OSError, TimeoutError) as exc:
            if self.fail_closed:
                logger.error("Redis error in fail-closed rate limiter (%s): %s", self.action_name, exc)
                raise HTTPException(
                    status_code=503,
                    detail=f"Rate limiting service is temporarily unavailable for {self.action_name}.",
                ) from exc
            logger.warning("Redis error (%s); failing open for %s.", exc, self.action_name)
            return RateLimitResult(allowed=True)

        allowed = int(result[0]) == 1
        if allowed:
            return RateLimitResult(allowed=True)

        retry_after = max(1, int(math.ceil(float(result[1]))))
        exceeded_limit = int(result[2])
        exceeded_window = int(result[3])
        detail = (
            f"Rate limit exceeded for {self.action_name}. "
            f"Maximum {exceeded_limit} requests per {exceeded_window}s allowed."
        )
        return RateLimitResult(allowed=False, retry_after=retry_after, detail=detail)

    async def check(self, key: str) -> None:
        """Record a request for `key` or raise HTTP 429 (or 503 if fail_closed and Redis is down)."""
        result = await self.evaluate(key)
        if not result.allowed:
            raise HTTPException(
                status_code=429,
                detail=result.detail,
                headers={"Retry-After": str(result.retry_after)},
            )


# Backwards-compatible alias if any external script imports SlidingWindowRateLimiter
SlidingWindowRateLimiter = RedisSlidingWindowRateLimiter

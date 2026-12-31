import logging
import os
from typing import Optional

import redis.asyncio as aioredis

logger = logging.getLogger(__name__)

_redis_client: Optional[aioredis.Redis] = None


async def init_redis() -> Optional[aioredis.Redis]:
    """Initialize the shared async Redis client from REDIS_URL."""
    global _redis_client

    redis_url = os.getenv("REDIS_URL")
    if not redis_url:
        logger.warning("REDIS_URL is not set; Redis-backed rate limiting is unavailable.")
        _redis_client = None
        return None

    client = aioredis.from_url(
        redis_url,
        encoding="utf-8",
        decode_responses=True,
        socket_connect_timeout=2.0,
        socket_timeout=2.0,
    )
    try:
        await client.ping()
        _redis_client = client
        logger.info("Connected successfully to Redis.")
    except Exception as exc:
        logger.warning("Redis is unreachable during startup: %s", exc)
        # Keep the client so transient outages can recover once Redis comes back.
        _redis_client = client

    return _redis_client


async def close_redis() -> None:
    """Close the shared async Redis client."""
    global _redis_client
    if _redis_client is not None:
        try:
            await _redis_client.aclose()
        except Exception as exc:
            logger.warning("Error while closing Redis client: %s", exc)
        finally:
            _redis_client = None
            logger.info("Redis connection terminated.")


def get_redis_client() -> Optional[aioredis.Redis]:
    """Return the active async Redis client, or None if unconfigured."""
    return _redis_client


def set_redis_client(client: Optional[aioredis.Redis]) -> None:
    """Override the shared Redis client (primarily for tests)."""
    global _redis_client
    _redis_client = client

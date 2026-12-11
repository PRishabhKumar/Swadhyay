import asyncio
import math
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Iterable, Tuple

from fastapi import HTTPException


class SlidingWindowRateLimiter:
    """In-memory per-key sliding-window rate limiter supporting multiple time windows."""

    def __init__(self, limits: Iterable[Tuple[int, int]], action_name: str = "request"):
        """
        Args:
            limits: Iterable of (max_requests, window_seconds) tuples.
            action_name: Human-readable action name for error messages.
        """
        self.limits = list(limits)
        self.action_name = action_name
        self._max_window = max((w for _, w in self.limits), default=60)
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = asyncio.Lock()

    async def check(self, key: str) -> None:
        """Record a request for `key` or raise HTTP 429 if any window limit is exceeded."""
        now = time.monotonic()
        async with self._lock:
            timestamps = self._hits[key]
            cutoff = now - self._max_window
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            for max_requests, window_seconds in self.limits:
                window_start = now - window_seconds
                count_in_window = sum(1 for ts in timestamps if ts > window_start)
                if count_in_window >= max_requests:
                    oldest_in_window = next(
                        (ts for ts in timestamps if ts > window_start), now
                    )
                    retry_after = max(1, math.ceil(window_seconds - (now - oldest_in_window)))
                    raise HTTPException(
                        status_code=429,
                        detail=(
                            f"Rate limit exceeded for {self.action_name}. "
                            f"Maximum {max_requests} requests per {window_seconds}s allowed."
                        ),
                        headers={"Retry-After": str(retry_after)},
                    )

            timestamps.append(now)

    def reset(self) -> None:
        """Clear all tracked timestamps (useful for tests)."""
        self._hits.clear()

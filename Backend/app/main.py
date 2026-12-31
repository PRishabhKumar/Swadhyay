from contextlib import asynccontextmanager
import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.core.redis_client import close_redis, init_redis
from app.database.mongodb.connection import connect_to_db, close_connection, db
from app.api.middleware.rate_limit import IPRateLimitMiddleware
from app.api.shloka import router as shloka_router
from app.api.user_progress import router as progress_router
from app.api.chat import router as chat_router
from app.api.voice import router as voice_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_db()
    await init_redis()
    try:
        yield
    finally:
        await close_redis()
        await close_connection()


app = FastAPI(lifespan=lifespan)

DEFAULT_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,https://swadhyay-gamma.vercel.app/"
allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS).split(",")
    if origin.strip()
]

app.add_middleware(IPRateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/health", tags=["Health"])
async def health_check():
    if db.client is None:
        raise HTTPException(status_code=503, detail="Database is not initialized")
    try:
        await db.client.admin.command("ping")
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Database is unreachable") from exc
    return {"status": "ok", "database": "connected"}


# add the routers
app.include_router(shloka_router)
app.include_router(progress_router)
app.include_router(chat_router)
app.include_router(voice_router)

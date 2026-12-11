import logging
import os

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

# load env variables
load_dotenv()

logger = logging.getLogger(__name__)


class Database:
    client: AsyncIOMotorClient = None
    db_name: str = os.getenv("DB_NAME", "Swadhyay")


db = Database()


async def connect_to_db():
    mongo_url = os.getenv("MONGODB_URL")
    if not mongo_url:
        logger.error("MONGODB_URL environment variable is not set.")
        raise RuntimeError("MONGODB_URL environment variable is required to start the application.")

    try:
        db.client = AsyncIOMotorClient(mongo_url)
        await db.client.admin.command("ping")
        logger.info("Connected successfully to MongoDB.")
    except Exception as exc:
        logger.exception("Failed to connect to MongoDB during startup.")
        if db.client is not None:
            db.client.close()
            db.client = None
        raise ConnectionError("Failed to connect to MongoDB.") from exc


async def close_connection():
    if db.client:
        db.client.close()
        db.client = None
        logger.info("MongoDB connection terminated.")


def get_db():
    if db.client is None:
        raise ConnectionError("DB was not initialized. Try to run connect() first")
    return db.client[db.db_name]


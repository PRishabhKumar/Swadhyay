from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv

# load env variables

load_dotenv()

class Database:
    client : AsyncIOMotorClient = None
    db_name : str = os.getenv("DB_NAME", "Swadhyay")

db = Database()

async def connect_to_db():
    mongo_url = os.getenv("MONGODB_URL")
    if not mongo_url:
        print("MONGO_URL was not found...")
        return
    
    try:
        db.client = AsyncIOMotorClient(mongo_url)
        await db.client.admin.command("ping")
        print("Connected successfully to the DB....")
    except Exception as e:
        print(f"This error occured in connecting to the DB : {e}")
        
async def close_connection():
    if db.client:
        db.client.close()
        print("Connection with DB was terminated.....")
        
def get_db():
    if db.client is None:
        raise ConnectionError("DB was not initialized. Try to run connect() first")
    return db.client[db.db_name]


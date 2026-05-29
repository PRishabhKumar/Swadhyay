import asyncio
import os
import sys

# Add the parent directory (Backend) to sys.path so we can import 'app'
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database.mongodb.connection import connect_to_db, close_connection, get_db

async def add_added_by():
    print("Connecting to MongoDB database...")
    await connect_to_db()
    db = get_db()
    
    # Target value requested by the user
    target_user = "user_3BNWbZYxWSRiPDiPt4C0lxHosGj"
    
    # Query for all shlokas where the 'added_by' field is not present
    query = {"added_by": {"$exists": False}}
    update_data = {"$set": {"added_by": target_user}}
    
    # Count the matches
    count = await db["shlokas"].count_documents(query)
    print(f"Found {count} shloka document(s) missing the 'added_by' field.")
    
    if count > 0:
        print(f"Updating documents to added_by='{target_user}'...")
        result = await db["shlokas"].update_many(query, update_data)
        print(f"Update completed: successfully updated {result.modified_count} shloka(s).")
    else:
        print("All shlokas already have the 'added_by' field populated.")
        
    await close_connection()
    print("Database connection closed. Migration finished.")

if __name__ == "__main__":
    asyncio.run(add_added_by())

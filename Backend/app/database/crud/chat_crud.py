from app.database.models.chat import ChatHistory, ChatMessage
from app.database.mongodb.connection import get_db
from datetime import datetime, timezone

async def get_chat_history(user_id : str, session_id : str):
    db = get_db()
    history = await db["chat_history"].find_one({"user_id" : user_id, "session_id" : session_id})
    return history.get("messages", []) if history else []

async def save_chat(user_id : str, session_id : str, role : str, content : str, referenced_shlokas : list = None):
    db = get_db()
    new_chat_message = {
        "role" : role,
        "content": content,
        "referenced_shlokas" : referenced_shlokas,
        "timestamp" : datetime.now(timezone.utc)
    }
    await db["chat_history"].update_one(
        {"user_id" : user_id, "session_id" : session_id},
        {
            
            "$push":{"messages" : new_chat_message}, # add the new message
            "$set":{"updated_at" : datetime.now(timezone.utc)} # set the updation time
        },
        upsert=True
    )

async def list_user_sessions(user_id : str):
    db = get_db()
    return await db["chat_history"].find({"user_id" : user_id}, {"messages" : 0, "_id": 0}).to_list(length=50)


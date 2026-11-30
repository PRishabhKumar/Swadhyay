from app.database.mongodb.connection import get_db
from datetime import datetime, timezone


async def get_chat_history(user_id : str, session_id : str):
    db = get_db()
    history = await db["chat_history"].find_one({"user_id" : user_id, "session_id" : session_id})
    return history.get("messages", []) if history else []


async def get_chat_session(user_id: str, session_id: str):
    db = get_db()
    session = await db["chat_history"].find_one(
        {"user_id": user_id, "session_id": session_id},
        {"_id": 0},
    )
    return session or {"messages": [], "retrieved_documents": []}


async def save_chat(
    user_id: str,
    session_id: str,
    role: str,
    content: str,
    referenced_shlokas: list = None,
    title: str = None,
):
    db = get_db()
    now = datetime.now(timezone.utc)
    new_chat_message = {
        "role" : role,
        "content": content,
        "referenced_shlokas" : referenced_shlokas,
        "timestamp" : now
    }
    update = {
        "$push": {"messages": new_chat_message},
        "$set": {"updated_at": now},
        "$setOnInsert": {
            "user_id": user_id,
            "session_id": session_id,
            "created_at": now,
            "retrieved_documents": [],
        },
    }
    if title:
        update["$setOnInsert"]["title"] = title[:80]

    await db["chat_history"].update_one(
        {"user_id" : user_id, "session_id" : session_id},
        update,
        upsert=True
    )


async def save_retrieved_documents(user_id: str, session_id: str, documents: list):
    db = get_db()
    await db["chat_history"].update_one(
        {"user_id": user_id, "session_id": session_id},
        {
            "$set": {
                "retrieved_documents": documents,
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )


async def list_user_sessions(user_id : str):
    db = get_db()
    cursor = db["chat_history"].find(
        {"user_id" : user_id},
        {"messages" : 0, "retrieved_documents": 0, "_id": 0},
    ).sort("updated_at", -1)
    return await cursor.to_list(length=50)


async def delete_chat_session(user_id: str, session_id: str) -> bool:
    db = get_db()
    result = await db["chat_history"].delete_one({"user_id": user_id, "session_id": session_id})
    return result.deleted_count > 0


async def rename_chat_session(user_id: str, session_id: str, new_title: str) -> bool:
    db = get_db()
    now = datetime.now(timezone.utc)
    result = await db["chat_history"].update_one(
        {"user_id": user_id, "session_id": session_id},
        {
            "$set": {
                "title": new_title[:80],
                "updated_at": now,
            }
        },
    )
    return result.matched_count > 0



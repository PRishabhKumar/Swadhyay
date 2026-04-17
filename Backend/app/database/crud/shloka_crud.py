from app.database.mongodb.connection import get_db
from typing import List, Optional
from bson import ObjectId, errors

# function to get shlokas (20 using pagination)

async def get_shlokas(skip : int = 0, limit : int = 20):
    db = get_db()
    cursor = db["shlokas"].find({}, {"breakdown" : 0}).skip(skip).limit(limit)
    shlokas = await cursor.to_list(length = limit)
    # Convert ObjectId to string for JSON serialization
    for s in shlokas:
        s["id"] = str(s.pop("_id"))
    return shlokas

# function to retrive a shloka by id

async def get_shloka_by_id(id : str):
    # here we are fetching the complete details including the breakdown
    db = get_db()
    try:
        shloka = await db["shlokas"].find_one({"_id" : ObjectId(id)})
        if shloka:
            shloka["id"] = str(shloka.pop("_id"))
        return shloka
    except (errors.InvalidId, TypeError):
        return None

# function to add a shloka

async def create_shloka(data : dict):
    # this inserts a new shloka doc into the db
    db = get_db()
    result = await db["shlokas"].insert_one(data)
    return str(result.inserted_id)

# function to update a shloka

async def update_shloka(id : str, data : dict):
    # this updates an existing shloka doc in the db
    db = get_db()
    try:
        result = await db["shlokas"].update_one({"_id" : ObjectId(id)}, {"$set" : data})
        return result.modified_count > 0
    except (errors.InvalidId, TypeError):
        return False

# function to delete a shloka

async def delete_shloka(id : str):
    # this deletes a shloka doc from the db
    db = get_db()
    try:
        result = await db["shlokas"].delete_one({"_id" : ObjectId(id)})
        return result.deleted_count > 0
    except (errors.InvalidId, TypeError):
        return False
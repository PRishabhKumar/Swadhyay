from app.database.mongodb.connection import get_db
from typing import List, Optional
from bson import ObjectId, errors

# function to get shlokas (20 using pagination)

PUBLIC_SHLOKA_PROJECTION = {"embedding": 0}


async def get_shlokas(skip : int = 0, limit : int = 20, include_breakdown : bool = False):
    db = get_db()
    
    # Define projection based on include_breakdown
    projection = dict(PUBLIC_SHLOKA_PROJECTION)
    if not include_breakdown:
        projection["breakdown"] = 0
        
    cursor = db["shlokas"].find({}, projection).sort("_id", 1).skip(skip).limit(limit)
    shlokas = await cursor.to_list(length = limit)
    # Convert ObjectId to string for JSON serialization
    for s in shlokas:
        s["id"] = str(s["_id"])
        del s["_id"]
    return shlokas

# function to find shlokas from the DB based on source

async def source_search(name : str = None, skip : int = 0, limit : int = 20):
    if not name:
        return []
    db = get_db()
    query = {"source" : {"$regex" : f"{name}", "$options": "i"}} # Relaxed regex to match anywhere in source name
    cursor = db["shlokas"].find(query, dict(PUBLIC_SHLOKA_PROJECTION)).sort("_id", 1).skip(skip).limit(limit)
    shlokas = await cursor.to_list(length=limit)
    for s in shlokas:
        s["id"] = str(s["_id"])
        del s["_id"]
    return shlokas

# function to browse shlokas by source and chapter
async def get_verses_by_chapter(source: str, chapter: int, skip: int = 0, limit: int = 20):
    db = get_db()
    query = {"source": source, "chapter": chapter}
    # Sort by insertion order (_id: 1) to ensure consistent pagination and sequential reading
    cursor = db["shlokas"].find(query, dict(PUBLIC_SHLOKA_PROJECTION)).sort("_id", 1).skip(skip).limit(limit)
    shlokas = await cursor.to_list(length=limit)
    for s in shlokas:
        s["id"] = str(s["_id"])
        del s["_id"]
    return shlokas

# function to get a random shloka from the DB for the shloka of the day

async def get_random():
    db = get_db()
    cursor = db["shlokas"].aggregate([
        {"$sample" : {"size" : 1}},
        {"$project": dict(PUBLIC_SHLOKA_PROJECTION)},
    ])
    shlokas = await cursor.to_list(length=1)
    if shlokas:
        shloka = shlokas[0]
        shloka["id"] = str(shloka["_id"])
        del shloka["_id"] # remove this from the response to prevent JSON parsing errors
        return shloka
    return None

# function to get hierarchy of scriptures and chapters
async def get_shloka_hierarchy():
    db = get_db()
    pipeline = [
        {
            "$group": {
                "_id": "$source",
                "chapters": {"$addToSet": "$chapter"},
                "totalVerses": {"$sum": 1}
            }
        }
    ]
    cursor = db["shlokas"].aggregate(pipeline)
    results = await cursor.to_list(length=100)
    
    # Process and sort in Python for compatibility
    hierarchy = []
    for item in results:
        hierarchy.append({
            "source": item["_id"],
            "chapters": sorted(item["chapters"]),
            "totalVerses": item["totalVerses"]
        })
    
    # Sort by source name alphabetically
    return sorted(hierarchy, key=lambda x: x["source"])

# function to retrive a shloka by id

async def get_shloka_by_id(id : str, include_embedding: bool = False):
    # here we are fetching the complete details including the breakdown
    db = get_db()
    projection = None if include_embedding else dict(PUBLIC_SHLOKA_PROJECTION)
    try:
        shloka = await db["shlokas"].find_one({"_id" : ObjectId(id)}, projection)
        if shloka:
            shloka["id"] = str(shloka["_id"])
            del shloka["_id"]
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

# function to update a shloka audio_url

async def update_shloka_audio_url(id: str, url: str):
    db = get_db()
    try:
        result = await db["shlokas"].update_one({"_id" : ObjectId(id)}, {"$set" : {"audio_url": url}})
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

from app.database.mongodb.connection import get_db
from datetime import datetime, timezone
from typing import List
from bson import ObjectId, errors


async def get_user_progress(user_id : str):
    # get all progress records for the user
    db = get_db()
    cursor = db["user_progress"].find({"user_id" : user_id})
    records = await cursor.to_list(length=100)
    # Convert ObjectId to string for JSON serialization
    for r in records:
        r["id"] = str(r.pop("_id"))
    return records

async def update_progress(user_id : str, shloka_id : str, part_index : int, accuracy : int):
    # this function updates the number of attempts and records the best accuracy till now for a part of some shloka
    db = get_db()
    
    # 🔍 PRE-FETCH: Get total parts count from shlokas collection (for mastery logic)
    total_parts = 0
    try:
        shloka_doc = await db["shlokas"].find_one({"_id": ObjectId(shloka_id)})
        if shloka_doc:
            total_parts = len(shloka_doc.get("breakdown", []))
    except (errors.InvalidId, TypeError):
        pass

    query = {"user_id" : user_id, "shloka_id" : shloka_id}
    # check if this shloka was started or not
    record = await db["user_progress"].find_one(query)

    if record:
        exists = any(p["part_index"] == part_index for p in record.get("parts_completed", []))
        
        # if the part of the shloka exists, then update the attemtps and accuracy
        if exists : 
            await db["user_progress"].update_one(
                {**query, "parts_completed.part_index" : part_index},
                {
                    "$set":{"parts_completed.$.last_practiced" : datetime.now(timezone.utc)},
                    "$max":{"parts_completed.$.best_accuracy" : accuracy},
                    "$inc":{"parts_completed.$.attempts" : 1}
                }
            )
        else:
            # if this is a new part, then add it to the DB
            await db["user_progress"].update_one(
                query,
                {
                    "$push" : {
                        "parts_completed" : {
                            "part_index" : part_index,
                            "best_accuracy" : accuracy,
                            "attempts" : 1,
                            "last_practiced" : datetime.now(timezone.utc)
                        }
                    }
                }
            )
        
        # 🔗 Recalculate Mastery Logic (85% rule)
        updated_record = await db["user_progress"].find_one(query)
        if updated_record:
            parts = updated_record.get("parts_completed", [])
            # A shloka is fully learned ONLY if ALL parts are completed AND >= 85%
            all_parts_attempted = len(parts) >= total_parts if total_parts > 0 else False
            all_passed = all_parts_attempted and all(p.get("best_accuracy", 0) >= 85 for p in parts)
            
            mastery = "Beginner"
            if all_passed:
                mastery = "Mastered"
            elif any(p.get("best_accuracy", 0) >= 85 for p in parts) or len(parts) > 0:
                mastery = "Intermediate" if any(p.get("best_accuracy", 0) >= 50 for p in parts) else "Beginner"
                
            await db["user_progress"].update_one(
                query,
                {"$set": {"is_fully_learned": all_passed, "mastery_level": mastery}}
            )

    # if the user starts a new shloka then create a new progress doc for this shloka
    else:
        all_passed = (total_parts == 1 and accuracy >= 85)
        mastery = "Mastered" if all_passed else ("Intermediate" if accuracy >= 50 else "Beginner")

        new_progress_doc = {
            "user_id" : user_id,
            "shloka_id" : shloka_id,
            "parts_completed" : [{
                "part_index" : part_index,
                "best_accuracy" : accuracy,
                "attempts" : 1,
                "last_practiced" : datetime.now(timezone.utc)
            }],
            "is_fully_learned" : all_passed,
            "mastery_level": mastery
        }
        await db["user_progress"].insert_one(new_progress_doc)
    
# function to get the mastery stats (aggregated)

async def get_mastery_stats(user_id : str):
    # this represents the overall mastery count of the user
    db = get_db()
    pipeline = [
        {"$match" : {"user_id" : user_id}},
        {"$group" : {
            "_id" : "$mastery_level",
            "count" : {"$sum" : 1}
        }}
    ]
    return await db["user_progress"].aggregate(pipeline).to_list(length=10)

from app.database.mongodb.connection import get_db
from datetime import datetime, timezone


MASTERY_ACCURACY_THRESHOLD = 85


def get_best_recitation_accuracy(record: dict) -> int:
    """Return a shloka's best known whole-recitation score.

    Older progress documents only stored the score inside parts_completed. The
    fallback keeps those records useful without requiring a database migration.
    """
    accuracies = []
    if isinstance(record.get("best_accuracy"), (int, float)):
        accuracies.append(record["best_accuracy"])

    accuracies.extend(
        part["best_accuracy"]
        for part in record.get("parts_completed", [])
        if isinstance(part.get("best_accuracy"), (int, float))
    )
    return int(max(accuracies, default=0))


def get_mastery_fields(record: dict) -> dict:
    best_accuracy = get_best_recitation_accuracy(record)
    is_mastered = best_accuracy >= MASTERY_ACCURACY_THRESHOLD

    if is_mastered:
        mastery_level = "Mastered"
    elif best_accuracy >= 50:
        mastery_level = "Intermediate"
    else:
        mastery_level = "Beginner"

    return {
        "best_accuracy": best_accuracy,
        "is_fully_learned": is_mastered,
        "mastery_level": mastery_level,
    }


async def get_user_progress(user_id : str):
    # get all progress records for the user
    db = get_db()
    cursor = db["user_progress"].find({"user_id" : user_id})
    records = await cursor.to_list(length=100)
    # Normalize legacy records in the response so an existing high-accuracy
    # recitation is immediately reflected in dashboard statistics.
    for r in records:
        r.update(get_mastery_fields(r))
        r["id"] = str(r.pop("_id"))
    return records

async def update_progress(user_id : str, shloka_id : str, part_index : int, accuracy : int):
    # Keep per-part history for compatibility, while also storing the score at
    # shloka level because the assessment endpoint evaluates a full recitation.
    db = get_db()
    practiced_at = datetime.now(timezone.utc)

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
                    "$set": {
                        "parts_completed.$.last_practiced": practiced_at,
                        "last_practiced": practiced_at,
                    },
                    "$max": {
                        "parts_completed.$.best_accuracy": accuracy,
                        "best_accuracy": accuracy,
                    },
                    "$inc": {
                        "parts_completed.$.attempts": 1,
                        "attempts": 1,
                    },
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
                            "last_practiced" : practiced_at
                        }
                    },
                    "$set": {"last_practiced": practiced_at},
                    "$max": {"best_accuracy": accuracy},
                    "$inc": {"attempts": 1},
                }
            )
        
        # Recalculate from the best whole-recitation score. A mastered shloka
        # therefore cannot also be classified as currently practicing.
        updated_record = await db["user_progress"].find_one(query)
        if updated_record:
            await db["user_progress"].update_one(
                query,
                {"$set": get_mastery_fields(updated_record)}
            )

    # if the user starts a new shloka then create a new progress doc for this shloka
    else:
        new_progress_doc = {
            "user_id" : user_id,
            "shloka_id" : shloka_id,
            "parts_completed" : [{
                "part_index" : part_index,
                "best_accuracy" : accuracy,
                "attempts" : 1,
                "last_practiced" : practiced_at
            }],
            "best_accuracy": accuracy,
            "attempts": 1,
            "last_practiced": practiced_at,
        }
        new_progress_doc.update(get_mastery_fields(new_progress_doc))
        await db["user_progress"].insert_one(new_progress_doc)
    
# function to get the mastery stats (aggregated)

async def get_mastery_stats(user_id : str):
    records = await get_user_progress(user_id)
    counts = {}
    for record in records:
        level = record["mastery_level"]
        counts[level] = counts.get(level, 0) + 1
    return [{"_id": level, "count": count} for level, count in counts.items()]

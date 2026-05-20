import asyncio
import json
import os
from app.database.mongodb.connection import connect_to_db, close_connection, get_db

async def fix_gita_chapters():
    await connect_to_db()
    db = get_db()
    
    print("Fetching Bhagavad Gita shlokas from MongoDB...")
    # Fetch all shlokas for Bhagavad Gita sorted by insertion order (_id: 1)
    cursor = db["shlokas"].find({"source": "shrImadbhagavadgItA"}).sort("_id", 1)
    shlokas = await cursor.to_list(length=1000)
    
    print(f"Total Gita shlokas retrieved: {len(shlokas)}")
    
    current_chapter = 1
    first_chapter_seen = False
    updated_count = 0
    prev_verse_num = 0
    
    for shloka in shlokas:
        verse_num = shloka.get("verse")
        sanskrit_text = shloka.get("text", {}).get("sanskrit", "")
        
        target_verse = verse_num
        if "ॐ तत्सदिति" in sanskrit_text:
            # Colophon verse -> assign prev_verse_num + 1
            target_verse = prev_verse_num + 1
        else:
            # Check if we have reached the first verse of a chapter excluding the colophon of the previous chapter
            if verse_num == 1:
                if not first_chapter_seen:
                    first_chapter_seen = True  # Ch 1 Verse 1
                else:
                    current_chapter += 1  # Ch 2 Verse 1 or later
                    print(f"--> Moving to Adhyaya {current_chapter} at verse {verse_num}...")
            prev_verse_num = verse_num
        
        # Update DB if either the chapter or verse is incorrect
        update_fields = {}
        if shloka.get("chapter") != current_chapter:
            update_fields["chapter"] = current_chapter
        if shloka.get("verse") != target_verse:
            update_fields["verse"] = target_verse
            
        if update_fields:
            await db["shlokas"].update_one(
                {"_id": shloka["_id"]},
                {"$set": update_fields}
            )
            updated_count += 1
            
    print(f"\nCompleted updating MongoDB! Total documents modified: {updated_count}")
    print(f"Final Adhyaya count reached: {current_chapter}")
    
    # Updating the JSON data file to prevent errors in case of re-building the DB
    json_path = os.path.join("data", "processed", "Bhagwad Gita.json")
    if os.path.exists(json_path):
        print(f"\nUpdating local JSON file: {json_path}")
        with open(json_path, "r", encoding="utf-8") as f:
            json_data = json.load(f)
            
        json_chapter = 1
        json_first_seen = False
        json_updated = 0
        json_prev_verse = 0
        
        for item in json_data:
            v_num = item.get("verse")
            s_text = item.get("text", {}).get("sanskrit", "")
            
            target_v = v_num
            if "ॐ तत्सदिति" in s_text:
                target_v = json_prev_verse + 1
            else:
                if v_num == 1:
                    if not json_first_seen:
                        json_first_seen = True
                    else:
                        json_chapter += 1
                json_prev_verse = v_num
                    
            changed = False
            if item.get("chapter") != json_chapter:
                item["chapter"] = json_chapter
                changed = True
            if item.get("verse") != target_v:
                item["verse"] = target_v
                changed = True
                
            if changed:
                json_updated += 1
                
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(json_data, f, ensure_ascii=False, indent=2)
            
        print(f"JSON file updated! Total items modified: {json_updated}")
    else:
        print(f"Warning: Local JSON file {json_path} not found.")

    print("\n--- VERIFICATION: Verse Counts per Adhyaya in DB ---")
    total_db_count = 0
    for ch in range(1, current_chapter + 1):
        count = await db["shlokas"].count_documents({"source": "shrImadbhagavadgItA", "chapter": ch})
        total_db_count += count
        print(f"Adhyaya {ch:2d}: {count} verses")
    print("----------------------------------------------------")
    print(f"Total Shlokas in Gita across all 18 chapters: {total_db_count}\n")

    await close_connection()

if __name__ == "__main__":
    asyncio.run(fix_gita_chapters())

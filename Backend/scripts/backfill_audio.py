import os
import sys
import asyncio
from bson import ObjectId
from dotenv import load_dotenv

# Ensure the app module can be imported by adding the parent directory to the path
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

# Load environment variables
load_dotenv()

from app.database.mongodb.connection import connect_to_db, close_connection, get_db
from app.services.voice_service import synthesize_bhashini
from app.utils.text_cleaner import clean_for_tts
from app.utils.cloudinary_helper import upload_audio_to_cloudinary

async def backfill_audio():
    print("Connecting to DB...")
    await connect_to_db()
    db = get_db()
    
    # Query for shlokas that do not have a valid audio_url
    query = {
        "$or": [
            {"audio_url": {"$exists": False}},
            {"audio_url": None},
            {"audio_url": ""}
        ]
    }
    
    # Fetch missing shlokas into a list to prevent MongoDB cursor timeout (CursorNotFound)
    # caused by long delays (15s sleep) between processing items.
    projection = {"_id": 1, "text.sanskrit": 1}
    shlokas = await db["shlokas"].find(query, projection).to_list(length=None)
    
    total_missing = len(shlokas)
    print(f"Found {total_missing} shlokas missing an audio_url.")
    
    if total_missing == 0:
        print("All shlokas have their audio_url populated! Exiting.")
        await close_connection()
        return

    processed = 0
    try:
        for shloka in shlokas:
            shloka_id = str(shloka["_id"])
            sanskrit_text = shloka.get("text", {}).get("sanskrit", "")
            
            print(f"\n[{processed + 1}/{total_missing}] Processing Shloka ID: {shloka_id}")
            
            if not sanskrit_text:
                print(f"Skipping {shloka_id}: No Sanskrit text found.")
                continue
                
            clean_text = clean_for_tts(sanskrit_text)
            
            try:
                # 1. Synthesize audio via Bhashini
                print("  -> Generating audio via Bhashini...")
                filepath = await synthesize_bhashini(clean_text, shloka_id)
                
                # 2. Upload to Cloudinary
                print("  -> Uploading to Cloudinary...")
                cloudinary_url = upload_audio_to_cloudinary(filepath, shloka_id)
                
                if not cloudinary_url:
                    print("  -> ERROR: Cloudinary upload returned None. Skipping DB update.")
                    continue
                    
                # 3. Update MongoDB with the URL
                print(f"  -> Successfully uploaded! URL: {cloudinary_url}")
                await db["shlokas"].update_one(
                    {"_id": ObjectId(shloka_id)},
                    {"$set": {"audio_url": cloudinary_url}}
                )
                print("  -> MongoDB document updated.")
                
                processed += 1
                
                # Add a significant gap (15 seconds) to prevent Bhashini API rate limiting
                print("  -> Waiting 15 seconds to avoid API abuse...")
                await asyncio.sleep(15)
                
            except Exception as e:
                print(f"  -> ERROR processing shloka {shloka_id}: {e}")
                print("  -> Waiting 10 seconds before continuing due to error...")
                await asyncio.sleep(10)

        print(f"\nFinished! Successfully processed {processed} shlokas.")
    except (KeyboardInterrupt, asyncio.CancelledError):
        print(f"\n[PAUSED] Process interrupted. Processed {processed} shlokas so far.")
        print("You can rerun this script anytime to resume where you left off.")
    finally:
        await close_connection()

if __name__ == "__main__":
    # Prevent issues with Windows asyncio loops if any
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(backfill_audio())

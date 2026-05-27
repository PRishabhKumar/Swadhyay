# this script is used to generate and populate/update the overall meaning for all shlokas in the database
import asyncio
import os
import sys

# Add the parent directory (Backend) to sys.path so we can import 'app'
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database.mongodb.connection import connect_to_db, close_connection
from app.database.crud.shloka_crud import get_shlokas, update_shloka
from app.services.llm_service import generate_overall_meaning
from app.services.vector_service import generate_embedding

async def populate_shloka_meanings(force_regenerate: bool = False):
    await connect_to_db()
    
    # Fetch shlokas from the DB. 
    # We set a large limit to cover all shlokas in the database.
    print("Fetching shlokas from MongoDB...")
    all_shlokas = await get_shlokas(limit=2000, include_breakdown=False)
    
    # Filter shlokas to process
    if force_regenerate:
        to_process = all_shlokas
        print(f"Force-regenerate is active. Will process all {len(to_process)} shlokas.")
    else:
        to_process = [
            s for s in all_shlokas 
            if not s.get("overall_meaning") 
            or s.get("overall_meaning").strip() in ("", "...", "Placeholder")
        ]
        print(f"Found {len(to_process)} shlokas missing overall meanings (out of {len(all_shlokas)} total).")
    
    if not to_process:
        print("No shlokas to process. Exiting.")
        await close_connection()
        return

    print("Starting overall meaning generation pipeline...")
    
    success_count = 0
    failure_count = 0
    
    for index, shloka in enumerate(to_process, 1):
        try:
            source = shloka.get("source", "Unknown Scripture")
            chapter = shloka.get("chapter", 1)
            verse = shloka.get("verse", 1)
            sanskrit_text = shloka.get("text", {}).get("sanskrit", "")
            english_trans = shloka.get("text", {}).get("english", "")
            shloka_id = shloka["_id"]
            
            print(f"[{index}/{len(to_process)}] Processing: {source} (Chapter {chapter}, Verse {verse})")
            
            if not sanskrit_text:
                print(f"[✗] Warning: Missing Sanskrit text for shloka ID {shloka_id}. Skipping.")
                print()
                print()
                continue
            
            # 1. Generate the overall meaning using Gemini API
            meaning = await generate_overall_meaning(sanskrit_text, english_trans)
            
            if meaning:
                update_data = {"overall_meaning": meaning}
                print(f"Generated meaning: {meaning[:75]}...")
                
                # 2. Regenerate embedding since the text metadata has changed
                combined_text = f"{sanskrit_text} {english_trans} {meaning}"
                embedding = await generate_embedding(combined_text)
                if embedding:
                    update_data["embedding"] = embedding
                    print("Regenerated semantic search vector embedding (3072 dims).")
                
                # 3. Save updates to database
                await update_shloka(shloka_id, update_data)
                print("[✓] Success")
                success_count += 1
            else:
                print("[✗] Failure")
                failure_count += 1
                
            # Wait for 3 seconds after each API request to respect rate limits and be gentle
            await asyncio.sleep(3)
            
        except Exception as e:
            print(f"[✗] Error processing shloka {shloka.get('_id')}: {str(e)}")
            failure_count += 1
            await asyncio.sleep(3)
            
        # Add empty lines for clean visual separation
        print()
        print()

    print("\n--- Pipeline Run Summary ---")
    print(f"Total processed: {len(to_process)}")
    print(f"Successfully updated: {success_count}")
    print(f"Failed: {failure_count}")
    
    await close_connection()

if __name__ == "__main__":
    # Check if user specified '--force' to re-run for all shlokas
    force = "--force" in sys.argv
    asyncio.run(populate_shloka_meanings(force_regenerate=force))

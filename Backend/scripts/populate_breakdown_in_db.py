# this script is used to hit the post route to get the breakdown for every shloka and update it in the DB
import asyncio
from app.database.mongodb.connection import connect_to_db, close_connection
from app.database.crud.shloka_crud import get_shlokas, update_shloka
from app.services.llm_service import get_shloka_breakdown
from app.services.vector_service import generate_embedding

async def populate_shloka_breakdown():
    await connect_to_db()
    all_shlokas = await get_shlokas(limit=1015, include_breakdown=True)
    # Process shlokas that are missing either breakdown or embedding
    to_process = [s for s in all_shlokas if not s.get("breakdown") or not s.get("embedding")]
    
    print(f"Processing {len(to_process)} shlokas for breakdown and embeddings...")
    
    for shloka in to_process:
        try:
            print(f"Processing : {shloka['source']} v{shloka['verse']}")
            update_data = {}
            
            # Generate breakdown if missing
            if not shloka.get("breakdown"):
                breakdown = await get_shloka_breakdown(shloka["text"]["sanskrit"])
                if breakdown:
                    update_data["breakdown"] = breakdown
            
            # Generate embedding if missing
            if not shloka.get("embedding"):
                # Use both Sanskrit and English for a richer embedding
                combined_text = f"{shloka['text']['sanskrit']} {shloka['text']['english']} {shloka.get('overall_meaning', '')}"
                embedding = await generate_embedding(combined_text)
                if embedding:
                    update_data["embedding"] = embedding
            
            if update_data:
                await update_shloka(shloka["_id"], update_data)
                print("Updated successfully.....")
                
            # Wait for 5 seconds after each shloka processing to respect API limits
            await asyncio.sleep(5)
        except Exception as e:
            print(f"This error occurred in processing shloka : {str(e)}")
            
    await close_connection()

if __name__ == "__main__":
    asyncio.run(populate_shloka_breakdown())
    
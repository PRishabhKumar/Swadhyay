import asyncio
import os
import sys
import json

# Add the project root to sys.path to allow importing from 'app'
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.llm_service import get_shloka_breakdown, model_name
from app.database.mongodb.connection import connect_to_db, close_connection, get_db

async def test_bg_1_1_breakdown():
    try:
        await connect_to_db()
        db = get_db()
        
        # Fetch Bhagavad Gita 1.1 from the database
        shloka = await db["shlokas"].find_one({"source": "shrImadbhagavadgItA", "chapter": 1, "verse": 1})
        
        if not shloka:
            print("❌ Shloka BG 1.1 not found in database. Please ensure the database is populated.")
            return

        text = shloka["text"]["sanskrit"]
        
        print("--- Testing Breakdown Generation (BG 1.1) ---")
        print(f"Fetched Text: {text}")
        print(f"Using Model: {model_name}")
        print("Fetching breakdown from Gemini API...\n")
        
        breakdown = await get_shloka_breakdown(text)
        
        if breakdown:
            print("Breakdown generated successfully!")
            print(json.dumps(breakdown, indent=2, ensure_ascii=False))
        else:
            print("Failed to generate breakdown. Possible causes:")
            print("1. GEMINI_API key is missing or invalid in .env")
            print("2. The model 'gemma-4-31b-it' is not available in your region/tier.")
            print("3. Network/API issues.")
    except Exception as e:
        print(f"This error occurred in generating the breakdown: {e}")
    finally:
        await close_connection()

if __name__ == "__main__":
    asyncio.run(test_bg_1_1_breakdown())

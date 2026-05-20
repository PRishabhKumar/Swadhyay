import asyncio
import os
import sys

# Add the project root to sys.path to allow importing from 'app'
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.vector_service import generate_embedding
from app.database.mongodb.connection import connect_to_db, close_connection, get_db

async def test_bg_1_1_embedding():
    try:
        await connect_to_db()
        db = get_db()
        
        # Fetch Bhagavad Gita 1.1 from the database
        shloka = await db["shlokas"].find_one({"source": "shrImadbhagavadgItA", "chapter": 1, "verse": 1})
        
        if not shloka:
            print("Shloka BG 1.1 not found in database. Please ensure the database is populated.")
            return

        text = shloka["text"]["sanskrit"]
        print("--- Testing Embedding Generation (BG 1.1) ---")
        print(f"Fetched Text: {text}")
                    
        embedding = await generate_embedding(text)
        
        if embedding:
            print("\nEmbedding generated successfully!")
            print(f"Vector Length: {len(embedding)}")
            print(f"First 5 dimensions: {embedding[:5]}")
        else:
            print("\nFailed to generate embedding. Check your GEMINI_API key and network connection.")
    except Exception as e:
        print(f"This error occurred in generating the embeddings: {e}")
    finally:
        await close_connection()
        
if __name__ == "__main__":
    asyncio.run(test_bg_1_1_embedding())

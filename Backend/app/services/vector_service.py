from google import genai
from google.genai import types
import os
import asyncio
from typing import List, Optional
from dotenv import load_dotenv
from app.database.mongodb.connection import get_db

# Load environment variables
load_dotenv()

# Configure GenAI Client
api_key = os.getenv("GEMINI_API")
if not api_key:
    print("Warning: GEMINI_API key not found in .env file")
    client = None
else:
    client = genai.Client(api_key=api_key)

embedding_model = "models/gemini-embedding-001"

async def generate_embedding(text: str) -> List[float]:
    """Generates an embedding for the given text using GenAI API."""
    if not client:
        return []
        
    try:
        # Generate embedding using the new SDK
        result = await asyncio.to_thread(
            client.models.embed_content,
            model=embedding_model,
            contents=text,
            config=types.EmbedContentConfig(task_type="RETRIEVAL_DOCUMENT")
        )
        
        # In the new SDK, result.embeddings is a list of Embeddings if it's a batch, 
        # but for single content it's usually result.embeddings[0].values or similar check.
        # Actually, for embed_content(contents=text), it returns an EmbedContentResponse 
        # which has 'embeddings' as a list or a single one depending on version.
        # Let's assume list of one based on standard behavior.
        if hasattr(result, 'embeddings') and result.embeddings:
            return result.embeddings[0].values
        
        return []
    except Exception as e:
        print(f"Error generating embedding: {e}")
        return []

async def vector_search(query: str, limit: int = 3) -> List[dict]:
    """
    Performs a vector search in MongoDB Atlas.
    Note: Requires a Vector Search index named 'vector_index' on the collection.
    """
    try:
        query_embedding = await generate_embedding(query)
        if not query_embedding:
            return []

        db = get_db()
        collection = db["shlokas"]
        
        # MongoDB Atlas Vector Search aggregation pipeline
        pipeline = [
            {
                "$vectorSearch": {
                    "index": "vector_index",
                    "path": "embedding",
                    "queryVector": query_embedding,
                    "numCandidates": limit * 10,
                    "limit": limit
                }
            },
            {
                "$project": {
                    "embedding": 0,  # Exclude embedding from results
                    "score": {"$meta": "vectorSearchScore"}
                }
            }
        ]
        
        results = await collection.aggregate(pipeline).to_list(length=limit)
        return results
    except Exception as e:
        print(f"Error in vector search: {e}")
        return []

async def get_context_for_rag(query: str) -> str:
    """Retrieves relevant shlokas as context for RAG."""
    results = await vector_search(query)
    if not results:
        return ""
    
    context_parts = []
    for doc in results:
        context_parts.append(
            f"Source: {doc.get('source')} Ch: {doc.get('chapter')} v: {doc.get('verse')}\n"
            f"Sanskrit: {doc.get('text', {}).get('sanskrit')}\n"
            f"English: {doc.get('text', {}).get('english')}\n"
            f"Meaning: {doc.get('overall_meaning')}\n"
        )
    
    return "\n---\n".join(context_parts)

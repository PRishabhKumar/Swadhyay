import asyncio
import os
from typing import List, Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types

from app.database.mongodb.connection import get_db


load_dotenv()

api_key = os.getenv("GEMINI_API")
client = genai.Client(api_key=api_key) if api_key else None

EMBEDDING_MODEL = "models/gemini-embedding-001"
VECTOR_INDEX_NAME = "vector_index"
DEFAULT_RETRIEVAL_LIMIT = 5
DEFAULT_SCORE_THRESHOLD = 0.45
CHUNK_SIZE_WORDS = 180
CHUNK_OVERLAP_WORDS = 30


async def generate_embedding(
    text: str,
    task_type: str = "RETRIEVAL_DOCUMENT",
) -> List[float]:
    """Generate an embedding suited to either stored documents or queries."""
    if not client or not text.strip():
        return []

    try:
        result = await asyncio.to_thread(
            client.models.embed_content,
            model=EMBEDDING_MODEL,
            contents=text,
            config=types.EmbedContentConfig(
                task_type=task_type,
                output_dimensionality=3072,
            ),
        )
        if getattr(result, "embeddings", None):
            return result.embeddings[0].values
        return []
    except Exception as exc:
        print(f"Error generating {task_type} embedding: {exc}")
        return []


def chunk_text(
    text: str,
    chunk_size: int = CHUNK_SIZE_WORDS,
    overlap: int = CHUNK_OVERLAP_WORDS,
) -> List[str]:
    """Split text into overlapping word chunks for the generation prompt."""
    words = text.split()
    if not words:
        return []
    if len(words) <= chunk_size:
        return [" ".join(words)]

    chunks = []
    step = max(1, chunk_size - overlap)
    for start in range(0, len(words), step):
        chunk = words[start:start + chunk_size]
        if not chunk:
            break
        chunks.append(" ".join(chunk))
        if start + chunk_size >= len(words):
            break
    return chunks


def build_document_text(document: dict) -> str:
    text = document.get("text") or {}
    breakdown_lines = []
    for part in document.get("breakdown") or []:
        word_meanings = ", ".join(
            f"{item.get('word', '')}: {item.get('meaning', '')}"
            for item in part.get("word_meanings") or []
        )
        breakdown_lines.append(
            " | ".join(
                value
                for value in [
                    part.get("sanskrit_chunk", ""),
                    part.get("english_chunk", ""),
                    word_meanings,
                ]
                if value
            )
        )

    fields = [
        f"Source: {document.get('source', 'Unknown')}",
        f"Chapter: {document.get('chapter', 'Unknown')}",
        f"Verse: {document.get('verse', 'Unknown')}",
        f"Sanskrit: {text.get('sanskrit', '')}",
        f"English translation: {text.get('english', '')}",
        f"Overall meaning: {document.get('overall_meaning', '')}",
    ]
    if breakdown_lines:
        fields.append("Word breakdown: " + " ; ".join(breakdown_lines))
    return "\n".join(fields)


def prepare_retrieved_document(document: dict) -> dict:
    """Convert an Atlas result into compact context that can be persisted."""
    document_text = build_document_text(document)
    return {
        "id": str(document.get("id", "")),
        "source": document.get("source", "Unknown scripture"),
        "chapter": document.get("chapter"),
        "verse": document.get("verse"),
        "score": round(float(document.get("score", 0)), 4),
        "chunks": chunk_text(document_text),
    }


async def vector_search(
    query: str,
    limit: int = DEFAULT_RETRIEVAL_LIMIT,
    skip: int = 0,
    score_threshold: Optional[float] = None,
) -> List[dict]:
    """Search shlokas using a query embedding and MongoDB Atlas Vector Search."""
    query_embedding = await generate_embedding(query, task_type="RETRIEVAL_QUERY")
    if not query_embedding:
        return []

    threshold = DEFAULT_SCORE_THRESHOLD if score_threshold is None else score_threshold
    db = get_db()
    pipeline = [
        {
            "$vectorSearch": {
                "index": VECTOR_INDEX_NAME,
                "path": "embedding",
                "queryVector": query_embedding,
                "numCandidates": max(50, (skip + limit) * 10),
                "limit": skip + limit,
            }
        },
        {"$skip": skip},
        {"$limit": limit},
        {
            "$project": {
                "embedding": 0,
                "audio_url": 0,
                "added_by": 0,
                "score": {"$meta": "vectorSearchScore"},
            }
        },
    ]

    results = await db["shlokas"].aggregate(pipeline).to_list(length=limit)
    normalized = []
    for result in results:
        score = float(result.get("score", 0))
        if score < threshold:
            continue
        result["id"] = str(result.pop("_id"))
        normalized.append(result)
    return normalized


async def retrieve_context_documents(
    query: str,
    limit: int = DEFAULT_RETRIEVAL_LIMIT,
) -> List[dict]:
    results = await vector_search(query, limit=limit)
    return [prepare_retrieved_document(document) for document in results]


def merge_context_documents(
    existing_documents: List[dict],
    new_documents: List[dict],
    max_documents: int = 8,
) -> List[dict]:
    """Merge newest sources first and remove duplicate shlokas by ID."""
    merged = []
    seen_ids = set()
    for document in [*new_documents, *existing_documents]:
        document_id = document.get("id")
        if not document_id or document_id in seen_ids:
            continue
        seen_ids.add(document_id)
        merged.append(document)
        if len(merged) >= max_documents:
            break
    return merged


def format_context_documents(documents: List[dict]) -> str:
    if not documents:
        return "No relevant scripture passages were retrieved for this turn."

    sections = []
    for source_index, document in enumerate(documents, start=1):
        header = (
            f"[S{source_index}] {document.get('source', 'Unknown scripture')} "
            f"— Chapter {document.get('chapter', '?')}, Verse {document.get('verse', '?')}"
        )
        chunks = "\n".join(
            f"Chunk {chunk_index}: {chunk}"
            for chunk_index, chunk in enumerate(document.get("chunks") or [], start=1)
        )
        sections.append(f"{header}\n{chunks}")
    return "\n\n---\n\n".join(sections)


async def get_context_for_rag(query: str) -> str:
    """Compatibility wrapper for callers that only need formatted context."""
    documents = await retrieve_context_documents(query)
    return format_context_documents(documents)

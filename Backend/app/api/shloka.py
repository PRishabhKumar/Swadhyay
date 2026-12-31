import logging
from fastapi import APIRouter, HTTPException, Depends
from typing import List, Union
from app.database.crud.shloka_crud import (
    create_shloka, 
    get_shlokas, 
    get_shloka_by_id, 
    update_shloka, 
    delete_shloka,
    source_search,
    get_random,
    get_shloka_hierarchy,
    get_verses_by_chapter
)
from app.database.models.shloka import Shloka, AddShlokaRequest
from app.services.llm_service import get_shloka_breakdown, generate_full_shloka_data
from app.services.vector_service import generate_embedding
from app.services.vector_service import vector_search
from app.api.middleware import clerk_auth, rate_limit_route, require_authenticated_user

router = APIRouter(
    prefix="/shloka",
    tags=["Shlokas"],
    dependencies=[Depends(require_authenticated_user)],
)
logger = logging.getLogger(__name__)


def _get_requesting_user(auth_data) -> str | None:
    if auth_data and getattr(auth_data, "decoded", None):
        return auth_data.decoded.get("username") or auth_data.decoded.get("sub")
    return None


def _require_shloka_owner(shloka: dict, auth_data, action: str) -> str:
    requesting_user = _get_requesting_user(auth_data)
    if not requesting_user or not shloka.get("added_by") or shloka.get("added_by") != requesting_user:
        raise HTTPException(
            status_code=403,
            detail=f"Unauthorized: Only the creator of this shloka can {action} it.",
        )
    return requesting_user

@router.post(
    "/add",
    response_model=str,
    dependencies=[Depends(rate_limit_route([(5, 60), (20, 86400)], "shloka creation"))],
)
async def add_shloka(
    payload: Union[Shloka, AddShlokaRequest],
    auth_data = Depends(clerk_auth)
):
    """
    Adds a shloka to the database. Supports either:
    1. A pre-compiled Shloka (direct insert).
    2. A raw AddShlokaRequest (triggers Gemini translation & breakdown pipeline).
    """
    try:
        # Extract identity from verified Clerk JWT claims
        username = None
        if auth_data and auth_data.decoded:
            username = auth_data.decoded.get("username") or auth_data.decoded.get("sub")

        # Check if the incoming payload is a pre-compiled Shloka
        if isinstance(payload, Shloka):
            shloka_data = payload.model_dump()
            
            # Generate search embedding if not already present
            if not shloka_data.get("embedding"):
                combined_text = f"{shloka_data['text']['sanskrit']} {shloka_data['text']['english']} {shloka_data.get('overall_meaning', '')}"
                embedding = await generate_embedding(combined_text)
                if embedding:
                    shloka_data["embedding"] = embedding
            
            shloka_data["added_by"] = username
            
            result_id = await create_shloka(shloka_data)
            return result_id
            
        else:
            # The payload is a raw AddShlokaRequest with just Sanskrit text
            print(f"Triggering pipeline for raw Sanskrit shloka: {payload.sanskrit[:50]}...")
            
            # 1. Ask Gemini to translate and break down the shloka
            generated_data = await generate_full_shloka_data(payload.sanskrit)
            if not generated_data:
                raise HTTPException(
                    status_code=500, 
                    detail="Failed to generate word breakdown and meaning via Gemini API."
                )
            
            # 2. Prepare the text for embedding creation
            combined_text = f"{payload.sanskrit} {generated_data['english_translation']} {generated_data['overall_meaning']}"
            embedding = await generate_embedding(combined_text)
            
            # 3. Formulate the fully structural Shloka dictionary for MongoDB
            shloka_doc = {
                "source": payload.source,
                "chapter": payload.chapter,
                "verse": payload.verse,
                "text": {
                    "sanskrit": payload.sanskrit,
                    "english": generated_data["english_translation"]
                },
                "breakdown": generated_data["breakdown"],
                "overall_meaning": generated_data["overall_meaning"],
                "embedding": embedding,
                "added_by": username
            }
            
            # 4. Save to MongoDB
            result_id = await create_shloka(shloka_doc)
            return result_id
            
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Error in /shloka/add endpoint")
        raise HTTPException(status_code=500, detail="Failed to add shloka.") from exc
    
@router.get("/", response_model=List[dict])
async def list_shlokas(skip : int = 0, limit : int = 20, search : str = None):    
    return await get_shlokas(skip=skip, limit=limit)

# endpoint to search shlokas in the DB based on the search query given in the parameters

@router.get(
    "/search",
    response_model=List[dict],
    dependencies=[Depends(rate_limit_route([(20, 60), (200, 86400)], "shloka search"))],
)
async def search_shlokas(query : str = None, skip: int = 0, limit: int = 20):
    if not query:
        return []
    # first we search based on source
    results = await source_search(query, skip=skip, limit=limit)
    # if we dont get any results based on that, then we proceed for the RAG based search
    if not results:
        print(f"No sources matched with : {query}")
        print("Triggering RAG search...")
        results = await vector_search(query, skip=skip, limit=limit)
    
    # Debug: log IDs
    result_ids = [r.get("id") for r in results]
    print(f"DEBUG: Returning {len(results)} results with IDs: {result_ids}")
    return results

@router.get("/browse", response_model=List[dict])
async def browse_shlokas(source: str, chapter: int, skip: int = 0, limit: int = 20):
    """
    Dedicated endpoint for sequential browsing of shlokas in a specific chapter.
    """
    return await get_verses_by_chapter(source, chapter, skip, limit)
        

@router.get("/hierarchy", response_model=List[dict])
async def get_library_hierarchy():
    return await get_shloka_hierarchy()
         

# endpoint to get a random shloka for the shloka of the day

@router.get("/random", response_model=dict)
async def get_random_shloka_endpoint():
    shloka = await get_random()
    if not shloka:
        raise HTTPException(status_code=404, detail="No shlokas found")
    return shloka

@router.get("/{shloka_id}")
async def get_shloka(shloka_id: str):
    shloka = await get_shloka_by_id(shloka_id)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")
    return shloka

@router.put("/{shloka_id}")
async def update_existing_shloka(
    shloka_id: str,
    shloka: Shloka,
    auth_data = Depends(clerk_auth),
):
    existing_shloka = await get_shloka_by_id(shloka_id)
    if not existing_shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")

    _require_shloka_owner(existing_shloka, auth_data, "update")

    update_payload = shloka.model_dump()
    update_payload["added_by"] = existing_shloka["added_by"]

    success = await update_shloka(shloka_id, update_payload)
    if not success:
        raise HTTPException(status_code=404, detail="Shloka not found or update failed")
    return {"message": "Shloka updated successfully"}

@router.delete("/{shloka_id}")
async def delete_the_shloka(
    shloka_id: str,
    auth_data = Depends(clerk_auth)
):
    # 1. Fetch the shloka to check ownership
    shloka = await get_shloka_by_id(shloka_id)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")

    # 2. Authorize: Compare requesting user with the DB 'added_by' field
    _require_shloka_owner(shloka, auth_data, "delete")

    # 3. Proceed with deletion
    success = await delete_shloka(shloka_id)
    if not success:
        raise HTTPException(status_code=500, detail="Delete failed")

    return {"message": "Shloka deleted successfully"}

@router.post(
    "/{shloka_id}/enrich",
    dependencies=[Depends(rate_limit_route([(5, 60), (20, 86400)], "shloka enrichment"))],
)
async def enrich_shloka_data(
    shloka_id: str,
    auth_data = Depends(clerk_auth),
):
    """
    Generates breakdown and embeddings for a shloka and saves it to the DB.
    """
    shloka = await get_shloka_by_id(shloka_id, include_embedding=True)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")

    requesting_user = _require_shloka_owner(shloka, auth_data, "enrich")

    needs_breakdown = not shloka.get("breakdown")
    needs_embedding = not shloka.get("embedding")
    if not needs_breakdown and not needs_embedding:
        return {"message": "Shloka already has breakdown and embedding", "updates": []}

    update_data = {}

    # 1. Generate Breakdown if missing
    if needs_breakdown:
        print(f"Generating breakdown for {shloka_id}...")
        breakdown = await get_shloka_breakdown(shloka["text"]["sanskrit"])
        if breakdown:
            update_data["breakdown"] = breakdown

    # 2. Generate Embedding if missing
    if needs_embedding:
        print(f"Generating embedding for {shloka_id}...")
        combined_text = f"{shloka['text']['sanskrit']} {shloka['text']['english']} {shloka.get('overall_meaning', '')}"
        embedding = await generate_embedding(combined_text)
        if embedding:
            update_data["embedding"] = embedding
            
    if update_data:
        success = await update_shloka(shloka_id, update_data)
        if not success:
            raise HTTPException(status_code=500, detail="Failed to save enrichment data")
        return {"message": "Shloka enriched successfully", "updates": list(update_data.keys())}
    
    return {"message": "Shloka already has breakdown and embedding", "updates": []}
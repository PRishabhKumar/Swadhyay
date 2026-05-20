from fastapi import APIRouter, HTTPException
from typing import List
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
from app.database.models.shloka import Shloka
from app.services.llm_service import get_shloka_breakdown
from app.services.vector_service import generate_embedding
from app.services.vector_service import vector_search

router = APIRouter(prefix="/shloka", tags=["Shlokas"])

@router.post("/add", response_model=str)
async def add_shloka(shloka : Shloka):
    try:
        shloka_data = shloka.model_dump()
        result_id = await create_shloka(shloka_data)
        return result_id
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    
@router.get("/", response_model=List[dict])
async def list_shlokas(skip : int = 0, limit : int = 20, search : str = None):    
    return await get_shlokas(skip=skip, limit=limit)

# endpoint to search shlokas in the DB based on the search query given in the parameters

@router.get("/search", response_model=List[dict])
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
async def update_existing_shloka(shloka_id: str, shloka: Shloka):
    success = await update_shloka(shloka_id, shloka.model_dump())
    if not success:
        raise HTTPException(status_code=404, detail="Shloka not found or update failed")
    return {"message": "Shloka updated successfully"}

@router.delete("/{shloka_id}")
async def delete_the_shloka(shloka_id: str):
    success = await delete_shloka(shloka_id)
    if not success:
        raise HTTPException(status_code=404, detail="Shloka not found or delete failed")
    return {"message": "Shloka deleted successfully"}

@router.post("/{shloka_id}/enrich")
async def enrich_shloka_data(shloka_id: str):
    """
    Generates breakdown and embeddings for a shloka and saves it to the DB.
    """
    shloka = await get_shloka_by_id(shloka_id)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")
    
    update_data = {}
    
    # 1. Generate Breakdown if missing
    if not shloka.get("breakdown"):
        print(f"Generating breakdown for {shloka_id}...")
        breakdown = await get_shloka_breakdown(shloka["text"]["sanskrit"])
        if breakdown:
            update_data["breakdown"] = breakdown
            
    # 2. Generate Embedding if missing
    if not shloka.get("embedding"):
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
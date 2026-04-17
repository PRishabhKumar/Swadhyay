from fastapi import APIRouter, HTTPException
from typing import List
from app.database.crud.shloka_crud import (
    create_shloka, 
    get_shlokas, 
    get_shloka_by_id, 
    update_shloka, 
    delete_shloka
)
from app.database.models.shloka import Shloka
from app.services.llm_service import get_shloka_breakdown
from app.services.vector_service import generate_embedding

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
async def list_shlokas(skip : int = 0, limit : int = 20):
    return await get_shlokas(skip=skip, limit=limit)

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
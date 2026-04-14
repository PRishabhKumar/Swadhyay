from fastapi import APIRouter, HTTPException
from typing import List
from app.database.crud.shloka_crud import create_shloka, get_shlokas, get_shloka_by_id
from app.database.models.shloka import Shloka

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
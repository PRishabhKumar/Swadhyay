from fastapi import APIRouter, HTTPException, Depends
from typing import List
from pydantic import BaseModel, Field
from app.database.crud.user_progress_crud import get_user_progress, update_progress, get_mastery_stats
from app.api.middleware import clerk_auth
router = APIRouter(prefix="/progress", tags=["User Progress"])

class UpdateProgressRequest(BaseModel):
    user_id: str = Field(..., description="Clerk User ID")
    shloka_id: str = Field(..., description="Reference to the shloka doc ID")
    part_index: int = Field(..., description="Index of the shloka part")
    accuracy: int = Field(..., ge=0, le=100, description="Accuracy percentage")

@router.post("/update", dependencies=[Depends(clerk_auth)])
async def add_or_update_progress(request: UpdateProgressRequest):
    try:
        await update_progress(
            user_id=request.user_id,
            shloka_id=request.shloka_id,
            part_index=request.part_index,
            accuracy=request.accuracy
        )
        return {"message": "Progress updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{user_id}", dependencies=[Depends(clerk_auth)])
async def fetch_user_progress(user_id: str):
    try:
        progress = await get_user_progress(user_id=user_id)
        return progress
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{user_id}/stats", dependencies=[Depends(clerk_auth)])
async def fetch_mastery_stats(user_id: str):
    try:
        stats = await get_mastery_stats(user_id=user_id)
        return stats
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

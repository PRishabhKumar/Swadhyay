import logging
from fastapi import APIRouter, HTTPException, Depends
from typing import List
from pydantic import BaseModel, Field
from app.database.crud.user_progress_crud import get_user_progress, update_progress, get_mastery_stats
from app.api.middleware import clerk_auth, require_authenticated_user
router = APIRouter(
    prefix="/progress",
    tags=["User Progress"],
    dependencies=[Depends(require_authenticated_user)],
)
logger = logging.getLogger(__name__)

class UpdateProgressRequest(BaseModel):
    user_id: str = Field(..., description="Clerk User ID")
    shloka_id: str = Field(..., description="Reference to the shloka doc ID")
    part_index: int = Field(..., description="Index of the shloka part")
    accuracy: int = Field(..., ge=0, le=100, description="Accuracy percentage")

def require_matching_user(auth_data, requested_user_id: str) -> None:
    authenticated_user_id = None
    if auth_data and getattr(auth_data, "decoded", None):
        authenticated_user_id = auth_data.decoded.get("sub")
    if not authenticated_user_id or authenticated_user_id != requested_user_id:
        raise HTTPException(
            status_code=403,
            detail="You can only access or modify your own progress.",
        )

@router.post("/update")
async def add_or_update_progress(
    request: UpdateProgressRequest,
    auth_data = Depends(clerk_auth),
):
    require_matching_user(auth_data, request.user_id)
    try:
        await update_progress(
            user_id=request.user_id,
            shloka_id=request.shloka_id,
            part_index=request.part_index,
            accuracy=request.accuracy
        )
        return {"message": "Progress updated successfully"}
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Failed to update user progress")
        raise HTTPException(status_code=500, detail="Failed to update progress.") from exc

@router.get("/{user_id}")
async def fetch_user_progress(
    user_id: str,
    auth_data = Depends(clerk_auth),
):
    require_matching_user(auth_data, user_id)
    try:
        progress = await get_user_progress(user_id=user_id)
        return progress
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Failed to fetch user progress")
        raise HTTPException(status_code=500, detail="Failed to fetch user progress.") from exc

@router.get("/{user_id}/stats")
async def fetch_mastery_stats(
    user_id: str,
    auth_data = Depends(clerk_auth),
):
    require_matching_user(auth_data, user_id)
    try:
        stats = await get_mastery_stats(user_id=user_id)
        return stats
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Failed to fetch mastery stats")
        raise HTTPException(status_code=500, detail="Failed to fetch mastery stats.") from exc

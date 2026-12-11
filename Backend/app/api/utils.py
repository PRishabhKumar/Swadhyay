import logging
from fastapi import APIRouter, HTTPException
from app.services.transliteration_service import auto_transliterate
from app.services.llm_service import get_shloka_breakdown

router = APIRouter(prefix="/utils", tags=["Utilities"])
logger = logging.getLogger(__name__)

@router.post("/transliterate")
async def transliterate(data: dict):
    text = data.get("text")
    target = data.get("target") # Optional now

    if not text:
        raise HTTPException(status_code=400, detail="No input text found")
    
    try:
        result = auto_transliterate(text, target)
        return {"result": result}
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Transliteration failed")
        raise HTTPException(status_code=500, detail="Transliteration failed.") from exc
    
# route to get the breakdown of the shloka

@router.post("/breakdown")
async def get_breakdown(data : dict):
    text = data.get("text")
    if not text : raise HTTPException(status_code=400, detail="No shloka found.....")
    breakdown = await get_shloka_breakdown(text)
    return {"breakdown" : breakdown}

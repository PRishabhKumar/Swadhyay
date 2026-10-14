from fastapi import APIRouter, HTTPException
from app.database.crud.shloka_crud import get_shloka_by_id, update_shloka_audio_url
from app.utils.text_cleaner import clean_for_tts
from app.services.voice_service import synthesize_bhashini
from app.utils.cloudinary_helper import upload_audio_to_cloudinary
import os

router = APIRouter(prefix="/voice", tags=["Voice Engine"])

@router.get("/listen/{shloka_id}")
async def listen_shloka(shloka_id: str):
    """
    Returns the Cloudinary URL for the shloka audio.
    Generates via Bhashini and uploads to Cloudinary if it doesn't exist.
    """
    shloka = await get_shloka_by_id(shloka_id)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")
        
    # If audio URL already exists in DB, return it instantly
    if shloka.get("audio_url"):
        return {"audio_url": shloka.get("audio_url")}
        
    sanskrit_text = shloka.get("text", {}).get("sanskrit", "")
    if not sanskrit_text:
        raise HTTPException(status_code=400, detail="Sanskrit text missing for this shloka")
        
    # Clean text for TTS
    clean_text = clean_for_tts(sanskrit_text)
    
    try:
        # 1. Synthesize audio (saves locally temporarily)
        filepath = await synthesize_bhashini(clean_text, shloka_id)
        
        # 2. Upload to Cloudinary
        cloudinary_url = upload_audio_to_cloudinary(filepath, shloka_id)
        if not cloudinary_url:
             # fallback to local file if upload fails
             # for now, we just raise an error
             raise Exception("Cloudinary upload returned None")
             
        # 3. Update DB
        await update_shloka_audio_url(shloka_id, cloudinary_url)
        
        return {"audio_url": cloudinary_url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS or Upload failed: {str(e)}")

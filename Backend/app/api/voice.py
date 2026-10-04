from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from app.database.crud.shloka_crud import get_shloka_by_id
from app.utils.text_cleaner import clean_for_tts
from app.utils.audio_helper import is_audio_cached, get_audio_filepath
from app.services.voice_service import synthesize_bhashini

router = APIRouter(prefix="/voice", tags=["Voice Engine"])

@router.get("/listen/{shloka_id}")
async def listen_shloka(shloka_id: str):
    """
    Returns an audio file of the shloka.
    Always synthesizes fresh audio to reflect latest TTS settings and text cleaning.
    """
    # Not cached, fetch shloka text
    shloka = await get_shloka_by_id(shloka_id)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")
        
    sanskrit_text = shloka.get("text", {}).get("sanskrit", "")
    if not sanskrit_text:
        raise HTTPException(status_code=400, detail="Sanskrit text missing for this shloka")
        
    # Clean text for TTS
    clean_text = clean_for_tts(sanskrit_text)
    
    # Synthesize audio (Bhashini or fallback)
    try:
        filepath = await synthesize_bhashini(clean_text, shloka_id)
        return FileResponse(filepath, media_type="audio/mpeg")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS synthesis failed: {str(e)}")

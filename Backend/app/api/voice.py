import os
import uuid
from pathlib import Path
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from app.database.crud.shloka_crud import get_shloka_by_id, update_shloka_audio_url
from app.utils.text_cleaner import clean_for_tts
from app.services.voice_service import synthesize_bhashini, transcribe_bhashini
from app.services.evaluation_service import evaluate_shloka_pronunciation
from app.utils.cloudinary_helper import upload_audio_to_cloudinary
from app.utils.audio_helper import convert_to_wav, ensure_asr_dir, BASE_ASR_DIR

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
             raise Exception("Cloudinary upload returned None")
             
        # 3. Update DB
        await update_shloka_audio_url(shloka_id, cloudinary_url)
        
        return {"audio_url": cloudinary_url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS or Upload failed: {str(e)}")

@router.post("/assess")
async def assess_pronunciation(
    audio: UploadFile = File(...),
    shloka_id: str = Form(...)
):
    """
    Receives recorded user chanting, transcribes it to Sanskrit via Bhashini ASR,
    runs phonetic sequence alignment (Needleman-Wunsch) against target shloka,
    and returns word-by-word evaluation scores and overall accuracy.
    """
    # 1. Fetch target shloka
    shloka = await get_shloka_by_id(shloka_id)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")

    target_text = shloka.get("text", {}).get("sanskrit", "")
    if not target_text:
        raise HTTPException(status_code=400, detail="Sanskrit text missing for this shloka")

    # 2. Read incoming audio bytes
    raw_audio_bytes = await audio.read()
    if not raw_audio_bytes or len(raw_audio_bytes) < 100:
        raise HTTPException(status_code=400, detail="Audio recording is empty or corrupt")

    ensure_asr_dir()
    file_id = str(uuid.uuid4())
    input_ext = Path(audio.filename or "recording.webm").suffix.lower() or ".webm"
    temp_input_path = BASE_ASR_DIR / f"{file_id}_raw{input_ext}"
    temp_wav_path = BASE_ASR_DIR / f"{file_id}_norm.wav"

    audio_bytes_for_asr = raw_audio_bytes
    audio_format = "wav"

    try:
        # Save uploaded file temporarily
        with open(temp_input_path, "wb") as f:
            f.write(raw_audio_bytes)

        # Normalize to 16kHz mono WAV using ffmpeg if available
        converted = convert_to_wav(str(temp_input_path), str(temp_wav_path))
        if converted and os.path.exists(temp_wav_path):
            with open(temp_wav_path, "rb") as f:
                audio_bytes_for_asr = f.read()
            audio_format = "wav"
        else:
            # Fallback to direct bytes if already mp3 or wav
            if input_ext in [".mp3", ".wav"]:
                audio_format = input_ext.replace(".", "")
            else:
                audio_format = "wav"

        # 3. Transcribe audio to Sanskrit via Bhashini ASR
        transcription = await transcribe_bhashini(audio_bytes_for_asr, audio_format=audio_format)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Speech transcription failed: {str(e)}")
    finally:
        # Cleanup temporary files
        if os.path.exists(temp_input_path):
            try: os.remove(temp_input_path)
            except Exception: pass
        if os.path.exists(temp_wav_path):
            try: os.remove(temp_wav_path)
            except Exception: pass

    # 4. Run Phonetic Alignment and Scoring Algorithm
    evaluation_result = evaluate_shloka_pronunciation(target_text, transcription)

    return evaluation_result

import logging
import os
import uuid
from pathlib import Path
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Depends
from app.api.middleware import clerk_auth, rate_limit_route, require_authenticated_user
from app.database.crud.shloka_crud import get_shloka_by_id, update_shloka_audio_url
from app.utils.text_cleaner import clean_for_tts
from app.services.voice_service import synthesize_bhashini, transcribe_bhashini
from app.services.evaluation_service import evaluate_shloka_pronunciation
from app.utils.cloudinary_helper import upload_audio_to_cloudinary
from app.utils.audio_helper import (
    convert_to_wav,
    ensure_asr_dir,
    get_audio_duration_seconds,
    BASE_ASR_DIR,
)

router = APIRouter(
    prefix="/voice",
    tags=["Voice Engine"],
    dependencies=[Depends(require_authenticated_user)],
)
logger = logging.getLogger(__name__)

MAX_AUDIO_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
MIN_AUDIO_UPLOAD_BYTES = 100
MAX_AUDIO_DURATION_SECONDS = 60.0
UPLOAD_CHUNK_SIZE = 64 * 1024

ALLOWED_AUDIO_EXTENSIONS = {".webm", ".wav", ".mp3", ".ogg", ".m4a"}
ALLOWED_AUDIO_MIME_TYPES = {
    "audio/webm",
    "video/webm",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/mpeg",
    "audio/mp3",
    "audio/ogg",
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "application/octet-stream",
}


def _validate_audio_upload(audio: UploadFile) -> str:
    input_ext = Path(audio.filename or "").suffix.lower()
    if input_ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported audio file extension '{input_ext or 'none'}'. Allowed: {', '.join(sorted(ALLOWED_AUDIO_EXTENSIONS))}",
        )
    if audio.content_type:
        mime = audio.content_type.split(";", 1)[0].strip().lower()
        if mime not in ALLOWED_AUDIO_MIME_TYPES:
            raise HTTPException(
                status_code=415,
                detail=f"Unsupported audio MIME type '{mime}'.",
            )
    return input_ext


async def _read_upload_limited(audio: UploadFile, max_bytes: int) -> bytes:
    chunks = []
    total_bytes = 0
    while True:
        chunk = await audio.read(UPLOAD_CHUNK_SIZE)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Audio file exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB",
            )
        chunks.append(chunk)
    return b"".join(chunks)

@router.get(
    "/listen/{shloka_id}",
    dependencies=[Depends(rate_limit_route([(10, 60), (100, 86400)], "shloka audio synthesis"))],
)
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
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("TTS or upload failed for shloka %s", shloka_id)
        raise HTTPException(status_code=500, detail="Failed to generate or upload shloka audio.") from exc

@router.post(
    "/assess",
    dependencies=[Depends(rate_limit_route([(10, 60), (100, 86400)], "pronunciation assessment"))],
)
async def assess_pronunciation(
    audio: UploadFile = File(...),
    shloka_id: str = Form(...),
    auth_data = Depends(clerk_auth),
):
    """
    Receives recorded user chanting, transcribes it to Sanskrit via Bhashini ASR,
    runs phonetic sequence alignment (Needleman-Wunsch) against target shloka,
    and returns word-by-word evaluation scores and overall accuracy.
    """
    user_id = None
    if auth_data and getattr(auth_data, "decoded", None):
        user_id = auth_data.decoded.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid authentication token")

    # 1. Validate file type and read bounded audio bytes
    input_ext = _validate_audio_upload(audio)

    # 2. Fetch target shloka
    shloka = await get_shloka_by_id(shloka_id)
    if not shloka:
        raise HTTPException(status_code=404, detail="Shloka not found")

    target_text = shloka.get("text", {}).get("sanskrit", "")
    if not target_text:
        raise HTTPException(status_code=400, detail="Sanskrit text missing for this shloka")

    # 3. Read incoming audio bytes with size cap
    raw_audio_bytes = await _read_upload_limited(audio, MAX_AUDIO_UPLOAD_BYTES)
    if not raw_audio_bytes or len(raw_audio_bytes) < MIN_AUDIO_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="Audio recording is empty or corrupt")

    ensure_asr_dir()
    file_id = str(uuid.uuid4())
    temp_input_path = BASE_ASR_DIR / f"{file_id}_raw{input_ext}"
    temp_wav_path = BASE_ASR_DIR / f"{file_id}_norm.wav"

    audio_bytes_for_asr = raw_audio_bytes
    audio_format = "wav"

    try:
        # Save uploaded file temporarily
        with open(temp_input_path, "wb") as f:
            f.write(raw_audio_bytes)

        duration = get_audio_duration_seconds(str(temp_input_path))
        if duration is not None and duration > MAX_AUDIO_DURATION_SECONDS:
            raise HTTPException(
                status_code=400,
                detail=f"Audio recording exceeds maximum duration of {int(MAX_AUDIO_DURATION_SECONDS)} seconds",
            )

        # Normalize to 16kHz mono WAV using ffmpeg if available
        converted = convert_to_wav(str(temp_input_path), str(temp_wav_path))
        if converted and os.path.exists(temp_wav_path):
            if duration is None:
                duration = get_audio_duration_seconds(str(temp_wav_path))
                if duration is not None and duration > MAX_AUDIO_DURATION_SECONDS:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Audio recording exceeds maximum duration of {int(MAX_AUDIO_DURATION_SECONDS)} seconds",
                    )
            with open(temp_wav_path, "rb") as f:
                audio_bytes_for_asr = f.read()
            audio_format = "wav"
        else:
            # Fallback to direct bytes if already mp3 or wav
            if input_ext in [".mp3", ".wav"]:
                audio_format = input_ext.replace(".", "")
            else:
                audio_format = "wav"

        # 4. Transcribe audio to Sanskrit via Bhashini ASR
        transcription = await transcribe_bhashini(audio_bytes_for_asr, audio_format=audio_format)

    except HTTPException:
        raise
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Speech transcription failed for shloka %s", shloka_id)
        raise HTTPException(status_code=500, detail="Speech transcription failed.") from exc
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

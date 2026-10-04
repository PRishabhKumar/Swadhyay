import os
import base64
from pathlib import Path

# Base directory for storing audio files
BASE_AUDIO_DIR = Path("uploads/audio/tts")

def ensure_cache_dir():
    """Ensures that the TTS audio cache directory exists."""
    os.makedirs(BASE_AUDIO_DIR, exist_ok=True)

def get_audio_filepath(shloka_id: str) -> Path:
    """Returns the standardized filepath for a cached shloka audio."""
    ensure_cache_dir()
    return BASE_AUDIO_DIR / f"{shloka_id}.mp3"

def is_audio_cached(shloka_id: str) -> bool:
    """Checks if the audio file already exists for the given shloka."""
    return get_audio_filepath(shloka_id).exists()

def decode_and_save_audio(base64_audio: str, shloka_id: str) -> str:
    """Decodes a base64 audio string and saves it to the cache directory."""
    filepath = get_audio_filepath(shloka_id)
    with open(filepath, "wb") as f:
        f.write(base64.b64decode(base64_audio))
    return str(filepath)

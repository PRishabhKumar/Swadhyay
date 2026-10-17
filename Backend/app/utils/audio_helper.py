import os
import base64
import subprocess
import shutil
from pathlib import Path

# Base directories for storing audio files
BASE_TTS_DIR = Path("uploads/audio/tts")
BASE_ASR_DIR = Path("uploads/audio/asr")

def ensure_cache_dir():
    """Ensures that the TTS audio cache directory exists."""
    os.makedirs(BASE_TTS_DIR, exist_ok=True)

def ensure_asr_dir():
    """Ensures that the ASR temporary audio directory exists."""
    os.makedirs(BASE_ASR_DIR, exist_ok=True)

def get_audio_filepath(shloka_id: str) -> Path:
    """Returns the standardized filepath for a cached shloka audio."""
    ensure_cache_dir()
    return BASE_TTS_DIR / f"{shloka_id}.mp3"

def is_audio_cached(shloka_id: str) -> bool:
    """Checks if the audio file already exists for the given shloka."""
    return get_audio_filepath(shloka_id).exists()

def decode_and_save_audio(base64_audio: str, shloka_id: str) -> str:
    """Decodes a base64 audio string and saves it to the cache directory."""
    filepath = get_audio_filepath(shloka_id)
    with open(filepath, "wb") as f:
        f.write(base64.b64decode(base64_audio))
    return str(filepath)

def convert_to_wav(input_path: str, output_path: str) -> bool:
    """
    Converts any audio file (e.g. browser WebM/Opus, MP4, etc.) 
    to a standardized 16kHz mono WAV file suitable for Sanskrit ASR.
    Returns True if successful, False otherwise.
    """
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return False
        
    try:
        cmd = [
            ffmpeg_bin,
            "-y",               # Overwrite output without asking
            "-i", str(input_path),
            "-ar", "16000",      # 16 kHz sample rate
            "-ac", "1",          # Mono
            "-c:a", "pcm_s16le", # 16-bit PCM WAV
            str(output_path)
        ]
        result = subprocess.run(
            cmd, 
            stdout=subprocess.DEVNULL, 
            stderr=subprocess.PIPE, 
            timeout=15
        )
        return result.returncode == 0 and os.path.exists(output_path) and os.path.getsize(output_path) > 0
    except Exception as e:
        print(f"Error converting audio to WAV with ffmpeg: {e}")
        return False

def convert_to_wav_bytes(audio_bytes: bytes) -> bytes:
    """
    Converts in-memory audio bytes to 16kHz mono WAV bytes via ffmpeg pipe.
    Falls back to original bytes if conversion fails.
    """
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return audio_bytes
    try:
        cmd = [
            ffmpeg_bin,
            "-y",
            "-i", "pipe:0",
            "-ar", "16000",
            "-ac", "1",
            "-f", "wav",
            "pipe:1"
        ]
        res = subprocess.run(cmd, input=audio_bytes, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=15)
        if res.returncode == 0 and res.stdout:
            return res.stdout
    except Exception as e:
        print(f"In-memory WAV conversion error: {e}")
    return audio_bytes


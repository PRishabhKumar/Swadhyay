import os
import base64
import httpx
from gtts import gTTS
from app.utils.audio_helper import get_audio_filepath

BHASHINI_INFERENCE_KEY = os.getenv("BHASHINI_INFERENCE_KEY")
TTS_MODEL_ID = os.getenv("TTS_MODEL_ID")
ASR_MODEL_ID = os.getenv("ASR_MODEL_ID")

BHASHINI_PIPELINE_URL = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"

async def synthesize_bhashini(text: str, shloka_id: str) -> str:
    """
    Attempts to use Bhashini TTS for synthesis.
    Falls back to gTTS if Bhashini is unreachable or misconfigured.
    Returns the filepath of the generated audio.
    """
    filepath = get_audio_filepath(shloka_id)
    
    headers = {
        "Authorization": BHASHINI_INFERENCE_KEY or "",
        "Content-Type": "application/json"
    }
    payload = {
        "pipelineTasks": [
            {
                "taskType": "tts",
                "config": {
                    "language": {
                        "sourceLanguage": "sa"
                    },
                    "serviceId": "bhashini/bodhan/indic-tts",
                    "gender": "male"
                }
            }
        ],
        "inputData": {
            "input": [{"source": text}]
        }
    }
    
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(BHASHINI_PIPELINE_URL, headers=headers, json=payload, timeout=10.0)
            if resp.status_code == 200:
                data = resp.json()
                if 'pipelineResponse' in data and len(data['pipelineResponse']) > 0:
                    audio_content = data['pipelineResponse'][0]['audio'][0]['audioContent']
                    from app.utils.audio_helper import decode_and_save_audio
                    decode_and_save_audio(audio_content, shloka_id)
                    return str(filepath)
    except Exception as e:
        print(f"Bhashini TTS failed: {e}. Falling back to gTTS.")

    # Fallback to gTTS using 'hi' (Hindi) which works well for Sanskrit script
    print("Generating audio using gTTS fallback...")
    tts = gTTS(text=text, lang='hi')
    tts.save(filepath)
    
    return str(filepath)

async def transcribe_bhashini(audio_bytes: bytes, audio_format: str = "wav") -> str:
    """
    Transcribes spoken Sanskrit audio to Devanagari text using Bhashini ASR.
    Accepts raw audio bytes and format (e.g. 'wav', 'mp3').
    Returns transcribed Sanskrit text string.
    """
    if not BHASHINI_INFERENCE_KEY:
        raise ValueError("BHASHINI_INFERENCE_KEY is not configured in environment")

    base64_audio = base64.b64encode(audio_bytes).decode("utf-8")
    
    headers = {
        "Authorization": BHASHINI_INFERENCE_KEY,
        "Content-Type": "application/json"
    }

    # Bhashini ASR configuration with auto-routing on Sanskrit (sa)
    payload = {
        "pipelineTasks": [
            {
                "taskType": "asr",
                "config": {
                    "language": {
                        "sourceLanguage": "sa"
                    },
                    "audioFormat": audio_format
                }
            }
        ],
        "inputData": {
            "audio": [
                {
                    "audioContent": base64_audio
                }
            ]
        }
    }

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            BHASHINI_PIPELINE_URL, 
            headers=headers, 
            json=payload, 
            timeout=30.0
        )
        
        if resp.status_code != 200:
            error_msg = resp.text
            try:
                err_json = resp.json()
                error_msg = err_json.get("detail", {}).get("message", error_msg)
            except Exception:
                pass
            raise RuntimeError(f"Bhashini ASR failed with status {resp.status_code}: {error_msg}")

        data = resp.json()
        if "pipelineResponse" in data and len(data["pipelineResponse"]) > 0:
            task_resp = data["pipelineResponse"][0]
            if "output" in task_resp and len(task_resp["output"]) > 0:
                transcription = task_resp["output"][0].get("source", "").strip()
                return transcription

        raise RuntimeError("Bhashini ASR response contained no transcription output")

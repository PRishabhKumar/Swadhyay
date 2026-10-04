import os
import httpx
from gtts import gTTS
from app.utils.audio_helper import get_audio_filepath

BHASHINI_INFERENCE_KEY = os.getenv("BHASHINI_INFERENCE_KEY")
TTS_MODEL_ID = os.getenv("TTS_MODEL_ID")

async def synthesize_bhashini(text: str, shloka_id: str) -> str:
    """
    Attempts to use Bhashini TTS for synthesis.
    Falls back to gTTS if Bhashini is unreachable or misconfigured.
    Returns the filepath of the generated audio.
    """
    filepath = get_audio_filepath(shloka_id)
    
    # Try Bhashini via direct Pipeline API (if configured properly)
    url = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"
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
            resp = await client.post(url, headers=headers, json=payload, timeout=10.0)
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

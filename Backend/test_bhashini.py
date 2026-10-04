import os
import requests
from dotenv import load_dotenv

load_dotenv()

BHASHINI_INFERENCE_KEY = os.getenv("BHASHINI_INFERENCE_KEY")
TTS_MODEL_ID = os.getenv("TTS_MODEL_ID")

def test_bhashini_tts():
    url = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"
    headers = {
        "Authorization": BHASHINI_INFERENCE_KEY,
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
                    "modelId": TTS_MODEL_ID
                }
            }
        ],
        "inputData": {
            "input": [
                {
                    "source": "धृतराष्ट्र उवाच ।"
                }
            ]
        }
    }
    
    response = requests.post(url, headers=headers, json=payload)
    print("Status:", response.status_code)
    try:
        data = response.json()
        print("Response Keys:", data.keys())
        if 'pipelineResponse' in data:
            print("Success: audio content returned")
        else:
            print("Data:", data)
    except Exception as e:
        print("Error parsing JSON:", e)

if __name__ == "__main__":
    test_bhashini_tts()

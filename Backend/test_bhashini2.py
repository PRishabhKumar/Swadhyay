import os
import requests
from dotenv import load_dotenv

load_dotenv()

USER_ID = os.getenv("BHASHINI_API_KEY") 
API_KEY = os.getenv("BHASHINI_UDYAT_KEY")

def get_bhashini_pipeline():
    url = "https://meity-auth.ulcacore.in/ulca/apis/v0/model/getModelsPipeline"
    headers = {
        "userID": USER_ID,
        "ulcaApiKey": API_KEY,
        "Content-Type": "application/json"
    }
    payload = {
        "pipelineTasks": [
            {
                "taskType": "tts"
            }
        ],
        "pipelineRequestConfig": {
            "pipelineId": "64392f96daac500b55c543cd"
        }
    }
    resp = requests.post(url, headers=headers, json=payload)
    print(resp.json())

if __name__ == "__main__":
    get_bhashini_pipeline()

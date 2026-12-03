"""
Minimal test script to verify Sarvam AI API connectivity using sarvam-105b.
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from sarvamai import SarvamAI

# Load .env from the backend directory
env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

api_key = os.getenv("SARVAM_API_KEY")
if not api_key:
    raise RuntimeError("SARVAM_API_KEY not found in backend/.env")

client = SarvamAI(api_subscription_key=api_key)

response = client.chat.completions(
    model="sarvam-105b",
    messages=[
        {
            "role": "system",
            "content": "You are a helpful Sanskrit and Hindi assistant. Reply concisely in everyday, natural Hindi."
        },
        {
            "role": "user",
            "content": "Briefly explain the meaning of 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन' in 2 simple Hindi sentences."
        },
    ],
    reasoning_effort="low",
    temperature=0.2,
    max_tokens=1000,
)

print("Sarvam API Response:")
print("-" * 50)
print(response.choices[0].message.content)
print("-" * 50)
print("Finish reason:", response.choices[0].finish_reason)

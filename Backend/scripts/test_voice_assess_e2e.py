import sys
import asyncio
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

import httpx
from app.main import app
from app.database.mongodb.connection import connect_to_db, get_db

async def run_e2e_test():
    print("=" * 60)
    print("TESTING /voice/assess END-TO-END PIPELINE")
    print("=" * 60)

    await connect_to_db()
    db = get_db()
    shloka = await db['shlokas'].find_one()
    assert shloka, "Database must have at least one shloka"
    
    shloka_id = str(shloka['_id'])
    sanskrit_text = shloka.get('text', {}).get('sanskrit', '')
    print(f"Target Shloka ID: {shloka_id}")
    print(f"Target Text: {sanskrit_text[:50]}...")

    # Load test audio file
    audio_path = backend_dir.parent / "Recordings for testing Bhashini" / "Durga mantra.mp3"
    assert audio_path.exists(), f"Audio file not found at {audio_path}"
    
    with open(audio_path, "rb") as f:
        audio_bytes = f.read()
    print(f"Loaded test audio: {len(audio_bytes)} bytes")

    # Use ASGI transport to test FastAPI directly in-process
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        print("\nSending POST /voice/assess request...")
        files = {
            "audio": ("durga_mantra.mp3", audio_bytes, "audio/mpeg")
        }
        data = {
            "shloka_id": shloka_id
        }
        
        response = await client.post("/voice/assess", files=files, data=data, timeout=40.0)
        print(f"HTTP Status: {response.status_code}")
        
        if response.status_code != 200:
            print("Response error:", response.text)
            sys.exit(1)
            
        result = response.json()
        print("\n--- Assessment Result Received ---")
        print(f"Overall Accuracy: {result.get('overall_accuracy')}%")
        print(f"Transcribed Text: {result.get('transcription')}")
        print(f"Total Target Words: {result.get('target_words_count')}")
        print(f"Pure (Correct): {result.get('correct_count')}")
        print(f"Minor Deviations: {result.get('mispronounced_count')}")
        print(f"Needs Practice: {result.get('incorrect_count')}")
        print("\nFirst 3 Word Evaluations:")
        for ev in result.get('evaluations', [])[:3]:
            print(f"  - Target: {ev['word']} ({ev.get('target_iast')}) | Spoken: {ev['spoken']} ({ev.get('spoken_iast')}) | Score: {ev['score']}% [{ev['status']}]")

        assert "overall_accuracy" in result
        assert "evaluations" in result
        assert len(result["evaluations"]) > 0

    print("\n[SUCCESS] /voice/assess END-TO-END TEST PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    asyncio.run(run_e2e_test())

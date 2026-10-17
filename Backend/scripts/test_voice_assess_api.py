import asyncio
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

from dotenv import load_dotenv
load_dotenv()

from app.database.mongodb.connection import connect_to_db, close_connection
from app.database.crud.shloka_crud import get_shlokas
from app.main import app
import httpx

async def test_assess():
    print("=" * 60)
    print("TESTING POST /voice/assess ENDPOINT")
    print("=" * 60)

    await connect_to_db()
    shlokas = await get_shlokas(skip=0, limit=1)
    if not shlokas:
        print("No shlokas found in DB to test with.")
        await close_connection()
        return

    test_shloka = shlokas[0]
    shloka_id = test_shloka["id"]
    print(f"Target Shloka: {test_shloka.get('source')} Ch{test_shloka.get('chapter')} v{test_shloka.get('verse')}")
    print(f"Sanskrit Text: {test_shloka['text']['sanskrit']}")

    # Use sample audio file
    audio_path = os.path.join(os.path.dirname(__file__), "..", "..", "Recordings for testing Bhashini", "Ganpati 12 names shloka.mp3")
    with open(audio_path, "rb") as f:
        audio_content = f.read()

    # Test via httpx AsyncClient
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        files = {
            "audio": ("recording.mp3", audio_content, "audio/mpeg")
        }
        data = {
            "shloka_id": shloka_id
        }
        print("\nSending POST /voice/assess...")
        resp = await client.post("/voice/assess", files=files, data=data, timeout=40.0)
        print("Status code:", resp.status_code)
        if resp.status_code == 200:
            result = resp.json()
            print("\nAssessment Overall Accuracy:", result.get("overall_accuracy"))
            print("Transcription:", result.get("transcription"))
            print(f"Evaluations ({len(result.get('evaluations', []))} words):")
            for ev in result.get("evaluations", [])[:5]:
                print(f"   {ev['word']} -> spoken: {ev['spoken']} | {ev['status']} ({ev['score']}%)")
            print(" POST /voice/assess PASSED SUCCESSFULLY!")
        else:
            print("Error response:", resp.text)

    await close_connection()

if __name__ == "__main__":
    asyncio.run(test_assess())

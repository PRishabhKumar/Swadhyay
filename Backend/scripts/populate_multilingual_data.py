"""
Multilingual Shloka Content Population Script
=============================================
This script iterates through all shlokas in the MongoDB database, generates a
word-by-word breakdown (Padapatha) and overall meaning in the target Indian language
via Gemini/Gemma, and updates the database.

Key Features:
- Supported languages: Hindi, Telugu, Tamil, Marathi (defaults to Hindi).
- 1-call generation: Both word-by-word breakdown and overall meaning are generated
  in a single LLM API call per shloka.
- Accessible language: Prompts the model to use natural, everyday, conversational
  language that is easy for common readers to understand without archaic or pedantic
  Sanskritized words, while maintaining maturity and avoiding patronizing detours.
- Resumable & Idempotent: Checks MongoDB for shlokas missing the target language's
  breakdown/meaning, so it can be stopped at any time (Ctrl+C) and resumed later.
- API Safety: Enforces a strict 10-second cooldown timer between API calls to prevent
  rate limit exhaustion or API abuse.

Usage:
    # Run for Hindi (default):
    python scripts/populate_multilingual_data.py

    # Run for another supported language:
    python scripts/populate_multilingual_data.py --lang telugu
    python scripts/populate_multilingual_data.py --lang tamil
    python scripts/populate_multilingual_data.py --lang marathi

    # Optional flags:
    python scripts/populate_multilingual_data.py --lang hindi --limit 5   # Test run on first 5 pending
    python scripts/populate_multilingual_data.py --lang hindi --force     # Re-generate all, even if populated
"""

import asyncio
import argparse
import os
import sys
import time

# Add parent directory (Backend) to sys.path so we can import 'app' modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database.mongodb.connection import connect_to_db, close_connection, get_db
from app.services.llm_service import generate_multilingual_shloka_data

# Configuration
SUPPORTED_LANGUAGES = ["hindi", "telugu", "tamil", "marathi"]
DEFAULT_LANGUAGE = "hindi"
API_COOLDOWN_SECONDS = 10  # 10s cooldown between API calls to avoid API abuse


def build_filter_query(target_lang: str, force: bool = False) -> dict:
    """
    Constructs the MongoDB query to find shlokas requiring translation.
    If force is True, selects all shlokas with valid Sanskrit text.
    Otherwise, selects shlokas where the target language translation is missing or incomplete.
    """
    base_query = {
        "text.sanskrit": {"$exists": True, "$ne": ""}
    }

    if force:
        return base_query

    # Target language is missing or has empty breakdown / missing overall_meaning
    base_query["$or"] = [
        {f"translations.{target_lang}": {"$exists": False}},
        {f"translations.{target_lang}.breakdown": {"$exists": False}},
        {f"translations.{target_lang}.breakdown": {"$size": 0}},
        {f"translations.{target_lang}.overall_meaning": {"$exists": False}},
        {f"translations.{target_lang}.overall_meaning": ""},
    ]
    return base_query


async def populate_multilingual_content(target_lang: str = DEFAULT_LANGUAGE, force: bool = False, limit: int = 0):
    """
    Main orchestration function to query shlokas, call the LLM pipeline,
    and persist multilingual content to MongoDB.
    """
    target_lang = target_lang.lower().strip()
    if target_lang not in SUPPORTED_LANGUAGES:
        print(f"Error: '{target_lang}' is not in supported languages: {SUPPORTED_LANGUAGES}")
        return

    print("=" * 75)
    print(f"SWADHYAY MULTILINGUAL CONTENT POPULATION PIPELINE")
    print(f"Target Language : {target_lang.upper()}")
    print(f"API Cooldown    : {API_COOLDOWN_SECONDS} seconds between LLM calls")
    print(f"Force Mode      : {'ENABLED (re-processing all)' if force else 'DISABLED (incremental/resumable)'}")
    if limit > 0:
        print(f"Limit           : First {limit} shlokas only")
    print("=" * 75)

    # 1. Connect to Database
    print("\n[1/3] Connecting to MongoDB...")
    await connect_to_db()
    db = get_db()
    print("✓ Successfully connected to MongoDB.")

    # 2. Inspect Records
    total_in_db = await db["shlokas"].count_documents({"text.sanskrit": {"$exists": True, "$ne": ""}})
    filter_query = build_filter_query(target_lang, force=force)
    pending_count = await db["shlokas"].count_documents(filter_query)
    already_done = total_in_db - pending_count

    print(f"\n[2/3] Inspecting Database Records for '{target_lang}':")
    print(f"  • Total shlokas in DB      : {total_in_db}")
    print(f"  • Already populated        : {already_done}")
    print(f"  • Pending to process       : {pending_count}")

    if pending_count == 0:
        print(f"\n✓ All {total_in_db} shlokas already have '{target_lang}' content populated! Nothing to do.")
        await close_connection()
        return

    to_process_count = min(pending_count, limit) if limit > 0 else pending_count
    print(f"\n[3/3] Starting generation for {to_process_count} shloka(s)...")
    print("Note: You can press Ctrl+C at any time to pause. Progress is saved after every shloka.\n")

    # Fetch only needed fields upfront into memory to avoid MongoDB CursorNotFound timeouts on long runs
    projection = {"_id": 1, "source": 1, "chapter": 1, "verse": 1, "text.sanskrit": 1}
    cursor = db["shlokas"].find(filter_query, projection).sort("_id", 1)
    if limit > 0:
        cursor = cursor.limit(limit)
    pending_shlokas = await cursor.to_list(length=None)

    success_count = 0
    failure_count = 0
    current_index = 0

    start_time = time.time()

    try:
        for shloka in pending_shlokas:
            current_index += 1
            shloka_id = shloka["_id"]
            source = shloka.get("source", "Unknown Scripture")
            chapter = shloka.get("chapter", 1)
            verse = shloka.get("verse", 1)
            sanskrit_text = shloka.get("text", {}).get("sanskrit", "").strip()

            header = f"[{current_index}/{to_process_count}] {source} (Ch {chapter}, v {verse})"
            print("-" * 75)
            print(f"{header} | ID: {shloka_id}")
            print(f"Sanskrit snippet : {sanskrit_text[:60]}...")

            # Call the LLM with accessible tone instructions
            print(f"  → Generating breakdown & meaning in {target_lang.capitalize()}...")
            call_start = time.time()
            data = await generate_multilingual_shloka_data(sanskrit_text, target_language=target_lang)
            call_duration = round(time.time() - call_start, 2)

            if not data or not data.get("breakdown") or not data.get("overall_meaning"):
                print(f"  ✗ [FAILED] Model returned incomplete data after {call_duration}s. Skipping.")
                failure_count += 1
            else:
                breakdown = data.get("breakdown", [])
                overall_meaning = data.get("overall_meaning", "").strip()

                print(f"  ✓ [SUCCESS] Generated in {call_duration}s:")
                print(f"    • Breakdown parts: {len(breakdown)}")
                print(f"    • Meaning snippet: {overall_meaning[:80]}...")

                # Atomically update the target language under translations object
                update_result = await db["shlokas"].update_one(
                    {"_id": shloka_id},
                    {
                        "$set": {
                            f"translations.{target_lang}": {
                                "overall_meaning": overall_meaning,
                                "breakdown": breakdown,
                            }
                        }
                    }
                )

                if update_result.modified_count > 0 or update_result.matched_count > 0:
                    print(f"  ✓ Saved to MongoDB (field: translations.{target_lang})")
                    success_count += 1
                else:
                    print("  ⚠ Warning: MongoDB matched 0 records for update.")
                    failure_count += 1

            # Check if this was the last item; if not, enforce the 10-second cooldown
            if current_index < to_process_count:
                print(f"  ⏳ Cooldown: Sleeping for {API_COOLDOWN_SECONDS}s to respect API limits...")
                await asyncio.sleep(API_COOLDOWN_SECONDS)

            print()

    except (KeyboardInterrupt, asyncio.CancelledError):
        print("\n\n" + "!" * 75)
        print("⚠ PROCESS INTERRUPTED BY USER (Ctrl+C).")
        print("All previously processed shlokas remain safely saved in the database.")
        print("Run this script again anytime to resume from where you stopped.")
        print("!" * 75)

    except Exception as e:
        print(f"\n✗ Unexpected pipeline error: {str(e)}")

    finally:
        total_time = round(time.time() - start_time, 2)
        print("\n" + "=" * 75)
        print("RUN SUMMARY")
        print("=" * 75)
        print(f"Language              : {target_lang.upper()}")
        print(f"Processed this run    : {current_index}")
        print(f"Successfully updated  : {success_count}")
        print(f"Failed / Skipped      : {failure_count}")
        print(f"Total time elapsed    : {total_time}s")
        print("=" * 75)

        await close_connection()


def main():
    parser = argparse.ArgumentParser(
        description="Populate multilingual breakdown and overall meaning for shlokas in MongoDB."
    )
    parser.add_argument(
        "--lang",
        type=str,
        default=DEFAULT_LANGUAGE,
        choices=SUPPORTED_LANGUAGES,
        help=f"Target language to generate. Options: {', '.join(SUPPORTED_LANGUAGES)} (default: {DEFAULT_LANGUAGE})"
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-generate and overwrite content even if already populated in the DB."
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=0,
        help="Limit number of shlokas to process in this run (0 = all pending)."
    )

    args = parser.parse_args()

    try:
        asyncio.run(
            populate_multilingual_content(
                target_lang=args.lang,
                force=args.force,
                limit=args.limit
            )
        )
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

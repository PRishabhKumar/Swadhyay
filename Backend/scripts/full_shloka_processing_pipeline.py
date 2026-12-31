"""
Unified Shloka Processing Pipeline
This script reads JSON files from data/processed/, processes each shloka through:
1. Breakdown generation (word-wise analysis)
2. Embedding generation (semantic vectors)
3. Overall meaning generation (via LLM)
4. Storage in MongoDB

Usage:
    python scripts/full_shloka_processing_pipeline.py [--input-dir data/processed/] [--force]
"""

import asyncio
import json
import os
import sys
import time
from pathlib import Path

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database.mongodb.connection import connect_to_db, close_connection
from app.database.crud.shloka_crud import create_shloka
from app.services.llm_service import get_shloka_breakdown, generate_overall_meaning
from app.services.vector_service import generate_embedding

# Configuration
# NOTE: This path is relative to the Backend directory (where the script runs from)
FILE_PATH = r"data/processed/Shri Suktam.json"  # Path of the folder to be processed
DELAY_BETWEEN_SHLOKAS = 12  # keeps two model calls per shloka below Groq's 10 RPM limit


def load_json_file(filepath: str) -> list:
    """Load shlokas from a single JSON file."""
    if not os.path.exists(filepath):
        print(f"Error: File {filepath} not found.")
        return []
    
    if not filepath.endswith('.json'):
        print(f"Error: File must be a JSON file.")
        return []
    
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            data = json.load(f)
            print(f"✓ Loaded {filepath} ({len(data)} shlokas)")
            return data
    except Exception as e:
        print(f"✗ Error reading {filepath}: {e}")
        return []


async def process_shloka(shloka: dict, index: int, total: int) -> dict:
    """
    Process a single shloka through the full pipeline.
    
    Steps:
    1. Extract Sanskrit text
    2. Generate word-wise breakdown
    3. Generate semantic embedding
    4. Generate overall meaning
    5. Return enriched shloka
    """
    try:
        source = shloka.get("source", "Unknown")
        chapter = shloka.get("chapter", 1)
        verse = shloka.get("verse", 1)
        sanskrit_text = shloka.get("text", {}).get("sanskrit", "")
        english_text = shloka.get("text", {}).get("english", "")
        
        print(f"\n[{index}/{total}] Processing: {source} Ch{chapter} v{verse}")
        
        if not sanskrit_text:
            print(f"  ✗ Skipped: Missing Sanskrit text")
            return None
        
        # Step 1: Generate breakdown
        print(f"  → Generating word-wise breakdown...")
        breakdown = await get_shloka_breakdown(sanskrit_text)
        if breakdown:
            shloka["breakdown"] = breakdown
            print(f"  ✓ Breakdown complete ({len(breakdown)} words)")
        else:
            print(f"  ⚠ Breakdown failed, continuing...")
            shloka["breakdown"] = []
        
        # Wait to respect rate limits
        await asyncio.sleep(1)
        
        # Step 2: Generate overall meaning
        print(f"  → Generating overall meaning...")
        meaning = await generate_overall_meaning(sanskrit_text, english_text)
        if meaning:
            shloka["overall_meaning"] = meaning
            print(f"  ✓ Meaning: {meaning[:60]}...")
        else:
            print(f"  ⚠ Meaning generation failed, using empty string...")
            shloka["overall_meaning"] = ""
        
        # Wait to respect rate limits
        await asyncio.sleep(1)
        
        # Step 3: Generate embedding
        print(f"  → Generating semantic embedding...")
        combined_text = f"{sanskrit_text} {english_text} {shloka.get('overall_meaning', '')}"
        embedding = await generate_embedding(combined_text)
        if embedding:
            shloka["embedding"] = embedding
            print(f"  ✓ Embedding complete (3072 dimensions)")
        else:
            print(f"  ⚠ Embedding failed, continuing without it...")
            shloka["embedding"] = None
        
        return shloka
        
    except Exception as e:
        print(f"  ✗ Error processing shloka: {str(e)}")
        return None


async def store_shloka_in_db(shloka: dict) -> bool:
    """Store the processed shloka in MongoDB."""
    try:
        result = await create_shloka(shloka)
        return result is not None
    except Exception as e:
        print(f"    ✗ DB Storage failed: {str(e)}")
        return False


async def run_pipeline(filepath: str = FILE_PATH, skip_existing: bool = True):
    """
    Main pipeline orchestrator.
    
    Args:
        filepath: Path to the JSON file to process
        skip_existing: If True, skip shlokas that might already be in DB
    """
    print("=" * 70)
    print("UNIFIED SHLOKA PROCESSING PIPELINE")
    print("=" * 70)
    
    # Load shlokas from the specified JSON file
    print(f"\nStep 1: Loading JSON file from {filepath}...")
    all_shlokas = load_json_file(filepath)
    
    if not all_shlokas:
        print("No shlokas to process. Exiting.")
        return
    
    print(f"\nLoaded {len(all_shlokas)} total shlokas for processing.")
    
    # Connect to database
    print("\nStep 2: Connecting to MongoDB...")
    await connect_to_db()
    print("✓ Connected to MongoDB")
    
    # Process each shloka
    print("\nStep 3: Processing shlokas through pipeline...")
    success_count = 0
    failure_count = 0
    
    for index, shloka in enumerate(all_shlokas, 1):
        try:
            # Process the shloka (breakdown, meaning, embedding)
            processed_shloka = await process_shloka(shloka, index, len(all_shlokas))
            
            if processed_shloka:
                # Store in database
                print(f"  → Storing in MongoDB...")
                if await store_shloka_in_db(processed_shloka):
                    print(f"  ✓ Successfully stored in DB")
                    success_count += 1
                else:
                    print(f"  ✗ Failed to store in DB")
                    failure_count += 1
            else:
                failure_count += 1
            
            # Respectful delay between requests
            await asyncio.sleep(DELAY_BETWEEN_SHLOKAS)
            
        except Exception as e:
            print(f"  ✗ Unexpected error: {str(e)}")
            failure_count += 1
            await asyncio.sleep(DELAY_BETWEEN_SHLOKAS)
    
    # Disconnect from database
    await close_connection()
    
    # Summary
    print("\n" + "=" * 70)
    print("PIPELINE COMPLETE - SUMMARY")
    print("=" * 70)
    print(f"Total shlokas processed: {len(all_shlokas)}")
    print(f"✓ Successfully stored: {success_count}")

    print(f"✗ Failed: {failure_count}")
    print("=" * 70)


def main():
    """Entry point for the script."""
    filepath = FILE_PATH
    # Use the FILE_PATH variable defined at the top
    
    print(f"Processing file: {filepath}\n")
    
    # Run the pipeline
    try:
        asyncio.run(run_pipeline(filepath, skip_existing=True))
    except KeyboardInterrupt:
        print("\n\n⚠ Pipeline interrupted by user.")
    except Exception as e:
        print(f"\n\n✗ Fatal error: {str(e)}")
        sys.exit(1)


if __name__ == "__main__":
    main()

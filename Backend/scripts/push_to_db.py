import os
import json
import requests
import time

# --- CONFIGURATION ---
BASE_URL = "http://localhost:8000"
PROCESSED_DIR = "data/processed/"
# ---------------------

def push_data():
    if not os.path.exists(PROCESSED_DIR):
        print(f"Error: Directory {PROCESSED_DIR} not found.")
        return

    json_files = [f for f in os.listdir(PROCESSED_DIR) if f.endswith('.json')]
    
    if not json_files:
        print("No processed JSON files found to upload.")
        return

    total_shlokas = 0
    total_files = len(json_files)
    
    print(f"Starting migration of {total_files} files...\n")

    for index, filename in enumerate(json_files):
        filepath = os.path.join(PROCESSED_DIR, filename)
        
        with open(filepath, 'r', encoding='utf-8') as f:
            try:
                data = json.load(f)
            except Exception as e:
                print(f"Error reading {filename}: {e}")
                continue

        print(f"[{index+1}/{total_files}] Processing {filename} ({len(data)} verses)...")
        
        file_success_count = 0
        file_fail_count = 0

        for shloka in data:
            try:
                # The shloka object in our JSON already matches the DB model
                response = requests.post(f"{BASE_URL}/shloka/add", json=shloka, timeout=10)
                
                if response.status_code == 200:
                    file_success_count += 1
                    total_shlokas += 1
                else:
                    print(f"  Failed verse {shloka.get('verse')}: {response.text}")
                    file_fail_count += 1
            except Exception as e:
                print(f"  Error sending verse {shloka.get('verse')}: {e}")
                file_fail_count += 1

        print(f"  Summary for {filename}: {file_success_count} success, {file_fail_count} failed.\n")

    print("--- MIGRATION COMPLETE ---")
    print(f"Total Shlokas added to DB: {total_shlokas}")
    print("--------------------------")

if __name__ == "__main__":
    # Check if server is running
    try:
        requests.get(BASE_URL, timeout=2)
    except requests.exceptions.ConnectionError:
        print(f"WARNING: It looks like the server at {BASE_URL} is not running.")
        print("Please start your FastAPI server before running this script.")
        # We continue anyway in case the root endpoint is just not defined but the server is up
    
    push_data()

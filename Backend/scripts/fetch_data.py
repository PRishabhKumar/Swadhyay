import os
import re
import json
import requests
from bs4 import BeautifulSoup
from indic_transliteration import sanscript

# order of links : [, , , , , ]
TARGET_URLS = {
    "Bhagwad Gita" : "https://sanskritdocuments.org/doc_giitaa/bhagvadnew.html",
    "Vishnu Sahasranaam" : "https://sanskritdocuments.org/doc_vishhnu/vsahasranew.html",
    "Shiv Tandav Stotram" : "https://sanskritdocuments.org/doc_shiva/shivtAND.html",
    "Shiv Mahimna Stotram" : "https://sanskritdocuments.org/doc_shiva/shivamahimean.html",
    "Mahishasur Mardini Stotram" : "https://sanskritdocuments.org/doc_devii/mahisha.html",
    "Rudrashtakam" : "https://sanskritdocuments.org/doc_shiva/rudra8.html",
    "Suryashtakam" : "https://www.vignanam.org/hindi/suryashtakam.html",
    "Aaditya Hridayam" : "https://www.vignanam.org/hindi/aditya-hrudayam.html",
    "Shri Suktam": "https://sanskritdocuments.org/doc_veda/s-sukta.html",
    "Purusha Suktam":"https://sanskritdocuments.org/doc_veda/puruSukta.html",
    "Hiranya Suktam":"https://sanskritdocuments.org/doc_veda/hiraNyagarbhasUktam.html",
    "Poumanya Suktam":""
}

# Destination directory for processed JSONs
OUTPUT_DIR = "data/processed/"
# --------------------------

# Heuristics: Detecting Sanskrit (either IAST or Devanagari)
SANSKRIT_IAST = re.compile(r'[āīūṛḷṅñṭḍṇśṣḥṃ]', re.IGNORECASE)
SANSKRIT_DEVANAGARI = re.compile(r'[\u0900-\u097F]')

# Pattern for verse numbers like ".. 1 ..", "(1)", "1.", etc.
VERSE_MARKER = re.compile(r'(\d+)')

def is_sanskrit(line):
    """Checks if a line is likely Sanskrit (IAST or Devanagari)."""
    # Remove metadata/header noise
    if any(x in line.lower() for x in ["introduction", "translation", "legend", "chapter", "produced by", "latest update"]):
        return False
    # Check for diacritic density or Devanagari characters
    return bool(SANSKRIT_IAST.search(line)) or bool(SANSKRIT_DEVANAGARI.search(line))

def clean_text(text):
    """Standardizes whitespace and removes extra periods."""
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_page(raw_text, source_name):
    """
    Groups lines into Shloka objects using a state machine.
    Detects if the source is Devanagari or IAST and transliterates accordingly.
    """
    lines = raw_text.splitlines()
    shlokas = []
    
    current_sanskrit_lines = []
    current_english_lines = []
    current_verse_num = 1
    
    state = "SEARCHING" # SEARCHING, COLLECTING_SHLOKA, COLLECTING_MEANING

    for line in lines:
        line = line.strip()
        if not line:
            continue
            
        sk_type = "NONE"
        if SANSKRIT_DEVANAGARI.search(line):
            sk_type = "DEVANAGARI"
        elif SANSKRIT_IAST.search(line):
            sk_type = "IAST"
        
        is_sk = (sk_type != "NONE") and not any(x in line.lower() for x in ["introduction", "translation", "legend", "produced by"])

        if state == "SEARCHING":
            if is_sk:
                current_sanskrit_lines.append(line)
                state = "COLLECTING_SHLOKA"
                
        elif state == "COLLECTING_SHLOKA":
            if is_sk:
                current_sanskrit_lines.append(line)
                # Check for verse markers (1), .. 1 .. etc.
                if VERSE_MARKER.search(line):
                    markers = VERSE_MARKER.findall(line)
                    current_verse_num = int(markers[-1])
                    state = "COLLECTING_MEANING"
            else:
                current_english_lines.append(line)
                state = "COLLECTING_MEANING"
                
        elif state == "COLLECTING_MEANING":
            if is_sk:
                # Package current shloka
                orig_text = clean_text(" ".join(current_sanskrit_lines))
                # Remove markers from the text
                orig_text = re.sub(r'\.* \d+ \.*|\(\d+\)', '', orig_text).strip()
                
                # Logical assignment:
                # If source was Devanagari, it goes to 'sanskrit', we generate 'IAST' for 'english'
                # If source was IAST, it goes to 'english', we generate 'Devanagari' for 'sanskrit'
                if SANSKRIT_DEVANAGARI.search(orig_text):
                    sanskrit_script = orig_text
                    iast_script = sanscript.transliterate(orig_text, sanscript.DEVANAGARI, sanscript.IAST)
                else:
                    iast_script = orig_text
                    sanskrit_script = sanscript.transliterate(orig_text, sanscript.IAST, sanscript.DEVANAGARI)

                shlokas.append({
                    "source": source_name,
                    "chapter": 1,
                    "verse": current_verse_num,
                    "text": {
                        "sanskrit": sanskrit_script,
                        "english": iast_script
                    },
                    "breakdown": [],
                    "overall_meaning": clean_text(" ".join(current_english_lines))
                })
                
                # Reset for next
                current_sanskrit_lines = [line]
                current_english_lines = []
                current_verse_num += 1
                state = "COLLECTING_SHLOKA"
            else:
                current_english_lines.append(line)

    # Package last shloka if exists
    if current_sanskrit_lines:
        orig_text = clean_text(" ".join(current_sanskrit_lines))
        orig_text = re.sub(r'\.* \d+ \.*|\(\d+\)', '', orig_text).strip()
        if SANSKRIT_DEVANAGARI.search(orig_text):
            sanskrit_script = orig_text
            iast_script = sanscript.transliterate(orig_text, sanscript.DEVANAGARI, sanscript.IAST)
        else:
            iast_script = orig_text
            sanskrit_script = sanscript.transliterate(orig_text, sanscript.IAST, sanscript.DEVANAGARI)

        shlokas.append({
            "source": source_name,
            "chapter": 1,
            "verse": current_verse_num,
            "text": {
                "sanskrit": sanskrit_script,
                "english": iast_script
            },
            "breakdown": [],
            "overall_meaning": clean_text(" ".join(current_english_lines))
        })

    return shlokas

def main():
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)

    for key in list(TARGET_URLS.keys())[-4:]:
        try:
            print(f"\n--- Fetching: {key} ---")            
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
                'Accept-Encoding': 'gzip, deflate, br',
                'DNT': '1',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1',
            }
            response = requests.get(TARGET_URLS[key], headers=headers, timeout=15)
            response.raise_for_status()
            response.encoding = 'utf-8'  # FIX: Force UTF-8 encoding
            
            # Extract title and text
            soup = BeautifulSoup(response.text, 'html.parser')
            title = soup.title.string if soup.title else TARGET_URLS[key].split('/')[-1]
            title = title.split('|')[0].strip() # Clean titles like "Shiva Mahimna | Sanskrit Docs"
            
            raw_content = soup.find('pre').text if soup.find('pre') else soup.get_text()
            
            # DEBUG OUTPUT
            print(f"DEBUG: Raw content length: {len(raw_content)}")
            print(f"DEBUG: First 1000 chars:\n{raw_content[:1000]}")
            print(f"DEBUG: Has <pre> tag: {soup.find('pre') is not None}")
            
            print(f"Parsing '{title}'...")
            processed_data = parse_page(raw_content, title)
            
            # Save to JSON
            filename = f"{key}.json"
            output_path = os.path.join(OUTPUT_DIR, filename)
            
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(processed_data, f, ensure_ascii=False, indent=2)
                
            print(f"SUCCESS: Saved {len(processed_data)} verses to {output_path}")

        except Exception as e:
            print(f"ERROR processing {TARGET_URLS[key]}: {e}")

if __name__ == "__main__":
    main()
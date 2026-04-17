from indic_transliteration import sanscript
import re

def detect_script(text: str) -> str:
    """
    Detects if the input text is Devanagari or IAST/Latin.
    Devanagari range: \u0900-\u097F
    """
    if re.search(r'[\u0900-\u097F]', text):
        return "devanagari"
    return "iast"

# function to convert devanagri to IAST
def convert_to_iast(text : str) -> str:
    return sanscript.transliterate(text, sanscript.DEVANAGARI, sanscript.IAST)

# function to convert IAST to devanagri
def convert_to_devanagri(text : str) -> str:
    return sanscript.transliterate(text, sanscript.IAST, sanscript.DEVANAGARI)

def auto_transliterate(text: str, target: str = None) -> str:
    """
    Transliterates text automatically based on detection if target is missing.
    """
    source = detect_script(text)
    
    if not target:
        # Default to the "other" script
        target = "iast" if source == "devanagari" else "devanagari"
    
    if target == "iast":
        if source == "iast": return text # Already in IAST
        return convert_to_iast(text)
    elif target == "devanagari":
        if source == "devanagari": return text # Already in Devanagari
        return convert_to_devanagri(text)
    
    return text



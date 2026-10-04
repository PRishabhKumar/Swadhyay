import re

def _strip_bracket_contents(text: str) -> str:
    """
    Removes anything inside round (), square [], or curly {} brackets,
    including the brackets themselves. Handles nested brackets too.
    """
    # Remove content in round brackets (including Devanagari inside)
    text = re.sub(r'\([^)]*\)', '', text)
    # Remove content in square brackets
    text = re.sub(r'\[[^\]]*\]', '', text)
    # Remove content in curly brackets
    text = re.sub(r'\{[^}]*\}', '', text)
    return text

def clean_for_display(text: str) -> str:
    """
    Cleans Sanskrit text for display on screen.
    Removes bracket-enclosed content (like pronunciation hints) 
    but keeps everything else including dandas.
    """
    if not text:
        return ""
    text = _strip_bracket_contents(text)
    # Collapse multiple spaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def clean_for_tts(text: str) -> str:
    """
    Cleans raw Sanskrit text for Text-to-Speech engines.
    Removes bracket content, numbers, English chars but keeps introductory 
    markers like "धृतराष्ट्र उवाच" and dandas ("।", "॥") for natural pauses.
    """
    if not text:
        return ""

    # Remove anything inside brackets (e.g., pronunciation hints)
    text = _strip_bracket_contents(text)

    # Remove numbers (English and Devanagari)
    text = re.sub(r'[\d०-९]', '', text)
    
    # Remove remaining English characters and stray bracket chars
    text = re.sub(r'[a-zA-Z\(\)\[\]\{\}]', '', text)
    
    # Remove dandas completely (both single and double dandas)
    text = re.sub(r'[।॥]', ' ', text)
    
    # Collapse multiple spaces
    text = re.sub(r'\s+', ' ', text).strip()
    
    return text

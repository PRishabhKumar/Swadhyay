from google import genai
from google.genai import types
from typing import List, Optional
import json
import os
import asyncio
import re
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure GenAI Client
api_key = os.getenv("GEMINI_API")
if not api_key:
    print("Warning: GEMINI_API key not found in .env file")
    client = None
else:
    client = genai.Client(api_key=api_key)

model_name = "gemma-4-31b-it"

def clean_shloka_text(text: str) -> str:
    """
    Strips preambles and introductory text to focus the LLM on the actual shloka.
    """
    preambles = [
        r"^śrīmadbhagavadgītā\s*\|\|",
        r"oṃ śrī paramātmane namaḥ\s*\|\|",
        r"atha śrīmadbhagavadgītā\s*\|\|",
        r"atha prathamo'dhyāyaḥ\s*\|",
        r"arjunaviṣādayogaḥ\s*",
        r"श्रीमद्भगवद्गीता ॥",
        r"ॐ श्री परमात्मने नमः ॥",
        r"अथ श्रीमद्भगवद्गीता ॥",
        r"अथ प्रथमोऽध्यायः ।",
        r"अर्जुनविषादयोगः"
    ]
    
    cleaned = text
    for p in preambles:
        cleaned = re.sub(p, "", cleaned, flags=re.IGNORECASE).strip()
    
    # Match anything that isn't a space or specific Sanskrit punctuation before the speaker tags
    speaker_match = re.search(r"([^\s|]+ uvāca\s*\||[^\s।]+ उवाच ।)", cleaned)
    if speaker_match:
        cleaned = cleaned[speaker_match.start():]
        
    return cleaned.strip()

def extract_json_from_text(text: str) -> Optional[str]:
    """Extracts JSON content from a potentially verbose model response."""
    # Try to find JSON block ```json ... ```
    json_block_match = re.search(r"```json\s*([\s\S]*?)\s*```", text)
    if json_block_match:
        return json_block_match.group(1).strip()
    
    # Try to find anything between the first [ and last ]
    bracket_match = re.search(r"(\[[\s\S]*\])", text)
    if bracket_match:
        return bracket_match.group(1).strip()
    
    return text.strip()

async def get_shloka_breakdown(text: str) -> List[dict]:
    if not client:
        return []

    cleaned_text = clean_shloka_text(text)
    
    system_instruction = """
    You are an expert Sanskrit grammarian. Analyze the Sanskrit shloka and provide a word-by-word breakdown (Padapatha).
    
    RULES:
    1. Break the entire shloka into logical chunks or words.
    2. For each chunk, provide:
       - 'part': incrementing integer starting from 1
       - 'sanskrit_chunk': The word in Devanagari.
       - 'english_chunk': The English meaning of that logical part.
       - 'word_meanings': A list of objects with 'word' and 'meaning'.
    3. Ensure that no Sanskrit word is truncated.
    4. If a word is part of a compound (Sandhi), provide the split words (Vichheda) in the word_meanings array.
    5. Always verify that the sanskrit_chunk contains complete, grammatically valid words.
    6. Return ONLY a valid JSON list of objects.
    """

    user_prompt = f"Analyze the following shloka and return the breakdown in JSON format:\n{cleaned_text}"
    
    try:
        # Use gemma-4-31b-it with Thinking capability
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            thinking_config=types.ThinkingConfig(thinking_level="HIGH"),
            temperature=0.1
        )

        # Generate response
        response = await asyncio.to_thread(
            client.models.generate_content,
            model=model_name,
            contents=user_prompt,
            config=config
        )
        
        raw_text = response.text
        if not raw_text:
            print("DEBUG: Empty response text from model.")
            return []
            
        # Extract JSON from potential thinking/markdown noise
        json_str = extract_json_from_text(raw_text)
        
        try:
            return json.loads(json_str)
        except json.JSONDecodeError as je:
            print(f"DEBUG: Failed to parse JSON. Raw output might be: {raw_text[:500]}...")
            print(f"JSON Error: {je}")
            return []
            
    except Exception as e:
        print(f'Error fetching breakdown from GenAI API: {str(e)}')
        return []

async def get_chat_response(query: str, context: str, history: List[dict] = []) -> str:
    """Generates a chat response using GenAI API with provided context."""
    if not client:
        return "I apologize, but my wisdom source is not configured."

    system_instruction = f"""
    You are Swadhyay, a wise and compassionate guide for spiritual and philosophical inquiry based on Sanskrit scriptures like the Bhagavad Gita.
    
    CONTEXT:
    {context}
    
    INSTRUCTIONS:
    1. Use the provided context to answer accurately.
    2. Maintain a respectful, philosophical, and encouraging tone.
    3. Quote Sanskrit verses if relevant.
    """
    
    try:
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.7
        )
        
        # Note: google-genai SDK handles chat history slightly differently, 
        # but for a stateless call we can just send the content.
        # We can implement full chat history if needed later.
        
        response = await asyncio.to_thread(
            client.models.generate_content,
            model=model_name,
            contents=query,
            config=config
        )
        
        return response.text
    except Exception as e:
        print(f"Error fetching chat response: {e}")
        return "I apologize, but I am having trouble connecting to my wisdom source at the moment."


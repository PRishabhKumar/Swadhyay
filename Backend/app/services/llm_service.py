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
model_name_31b = "gemma-4-31b-it"
model_name_26b = "gemma-4-26b-a4b-it"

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
    
    # Try to find generic markdown block ``` ... ```
    generic_block_match = re.search(r"```\s*([\s\S]*?)\s*```", text)
    if generic_block_match:
        return generic_block_match.group(1).strip()

    # Try to find anything between the first { and last } (for JSON Objects)
    object_match = re.search(r"(\{[\s\S]*\})", text)
    if object_match:
        return object_match.group(1).strip()
    
    # Try to find anything between the first [ and last ] (for JSON Arrays/Lists)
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

async def generate_overall_meaning(sanskrit: str, english_translation: str) -> Optional[str]:
    """
    Calls Gemini API to generate a succinct, deep, and beautifully written
    overall meaning/essence of the Sanskrit shloka in English.
    """
    if not client:
        print("Warning: GenAI Client is not initialized.")
        return None

    cleaned_sanskrit = clean_shloka_text(sanskrit)
    
    system_instruction = """
    You are an expert Sanskrit philosopher and spiritual guide. Your task is to provide a rich, deep, and beautifully expressed overall meaning/philosophical essence of the Sanskrit shloka in English.
    
    CRITICAL GUIDELINES:
    1. KEEP IT SUCCINCT: The explanation must be concise enough that it fits beautifully on a UI card without looking like a huge, overwhelming paragraph. Ideally, write 2 to 4 impactful sentences.
    2. EXCEPTIONAL CASES: If the shloka itself is very long, conveys an intricate story/narrative, or has complex metaphysical depth, you may write a slightly longer paragraph (up to 5-6 sentences max), but keep it highly structured and readable.
    3. STYLE: Use a tone of warm wisdom and clarity. Focus on the core spiritual or practical lesson of the verse.
    4. Return ONLY the plain English explanation text. Do not include markdown code fences, headers, greeting, intro/outro remarks, or any conversational text.
    """

    user_prompt = f"Sanskrit Shloka:\n{cleaned_sanskrit}\n\nEnglish Translation:\n{english_translation}\n\nProvide the overall meaning:"
    
    max_retries = 4
    base_delay = 5
    
    for attempt in range(1, max_retries + 1):
        # Alternate between the 31B and 26B models to double request allowances
        current_model = model_name_31b if attempt % 2 == 1 else model_name_26b
        
        try:
            config = types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.7
            )

            print(f"Calling Gemini API with model: {current_model}...")
            response = await asyncio.to_thread(
                client.models.generate_content,
                model=current_model,
                contents=user_prompt,
                config=config
            )
            
            # Add a delay of 5 seconds to respect Gemini API rate limits
            await asyncio.sleep(5)
            
            if response.text:
                return response.text.strip()
            
            print(f"Warning: Gemini ({current_model}) returned empty text response. Attempt {attempt} of {max_retries}.")
            
        except Exception as e:
            err_str = str(e)
            print(f"Error generating overall meaning via {current_model} (Attempt {attempt}/{max_retries}): {err_str}")
            
            if attempt == max_retries:
                # Last attempt failed, return None
                return None
            
            # Calculate backoff delay: 5s, 10s, 20s
            delay = base_delay * (2 ** (attempt - 1))
            print(f"Sleeping for {delay} seconds before retrying...")
            await asyncio.sleep(delay)
            
    return None

async def generate_full_shloka_data(sanskrit_text: str) -> Optional[dict]:
    """
    Calls Gemini API to translate, explain, and generate a word-by-word
    grammatical breakdown of a raw Sanskrit shloka in a strict JSON format.
    Alternates between 31B and 26B models to share/double our RPM/TPM allowance!
    """
    if not client:
        print("Warning: GenAI Client is not initialized.")
        return None

    cleaned_text = clean_shloka_text(sanskrit_text)
    
    system_instruction = """
    You are an expert Sanskrit grammarian and philosopher. Analyze the provided Sanskrit shloka and return:
    1. A clear English translation.
    2. A deep spiritual/philosophical meaning of the entire verse.
    3. A detailed word-by-word grammatical breakdown matching the schema below.
    
    You MUST return a JSON object with exactly this structure and no other text:
    {
      "english_translation": "Complete verse translation in English",
      "overall_meaning": "Deep spiritual and philosophical meaning of the shloka in English",
      "breakdown": [
        {
          "part": 1,
          "sanskrit_chunk": "Sanskrit chunk or word in Devanagari",
          "english_chunk": "English translation for this specific chunk",
          "word_meanings": [
            {
              "word": "Individual Sanskrit word from the chunk",
              "meaning": "English meaning of this specific word"
            }
          ]
        }
      ]
    }

    RULES:
    1. The response must be STRICTLY valid JSON and nothing else.
    2. Do not truncate any Sanskrit words.
    3. If a Sanskrit chunk is a compound (Sandhi), split the compound and explain the individual words inside the `word_meanings` array.
    4. Do not wrap the JSON in markdown blocks unless required, but safely return only a parsable JSON string.
    """

    user_prompt = f"Analyze the following shloka and return the structured breakdown and translation JSON:\n{cleaned_text}"
    
    max_retries = 4
    base_delay = 5
    
    for attempt in range(1, max_retries + 1):
        # Alternate between the 31B and 26B models to double request allowances
        current_model = model_name_31b if attempt % 2 == 1 else model_name_26b
        
        try:
            config = types.GenerateContentConfig(
                system_instruction=system_instruction,
                thinking_config=types.ThinkingConfig(thinking_level="HIGH"),
                temperature=0.15
            )

            print(f"Calling Gemini API for full shloka data with model: {current_model}...")
            response = await asyncio.to_thread(
                client.models.generate_content,
                model=current_model,
                contents=user_prompt,
                config=config
            )
            
            # Add a delay of 5 seconds to respect Gemini API rate limits
            await asyncio.sleep(5)
            
            if response.text:
                json_str = extract_json_from_text(response.text)
                try:
                    return json.loads(json_str)
                except json.JSONDecodeError as je:
                    print(f"Error parsing JSON from {current_model} response: {je}")
            
            print(f"Warning: Gemini ({current_model}) returned empty or invalid response. Attempt {attempt} of {max_retries}.")
            
        except Exception as e:
            err_str = str(e)
            print(f"Error generating full shloka data via {current_model} (Attempt {attempt}/{max_retries}): {err_str}")
            
            if attempt == max_retries:
                # Last attempt failed, return None
                return None
            
            # Calculate backoff delay: 5s, 10s, 20s
            delay = base_delay * (2 ** (attempt - 1))
            print(f"Sleeping for {delay} seconds before retrying...")
            await asyncio.sleep(delay)
            
    return None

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


from pydantic import BaseModel, Field
from typing import List, Optional, Dict

class WordMeaning(BaseModel):
    # this represents the meaning of every single word of sanskrit
    word : str = Field(..., description="Sanskrit word")
    meaning : str = Field(..., description="Meaning of the word in english")

class MultilingualWordMeaning(BaseModel):
    # Word-level breakdown in any target language
    word : str = Field(..., description="Sanskrit word (or split/sandhi-vichheda word)")
    meaning : str = Field(..., description="Meaning of the word in the target language")

class ShlokaPart(BaseModel):
    # this represents a part of the shloka 
    part: int =  Field(..., description="Index of the part of the shloka")
    sanskrit_chunk : str = Field(..., description="Sanskrit text for this part of the shloka")
    english_chunk : str = Field(..., description="Corresponding english translation")
    word_meanings : List[WordMeaning] = Field(default_factory=list, description="Word-level breakdown of the shloka")

class MultilingualShlokaPart(BaseModel):
    # Multilingual part breakdown
    part: int = Field(..., description="Index of the part of the shloka")
    sanskrit_chunk: str = Field(..., description="Sanskrit text for this part of the shloka in Devanagari")
    chunk_meaning: str = Field(..., description="Translation of this chunk in the target language")
    word_meanings: List[MultilingualWordMeaning] = Field(default_factory=list, description="Word-level breakdown in the target language")

class LanguageContent(BaseModel):
    # Content container for a specific language
    overall_meaning: str = Field(..., description="Overall meaning and essence in the target language")
    breakdown: List[MultilingualShlokaPart] = Field(default_factory=list, description="Word-level breakdown in the target language")

class ShlokaText(BaseModel):
    # text containers for the sanskrit and english translation
    sanskrit : str = Field(..., description="Complete verse in sanskrit")
    english : str = Field(..., description="Complete translation of the shloka in english")
    
class Shloka(BaseModel):
    source : str = Field(..., description="Scripture source")
    chapter : int = Field(..., description="Chapter number from where the shloka is taken")
    verse : int = Field(..., description="Verse number")
    text : ShlokaText
    breakdown : List[ShlokaPart] = Field(..., description="Breakdown of the shloka into small parts")
    overall_meaning : str = Field(..., description="Jist of the entire shloka in english")
    translations : Optional[Dict[str, LanguageContent]] = Field(default_factory=dict, description="Multilingual translations and breakdowns (hindi, telugu, tamil, marathi, etc.)")
    embedding : Optional[List[float]] = Field(None, description="Vector embedding for search")
    added_by : Optional[str] = Field(None, description="Username of the person who added the shloka")
    audio_url : Optional[str] = Field(None, description="Cloudinary CDN URL for the TTS audio")
    
    class Config : 
        json_schema_extra={
            "example": {
                "source": "Bhagavad Gita",
                "chapter": 2,
                "verse": 47,
                "text": {
                    "sanskrit": "कर्मण्येवाधिकारस्ते...",
                    "english": "Karmanye vadhikaraste..."
                },
                "breakdown": [],
                "overall_meaning": "You have a right to perform your prescribed duty...",
                "translations": {
                    "hindi": {
                        "overall_meaning": "तुम्हारा केवल कर्म करने में ही अधिकार है...",
                        "breakdown": []
                    }
                },
                "vector_id": "bg_2_47"
            }
        }
# this is the additional new model to hold the shlokas that are pasted by the user and does not have the fully processed data fields now

class AddShlokaRequest(BaseModel):
    sanskrit: str = Field(..., description="Raw Sanskrit text of the shloka pasted by the user")
    source: Optional[str] = Field("User Added", description="Scripture source (e.g. Bhagavad Gita, Upanishads)")
    chapter: Optional[int] = Field(1, description="Chapter number")
    verse: Optional[int] = Field(1, description="Verse number")
    added_by: Optional[str] = Field(None, description="Username of the person who added the shloka")
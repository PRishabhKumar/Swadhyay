from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class ChatMessage(BaseModel):
    role : str = Field(..., pattern="^(User|Assistant)$")
    content : str
    referenced_shlokas : Optional[List[str]] = Field(None, description="Shloka IDs that were used by RAG")
    timestamp : datetime = Field(default_factory=datetime.utcnow)
    
class ChatHistory(BaseModel):
    user_id : str
    session_id : str
    messages : List[ChatMessage] = Field(default_factory=list)
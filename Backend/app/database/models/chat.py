from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone

class ChatMessage(BaseModel):
    role : str = Field(..., pattern="^(User|Assistant)$")
    content : str
    referenced_shlokas : Optional[List[str]] = Field(None, description="Shloka IDs that were used by RAG")
    timestamp : datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
class ChatHistory(BaseModel):
    user_id : str
    session_id : str
    messages : List[ChatMessage] = Field(default_factory=list)
    retrieved_documents : List[dict] = Field(default_factory=list)

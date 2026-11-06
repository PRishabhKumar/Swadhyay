from pydantic import BaseModel, Field
from typing import List
from datetime import datetime, timezone

class PartProgress(BaseModel):
    part_index : int
    best_accuracy : int = Field(0, ge=0, le=100)
    attempts : int = Field(0, ge=0)
    last_practiced : datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserProgress(BaseModel):
    user_id : str = Field(..., description="Clerk User ID")
    shloka_id : str = Field(..., description="Reference to the shloka doc ID")
    parts_completed : List[PartProgress] = Field(default_factory=list)
    best_accuracy : int = Field(0, ge=0, le=100)
    attempts : int = Field(0, ge=0)
    last_practiced : datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_fully_learned : bool = Field(False, description="True when the best full recitation is at least 85% accurate")
    mastery_level : str = Field("Beginner", pattern="^(Beginner|Intermediate|Mastered)$")
    def update_mastery_level(self):
        part_best = max((p.best_accuracy for p in self.parts_completed), default=0)
        self.best_accuracy = max(self.best_accuracy, part_best)
        self.is_fully_learned = self.best_accuracy >= 85

        if self.is_fully_learned:
            self.mastery_level = "Mastered"
        elif self.best_accuracy >= 50:
            self.mastery_level = "Intermediate"
        else:
            self.mastery_level = "Beginner"

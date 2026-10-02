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
    fully_learned : bool = Field(False, description="True when all parts are above 85% completed")
    mastery_level : str = Field("Beginner", pattern="^(Beginner|Intermediate|Mastered)$")
    def update_mastery_level(self):
        # this has the logic needed to calculate the accuracy based on the 85% completion condition
        if not self.parts_completed:
            return
        all_passed = all(p.best_accuracy >= 85 for p in self.parts_completed)
        self.fully_learned = all_passed
        
        if all_passed:
            self.mastery_level = "Mastered"
        elif any(p.best_accuracy > 50 for p in self.parts_completed):
            self.mastery_level = "Intermediate"
        else:
            self.mastery_level = "Beginner"
        
    
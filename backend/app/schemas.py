from pydantic import BaseModel, Field

class MatchRequest(BaseModel):
    resume_text: str = Field(min_length=20, max_length=50000)
    job_description: str = Field(min_length=20, max_length=20000)

class MatchResponse(BaseModel):
    score: int
    matched: list[str]
    missing: list[str]
    summary: str
    source: str

class RoadmapRequest(BaseModel):
    target_role: str | None = Field(default=None, max_length=160)
    missing_skills: list[str] = Field(min_length=1, max_length=12)

class RoadmapStep(BaseModel):
    id: str
    skill: str
    title: str
    objective: str
    practice: str
    estimated_hours: int

class RoadmapResponse(BaseModel):
    target_role: str | None
    steps: list[RoadmapStep]
    source: str

class InterviewQuestionsRequest(BaseModel):
    target_role: str | None = Field(default=None, max_length=160)
    skills: list[str] = Field(default_factory=list, max_length=10)

class InterviewFeedbackRequest(BaseModel):
    question: str = Field(min_length=5, max_length=1000)
    answer: str = Field(min_length=20, max_length=5000)

class InterviewFeedbackResponse(BaseModel):
    score: int
    strengths: list[str]
    improvements: list[str]
    suggested_structure: str
    source: str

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

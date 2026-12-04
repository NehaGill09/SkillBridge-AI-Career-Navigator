import io
import re
from collections import Counter

import fitz
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI

from .config import settings
from .schemas import MatchRequest, MatchResponse

app = FastAPI(title="SkillBridge API", version="0.1.0")
origins = [item.strip() for item in settings.cors_origins.split(",") if item.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

SKILL_VOCABULARY = [
    "python", "javascript", "typescript", "react", "next.js", "node.js",
    "fastapi", "django", "sql", "postgresql", "mongodb", "aws", "azure",
    "docker", "kubernetes", "git", "html", "css", "tailwind", "figma",
    "machine learning", "deep learning", "data analysis", "pandas",
    "numpy", "power bi", "tableau", "excel", "communication", "leadership",
    "project management", "agile", "scrum", "testing", "accessibility",
    "rest api", "graphql", "llm", "prompt engineering", "openai",
]

def find_skills(text: str) -> list[str]:
    normalized = text.lower()
    found = [skill for skill in SKILL_VOCABULARY if re.search(r"(?<![a-z0-9])" + re.escape(skill) + r"(?![a-z0-9])", normalized)]
    return sorted(set(found))

@app.get("/health")
def health():
    return {"status": "ok", "service": "skillbridge-api"}

@app.post("/api/resume/parse")
async def parse_resume(file: UploadFile = File(...)):
    if file.content_type != "application/pdf" and not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=415, detail="Please upload a PDF file.")
    content = await file.read()
    if len(content) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"PDF must be {settings.max_upload_mb} MB or smaller.")
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    try:
        document = fitz.open(stream=io.BytesIO(content), filetype="pdf")
        text = "\n".join(page.get_text() for page in document).strip()
        document.close()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Could not read this PDF. Please check that it is a valid document.") from exc
    if len(text) < 30:
        raise HTTPException(status_code=422, detail="No readable text found. This starter does not yet support scanned/image-only PDFs.")
    return {"filename": file.filename, "text": text[:50000], "skills": find_skills(text), "characters": len(text)}

@app.post("/api/match/analyze", response_model=MatchResponse)
def analyze_match(payload: MatchRequest):
    resume_skills = set(find_skills(payload.resume_text))
    job_skills = set(find_skills(payload.job_description))
    if not job_skills:
        raise HTTPException(status_code=422, detail="No recognizable skills were found in the job description.")
    matched = sorted(resume_skills & job_skills)
    missing = sorted(job_skills - resume_skills)
    score = round((len(matched) / max(len(job_skills), 1)) * 100)
    summary = (
        f"You currently match {len(matched)} of {len(job_skills)} identified role skills. "
        "Prioritize the missing skills that appear most important in the job description."
    )
    source = "rules"
    if settings.openai_api_key:
        try:
            client = OpenAI(api_key=settings.openai_api_key)
            completion = client.chat.completions.create(
                model=settings.openai_model,
                temperature=0.2,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": "You are a careful career coach. Analyze only evidence in the supplied resume and job description. Return JSON with keys summary (string), matched (array of skill strings), missing (array of skill strings). Do not invent experience or claim a guaranteed hiring outcome."},
                    {"role": "user", "content": f"RESUME:\n{payload.resume_text[:16000]}\n\nJOB DESCRIPTION:\n{payload.job_description[:8000]}"},
                ],
            )
            import json
            result = json.loads(completion.choices[0].message.content or "{}")
            matched = [str(item) for item in result.get("matched", matched)][:30]
            missing = [str(item) for item in result.get("missing", missing)][:30]
            summary = str(result.get("summary", summary))[:1200]
            source = "openai"
            score = round(len(matched) / max(len(matched) + len(missing), 1) * 100)
        except Exception:
            # Keep the deterministic result available if the optional AI provider is unavailable.
            pass
    return MatchResponse(score=max(0, min(100, score)), matched=matched, missing=missing, summary=summary, source=source)

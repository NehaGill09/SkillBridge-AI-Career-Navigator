import io
import json
import re

import fitz
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI

from .config import settings
from .schemas import (
    InterviewFeedbackRequest, InterviewFeedbackResponse, InterviewQuestionsRequest,
    MatchRequest, MatchResponse, RoadmapRequest, RoadmapResponse,
)

app = FastAPI(title="SkillBridge API", version="0.2.0")
origins = [item.strip() for item in settings.cors_origins.split(",") if item.strip()]
app.add_middleware(
    CORSMiddleware, allow_origins=origins or ["http://localhost:3000"],
    allow_credentials=True, allow_methods=["GET", "POST"], allow_headers=["*"],
)

SKILL_VOCABULARY = [
    "python", "javascript", "typescript", "react", "next.js", "node.js",
    "fastapi", "django", "sql", "postgresql", "mongodb", "aws", "azure",
    "docker", "kubernetes", "git", "html", "css", "tailwind", "figma",
    "machine learning", "deep learning", "data analysis", "pandas", "numpy",
    "power bi", "tableau", "excel", "communication", "leadership",
    "project management", "agile", "scrum", "testing", "accessibility",
    "rest api", "graphql", "llm", "prompt engineering", "openai",
    "problem solving", "stakeholder management", "user research",
]

def find_skills(text: str) -> list[str]:
    normalized = text.lower()
    return sorted({
        skill for skill in SKILL_VOCABULARY
        if re.search(r"(?<![a-z0-9])" + re.escape(skill) + r"(?![a-z0-9])", normalized)
    })

def _clean_lines(text: str) -> list[str]:
    return [re.sub(r"\\s+", " ", line).strip(" •-\\t") for line in text.splitlines() if line.strip()]

def _extract_profile(text: str) -> dict:
    lines = _clean_lines(text[:50000])
    email_match = re.search(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}", text, re.I)
    phone_match = re.search(r"(?:\\+?\\d[\\d ().-]{7,}\\d)", text)
    name = ""
    for line in lines[:8]:
        if len(line.split()) in range(2, 5) and not re.search(r"@|https?://|resume|curriculum|\\d{3}", line, re.I):
            if all(part.replace("-", "").replace("'", "").isalpha() for part in line.split()):
                name = line[:100]
                break
    section_patterns = {
        "education": r"education|academic background|qualifications",
        "experience": r"experience|employment|work history|professional history",
        "summary": r"summary|profile|objective|about me",
    }
    sections = {}
    current = None
    for line in lines:
        matched_section = next((key for key, pattern in section_patterns.items() if re.fullmatch(pattern, line, re.I)), None)
        if matched_section:
            current = matched_section
            sections.setdefault(current, [])
        elif current and len(sections[current]) < 12:
            sections[current].append(line[:240])
    return {
        "name": name or None,
        "email": email_match.group(0) if email_match else None,
        "phone": phone_match.group(0)[:40] if phone_match else None,
        "skills": find_skills(text),
        "education": sections.get("education", []),
        "experience": sections.get("experience", []),
        "summary": sections.get("summary", []),
        "extraction_note": "Fields are extracted from readable text only. Review them for accuracy; missing fields are not inferred.",
    }

def _ai_json(system: str, user: str) -> dict | None:
    if not settings.openai_api_key:
        return None
    try:
        response = OpenAI(api_key=settings.openai_api_key).chat.completions.create(
            model=settings.openai_model, temperature=0.2,
            response_format={"type": "json_object"},
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        )
        return json.loads(response.choices[0].message.content or "{}")
    except Exception:
        return None

@app.get("/health")
def health():
    return {"status": "ok", "service": "skillbridge-api", "version": "0.2.0"}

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
        extracted = "\\n".join(page.get_text() for page in document).strip()
        document.close()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Could not read this PDF. Please check that it is a valid document.") from exc
    if len(extracted) < 30:
        raise HTTPException(status_code=422, detail="No readable text found. Scanned/image-only PDFs are not supported yet.")
    text_value = extracted[:50000]
    return {"filename": file.filename, "text": text_value, "skills": find_skills(text_value),
            "profile": _extract_profile(text_value), "characters": len(extracted)}

@app.post("/api/profile/extract")
def extract_profile(payload: dict):
    resume_text = str(payload.get("resume_text", ""))[:50000]
    if len(resume_text.strip()) < 30:
        raise HTTPException(status_code=422, detail="Provide at least 30 characters of resume text.")
    profile = _extract_profile(resume_text)
    ai = _ai_json(
        "Extract a resume profile as JSON with name, headline, summary, skills, education, experience. "
        "Use only explicit evidence in the resume. Use null or empty arrays for absent facts. Never invent details.",
        resume_text[:16000],
    )
    if ai:
        for key in ("name", "headline", "summary"):
            if isinstance(ai.get(key), str) and ai[key].strip():
                profile[key] = ai[key][:500]
        for key in ("skills", "education", "experience"):
            if isinstance(ai.get(key), list):
                profile[key] = [str(item)[:300] for item in ai[key][:20]]
        profile["ai_refined"] = True
    else:
        profile["ai_refined"] = False
    return profile

@app.post("/api/match/analyze", response_model=MatchResponse)
def analyze_match(payload: MatchRequest):
    resume_skills, job_skills = set(find_skills(payload.resume_text)), set(find_skills(payload.job_description))
    if not job_skills:
        raise HTTPException(status_code=422, detail="No recognizable skills were found in the job description.")
    matched, missing = sorted(resume_skills & job_skills), sorted(job_skills - resume_skills)
    score = round(len(matched) / max(len(job_skills), 1) * 100)
    summary = f"You currently match {len(matched)} of {len(job_skills)} identified role skills. Prioritize the missing skills that appear most important in the job description."
    source = "rules"
    ai = _ai_json(
        "You are a careful career coach. Return JSON keys summary, matched, missing. Only use evidence in the resume and job description. Do not invent experience or guarantee hiring outcomes.",
        f"RESUME:\\n{payload.resume_text[:16000]}\\n\\nJOB DESCRIPTION:\\n{payload.job_description[:8000]}",
    )
    if ai:
        matched = [str(x)[:80] for x in ai.get("matched", matched)[:30]]
        missing = [str(x)[:80] for x in ai.get("missing", missing)[:30]]
        summary = str(ai.get("summary", summary))[:1200]
        score = round(len(matched) / max(len(matched) + len(missing), 1) * 100)
        source = "openai"
    return MatchResponse(score=max(0, min(100, score)), matched=matched, missing=missing, summary=summary, source=source)

@app.post("/api/roadmap/generate", response_model=RoadmapResponse)
def generate_roadmap(payload: RoadmapRequest):
    skills = list(dict.fromkeys([str(x).strip()[:80] for x in payload.missing_skills if str(x).strip()]))[:12]
    if not skills:
        raise HTTPException(status_code=422, detail="Add at least one skill gap to create a roadmap.")
    ai = _ai_json(
        "Create a practical learning plan. Return JSON {steps:[{skill,title,objective,practice,estimated_hours}]}. "
        "Make one step per supplied skill. Be specific, realistic and do not claim credentials.",
        f"Target role: {payload.target_role or 'Not specified'}\\nMissing skills: {', '.join(skills)}",
    )
    steps = ai.get("steps", []) if ai and isinstance(ai.get("steps"), list) else []
    if not steps:
        steps = [{
            "skill": skill, "title": f"Build practical {skill} skills",
            "objective": f"Understand the core concepts and common workflows of {skill}.",
            "practice": f"Complete a small portfolio exercise that demonstrates {skill} in a realistic use case.",
            "estimated_hours": 5,
        } for skill in skills]
    normalized = []
    for index, step in enumerate(steps[:12]):
        skill = str(step.get("skill") or skills[min(index, len(skills)-1)])[:80]
        normalized.append({
            "id": f"step-{index+1}", "skill": skill,
            "title": str(step.get("title") or f"Learn {skill}")[:160],
            "objective": str(step.get("objective") or f"Understand {skill}")[:400],
            "practice": str(step.get("practice") or f"Build a small project using {skill}.")[:400],
            "estimated_hours": max(1, min(40, int(step.get("estimated_hours", 5)))),
        })
    return RoadmapResponse(target_role=payload.target_role, steps=normalized, source="openai" if ai else "rules")

@app.post("/api/interview/questions")
def interview_questions(payload: InterviewQuestionsRequest):
    skills = [str(x)[:80] for x in payload.skills[:10]]
    if not skills and not payload.target_role:
        raise HTTPException(status_code=422, detail="Provide a target role or at least one skill.")
    ai = _ai_json(
        "Create interview practice questions as JSON {questions:[{question,category,what_to_cover}]}. "
        "Return five useful questions spanning behavioral, technical and problem-solving topics. Do not imply these are actual employer questions.",
        f"Role: {payload.target_role or 'General'}\\nSkills: {', '.join(skills)}",
    )
    questions = ai.get("questions", []) if ai and isinstance(ai.get("questions"), list) else []
    if not questions:
        focus = skills or [payload.target_role]
        questions = [
            {"question": f"Describe a project where you used {focus[0]}. What was your contribution and result?", "category": "Experience", "what_to_cover": "Context, your actions, trade-offs and measurable outcome."},
            {"question": f"How would you approach a challenging problem involving {focus[-1]}?", "category": "Problem solving", "what_to_cover": "Clarify requirements, explain options, test assumptions and validate the result."},
            {"question": "Tell me about a time you received difficult feedback.", "category": "Behavioral", "what_to_cover": "Situation, response, learning and what changed afterward."},
            {"question": "How do you prioritize when several tasks compete for your time?", "category": "Collaboration", "what_to_cover": "Impact, urgency, communication and trade-offs."},
            {"question": "What would you want to learn in your first 30 days in this role?", "category": "Motivation", "what_to_cover": "Role understanding, curiosity and a realistic learning plan."},
        ]
    return {"target_role": payload.target_role, "questions": questions[:8], "source": "openai" if ai else "rules"}

@app.post("/api/interview/feedback", response_model=InterviewFeedbackResponse)
def interview_feedback(payload: InterviewFeedbackRequest):
    if len(payload.answer.strip()) < 20:
        raise HTTPException(status_code=422, detail="Write at least 20 characters so feedback can be useful.")
    ai = _ai_json(
        "Evaluate an interview practice answer constructively. Return JSON {score, strengths, improvements, suggested_structure}. "
        "Score 0-100. Be specific, supportive and never fabricate facts.",
        f"Question: {payload.question[:1000]}\\nAnswer: {payload.answer[:5000]}",
    )
    if ai:
        return InterviewFeedbackResponse(
            score=max(0, min(100, int(ai.get("score", 65)))),
            strengths=[str(x)[:240] for x in ai.get("strengths", [])[:5]],
            improvements=[str(x)[:240] for x in ai.get("improvements", [])[:5]],
            suggested_structure=str(ai.get("suggested_structure", "Use Situation, Task, Action and Result (STAR)."))[:700],
            source="openai",
        )
    words = len(payload.answer.split())
    score = min(85, 35 + min(words, 150) // 3 + (15 if re.search(r"\\b(I|we)\\b", payload.answer, re.I) else 0))
    return InterviewFeedbackResponse(
        score=score,
        strengths=["You provided a written response to review.", "Your answer can be strengthened with a clear example."],
        improvements=["Add specific actions you personally took.", "Include an outcome or measurable evidence.", "Connect the example directly to the question."],
        suggested_structure="Try STAR: Situation (context), Task (your responsibility), Action (what you did), Result (what changed and what you learned).",
        source="rules",
    )

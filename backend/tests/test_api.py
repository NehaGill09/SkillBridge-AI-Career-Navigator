from fastapi.testclient import TestClient

from app.main import app, find_skills, _extract_profile

client = TestClient(app)

def test_find_skills_uses_known_vocabulary():
    assert find_skills("Built React apps with TypeScript and PostgreSQL") == ["postgresql", "react", "typescript"]

def test_profile_extraction_does_not_invent_missing_fields():
    profile = _extract_profile("Jane Example\njane@example.com\n\nSkills\nPython, SQL")
    assert profile["name"] == "Jane Example"
    assert profile["email"] == "jane@example.com"
    assert profile["skills"] == ["python", "sql"]
    assert profile["education"] == []

def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_profile_endpoint_rejects_short_input():
    response = client.post("/api/profile/extract", json={"resume_text": "too short"})
    assert response.status_code == 422

def test_match_endpoint_returns_skill_gap():
    response = client.post("/api/match/analyze", json={
        "resume_text": "I use React, TypeScript and CSS in projects.",
        "job_description": "We need React, TypeScript, CSS and Docker skills for this role."
    })
    assert response.status_code == 200
    body = response.json()
    assert body["score"] == 75
    assert "docker" in body["missing"]

def test_roadmap_requires_skill_gaps():
    response = client.post("/api/roadmap/generate", json={"missing_skills": []})
    assert response.status_code == 422

def test_roadmap_fallback_creates_steps():
    response = client.post("/api/roadmap/generate", json={
        "target_role": "Frontend Developer", "missing_skills": ["testing", "accessibility"]
    })
    assert response.status_code == 200
    assert len(response.json()["steps"]) == 2

def test_interview_questions_require_context():
    response = client.post("/api/interview/questions", json={"skills": []})
    assert response.status_code == 422

def test_interview_feedback_requires_substantive_answer():
    response = client.post("/api/interview/feedback", json={
        "question": "Tell me about a project.", "answer": "short"
    })
    assert response.status_code == 422

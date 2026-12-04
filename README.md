# SkillBridge — AI Career & Skill-Gap Navigator

SkillBridge helps job seekers understand their career profile, compare it with target roles, identify skill gaps, and turn those gaps into an actionable learning plan.

## Current implementation

- Next.js + TypeScript career dashboard with responsive layout.
- FastAPI service with health check, PDF resume text extraction, and deterministic job-match analysis.
- Optional OpenAI-powered resume profile extraction and career-plan generation.
- Clear separation between frontend and backend, environment examples, Dockerfiles, Docker Compose, and GitHub Actions CI.
- Demo role data so the interface is useful before API keys or external services are configured.

> **Status:** Initial foundation and first working vertical slice. External AI, database persistence, authentication, and live job-board integrations require configuration and are planned milestones. No production deployment is implied.

## Repository structure

```
frontend/       Next.js app
backend/        FastAPI service
docs/           Architecture and roadmap
.github/        CI workflow
docker-compose.yml
```

## Run locally

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### Frontend

In another terminal:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000. The frontend expects the API at http://localhost:8000 by default.

## Environment

Backend `.env`:
- `OPENAI_API_KEY` (optional; enables AI-enhanced analysis)
- `OPENAI_MODEL` (optional; defaults to `gpt-4o-mini`)
- `CORS_ORIGINS` (optional; comma-separated frontend origins)

Frontend `.env.local`:
- `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:8000`)

Never commit real API keys or secrets.

## API

- `GET /health` — service health.
- `POST /api/resume/parse` — upload a PDF using multipart field `file`; returns extracted text and basic profile hints.
- `POST /api/match/analyze` — JSON body with `resume_text` and `job_description`; returns match score, matched skills, and missing skills.

The matching endpoint has a deterministic baseline and can use OpenAI when configured. Treat generated recommendations as guidance, not hiring decisions.

## Privacy

Resume files are processed in memory and are not intentionally written to disk by this starter. Do not upload sensitive documents to an untrusted deployment. Add authentication, retention controls, and a privacy notice before public launch.

## Roadmap

See [docs/roadmap.md](docs/roadmap.md) for the planned milestones.

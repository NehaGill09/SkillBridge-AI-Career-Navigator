# SkillBridge — AI Career & Skill-Gap Navigator

SkillBridge helps job seekers understand their career profile, compare it with target roles, identify skill gaps, and turn those gaps into an actionable learning plan.

## Product features

- **Career dashboard:** responsive Next.js + TypeScript workspace with overview, role cards and progress indicators.
- **Resume intelligence:** PDF text extraction, structured profile fields (name, contact, skills, education and experience), and explicit handling of missing information.
- **Job matching:** deterministic skill-overlap score with optional OpenAI-assisted refinement and transparent source labels.
- **Learning roadmap:** turn missing skills into focused objectives and portfolio practice tasks; track completion locally.
- **Interview coach:** generate role-focused practice questions and receive feedback on written answers using an evidence-aware rubric.
- **Optional private accounts:** Supabase email magic-link authentication and per-user cloud saves for profiles, job analyses and learning plans. Row-level security is defined in `supabase/schema.sql`.
- **Developer workflow:** FastAPI, Docker, environment examples, backend regression tests and GitHub Actions CI.

> **Status:** Feature-complete portfolio MVP with optional integrations. This repository has not been represented as production-deployed. Real AI refinement requires an OpenAI API key; private cloud sync requires a Supabase project and the SQL setup below.

## Repository structure

```
frontend/       Next.js app and interactive workspace
backend/        FastAPI service and regression tests
supabase/       Optional database schema and RLS policies
docs/           Architecture and product roadmap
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

### Docker Compose

Copy `backend/.env.example` to `backend/.env` before running:

```bash
docker compose up --build
```

## Optional integrations

### OpenAI

Set these in `backend/.env`:

- `OPENAI_API_KEY` — optional; enables AI-assisted profile refinement, match explanations, roadmap generation and interview feedback.
- `OPENAI_MODEL` — optional; defaults to `gpt-4o-mini`.
- `CORS_ORIGINS` — optional; comma-separated frontend origins.
- `MAX_UPLOAD_MB` — optional; PDF upload limit (default 5 MB).

Without a key, deterministic matching, profile extraction, roadmap generation and coaching fallbacks remain available.

### Supabase authentication and cloud saves

1. Create a Supabase project.
2. Run [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL editor.
3. Copy the project URL and public anon key into `frontend/.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Enable email authentication in Supabase and configure the allowed redirect URLs for your local and deployed frontend origins.
5. Restart the frontend.

The anon key is intended for browser use when row-level security is correctly configured. Never put a Supabase service-role key in the frontend or commit secrets. Without Supabase configuration, the project runs in local demo mode; roadmap completion is stored in browser local storage.

## API reference

- `GET /health` — service health and version.
- `POST /api/resume/parse` — PDF multipart upload field `file`; returns extracted text, detected skills and a basic structured profile.
- `POST /api/profile/extract` — JSON `{ "resume_text": "..." }`; returns structured profile fields.
- `POST /api/match/analyze` — JSON `{ "resume_text": "...", "job_description": "..." }`; returns score, matched/missing skills, summary and source.
- `POST /api/roadmap/generate` — JSON `{ "target_role": "...", "missing_skills": ["testing"] }`; returns practice steps.
- `POST /api/interview/questions` — JSON `{ "target_role": "...", "skills": ["react"] }`; returns sample questions.
- `POST /api/interview/feedback` — JSON `{ "question": "...", "answer": "..." }`; returns score, strengths, improvements and suggested structure.

Interactive API documentation is available at http://localhost:8000/docs while the backend is running.

## Tests and CI

From `backend/`:

```bash
pip install -r requirements.txt
pytest -q
```

GitHub Actions runs backend compilation and regression tests plus a frontend production build on pushes and pull requests to `main`. A workflow definition is not proof of a successful run; check the Actions tab for the latest result.

## Privacy and limitations

- PDF text is extracted in memory by the API; this starter does not intentionally persist uploaded PDF files.
- Resume text is sent to the configured API and, when enabled, to the configured OpenAI provider. Use only services you trust and obtain consent before processing another person's data.
- Cloud saves are opt-in and protected by Supabase row-level security policies. Apply the SQL schema and verify project auth settings before enabling them.
- The match score is a skills-vocabulary overlap estimate, not a hiring probability or a substitute for human review.
- Scanned/image-only PDFs, live job-board feeds, automatic job applications, production rate limiting, monitoring and deployment are outside this MVP.
- Do not commit real API keys, service-role keys, tokens or personal resume files.

## Roadmap

See [docs/roadmap.md](docs/roadmap.md) for shipped functionality and remaining production-hardening work.

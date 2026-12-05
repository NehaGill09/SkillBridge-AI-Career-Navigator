# Architecture

## Overview

- **Frontend:** Next.js App Router, TypeScript and responsive client-side workspace.
- **API:** FastAPI validates PDF uploads, extracts readable text in memory with PyMuPDF, and exposes profile, matching, roadmap and interview endpoints.
- **Optional AI:** A single guarded OpenAI JSON helper provides profile refinement, match analysis, learning-plan generation, interview questions and feedback. Every endpoint has a deterministic fallback.
- **Optional identity and persistence:** Supabase email OTP authentication. Browser-side writes target user-owned tables protected by row-level security. Without Supabase configuration, the UI remains usable in local demo mode.
- **Progress:** Roadmap completion is kept in browser local storage; saved generated plans can also be written to Supabase for an authenticated user.

## Main data flows

1. Browser uploads a PDF to `POST /api/resume/parse`.
2. API validates file type and size, extracts text in memory, and returns a basic profile plus detected skills.
3. Browser sends resume text and a job description to `POST /api/match/analyze`.
4. User can inspect structured profile details, generate a learning plan from missing skills, and practice generated interview questions.
5. Optional Supabase magic-link authentication enables per-user saves to `career_profiles`, `job_analyses` and `learning_plans`.
6. RLS policies restrict rows to the authenticated owner.

## Security and operational boundaries

- The frontend uses only the Supabase public anon key; never expose the service-role key.
- Supabase policies are in `supabase/schema.sql`. Review and apply them in the intended project before enabling cloud sync.
- Resume text may be sent to the configured OpenAI provider when an API key is present. The AI helper falls back to deterministic results on provider errors.
- The application does not currently include scanned-PDF OCR, live job-board ingestion, background processing, production rate limits, observability, a deployment target, or a formal privacy/retention workflow.
- Skill overlap scores are heuristic guidance, not hiring predictions.

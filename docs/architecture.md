# Architecture

## Overview

- **Frontend:** Next.js App Router dashboard and client-side resume/match workflow.
- **API:** FastAPI validates uploads, extracts PDF text in memory with PyMuPDF, and computes a transparent baseline skill overlap score.
- **Optional AI:** When `OPENAI_API_KEY` is configured, the API asks the selected model to refine matched/missing skills and provide a concise explanation. A deterministic fallback remains available if the provider call fails.

## Data flow

1. A user selects a PDF in the browser.
2. The browser posts the file as multipart form data to `POST /api/resume/parse`.
3. The API validates type and size, extracts text in memory, and returns extracted text and detected skills.
4. The user pastes a target job description.
5. The browser posts both texts to `POST /api/match/analyze`.
6. The API returns a score, matched skills, missing skills, summary, and analysis source.

## Current boundaries

No user accounts, database, persistent resume storage, live job-board feed, or production-grade scoring model is included yet. Resume text is sent to the configured API and, if enabled, to the configured AI provider. Add consent, retention policy, authentication, rate limits, and data deletion controls before public use.

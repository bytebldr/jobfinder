# JobFinder

**Local-First Direct-to-Company Job Discovery Platform & ATS Resume Studio**

`v0.0.1` &middot; React 19 + TypeScript &middot; FastAPI + JobScrap `0.5.0-alpha` (`1f232d9`) &middot; MIT License

---

## Overview

**JobFinder** is an open-source, local-first career workspace and job discovery application powered by **[JobScrap](https://github.com/bytebldr/jobscrap)**.

Instead of relying on third-party job boards that introduce stale listings, tracking redirects, and broken links, JobFinder queries corporate Applicant Tracking System (ATS) APIs directly across **74,466 pre-indexed employers** (`74,282` direct ATS boards + `184` custom JSON-LD portals) via your local Python backend. Every job links directly to the employer's official career page, while all candidate profiles, resumes, and application records remain stored locally on your device in IndexedDB.

```
+------------------------------------------------------------------------+
|                          JobFinder v0.0.1                              |
+------------------------------------------------------------------------+
|  Frontend (React 19 + TypeScript + Astryx + Tailwind v4)               |
|    - Direct ATS Search, Smart NL Search & 24h Career Radar             |
|    - Found Jobs Feed (Deduplication, Skill Match %, Liveness Check)    |
|    - Multi-Scraper Engine Manager (Install / Switch / Delete)          |
|    - Application Kanban & Pipeline Tracker (Dexie.js IndexedDB)        |
|    - Jake's ATS Resume Studio & Live LaTeX (.tex) Editor               |
+------------------------------------------------------------------------+
                                    |
                          REST API (Port 8000)
                                    v
+------------------------------------------------------------------------+
|  Backend (JobScrap 0.5.0-alpha - FastAPI + SQLite FTS5)                |
|    - 24 ATS Engines + Custom Schema.org JSON-LD Portals                |
|    - 74,466 Employers (SQLite FTS5 BM25) + Auto-Resolver + Match Score |
|    - Security Headers, Rate Limiting & Source Health Diagnostics       |
|    - Isolated Multi-Scraper Directory: backend/scrapers/<id>/          |
+------------------------------------------------------------------------+
```

---

## Core Capabilities

### 1. Direct-to-Company ATS Job Discovery

Powered by **[JobScrap](https://github.com/bytebldr/jobscrap)** (`backend/jobscrap/`), JobFinder extracts active openings directly from official corporate career portals with zero cloud scraping dependencies.

**Supported Backend Engines (24 native ATS engines + `custom` JSON-LD alias):**

| Category | Engines |
|---|---|
| **Modern Cloud ATS** | Greenhouse, Ashby HQ, Lever, SmartRecruiters, Workable, BambooHR, Rippling, Dover, Breezy HR, Personio, Recruitee, Teamtailor |
| **Enterprise & Global ATS** | Workday CX, iCIMS, Oracle Cloud HCM, Taleo, SAP SuccessFactors, Dayforce, UKG, Paylocity, Paycom |
| **India-Focused ATS** | Darwinbox, Zoho Recruit |
| **Custom Career Portals** | Schema.org `JobPosting` JSON-LD (`jsonld` / `custom`) |

- **74,466 Pre-Indexed Employers**: Instant company and job lookup backed by SQLite FTS5 BM25 ranking (`74,282` ATS + `184` custom portals).
- **Dynamic Backend Filters**: Role categories, locations, work modes, experience levels, salary tiers, and company tiers are loaded live from `GET /filters` and `GET /geo`.
- **Smart NL Search & 24h Career Radar**: Query in plain English (`POST /search/nl`) or pull newly opened roles from the last 24 hours.
- **Profile Skill Match Scoring**: Score and rank live ATS openings (`POST /match`) against your saved profile skills with `% Match` badges.
- **Multi-Scraper Engine Manager**: Install the official **[JobScrap](https://github.com/bytebldr/jobscrap)** engine or any other GitHub scraper into isolated directories under `backend/scrapers/<id>/`, switch active preference, or delete custom scrapers from **Settings -> JobScrap Scrapers**.
- **Hardening & Diagnostics**: Built-in security headers (`nosniff`, `DENY`, `no-referrer`), per-IP rate limiting, optional `X-API-Key` protection, and snapshot health reporting via `GET /sources/health`.

### 2. Application Tracker & Pipeline

- **Kanban & List Views**: Organize applications across `Wishlist`, `Applied`, `OA`, `Interview`, `Offer`, `Rejected`, and `Withdrawn`.
- **Pipeline Metrics**: Tabular readouts for active pipeline count, interview volume, offer count, and conversion rate.
- **Stale Follow-Up Reminders**: Configurable reminder thresholds for applications awaiting a response.

### 3. ATS Resume Studio & In-Browser LaTeX Editor

- **Single-Column LaTeX Standard**: Generates clean, recruiter-standard ATS resumes based on Jake's Resume template.
- **Live Paper Preview**: Real-time A4 preview bound to your candidate profile.
- **Source & Export**: Copy raw `.tex` source for Overleaf, download `.tex`, or print/export directly to PDF.
- **Multi-Provider AI Tailoring**: Optional integration with Google Gemini, OpenRouter, NVIDIA NIM, Groq, DeepSeek, Mistral, OpenAI, or local Ollama.

### 4. Local-First Privacy

- **Zero Cloud Storage**: Candidate profiles, API keys, and application history are persisted exclusively in browser/device **IndexedDB** (`Dexie.js`) and `localStorage`.
- **Portable Backups**: Export and import your entire application database as JSON at any time.

### 5. Dual-Theme Graphite Design System

- **Astryx + Graphite**: Built on `@astryxdesign/core` and `@astryxdesign/theme-neutral` with **Plus Jakarta Sans** for interface typography and **JetBrains Mono** for tabular figures and metadata.
- **Light, Dark & Auto Modes**: High-contrast Graphite Dark (`#141415`) and Graphite Light (`#fafafa`) palettes with full keyboard navigation support.

---

## Architecture

```
jobfinder/
├── frontend/                  # React 19, Vite 8, TypeScript 6, Astryx, Tailwind CSS v4
│   ├── src/
│   │   ├── adapters/          # Direct ATS engine adapters (12 engines -> localhost:8000)
│   │   ├── components/        # SearchView, FoundJobsView, TrackerView, ProfileView, SettingsView
│   │   ├── db/                # Dexie.js IndexedDB schema
│   │   ├── store/             # Zustand state management
│   │   └── utils/             # Backend client, AI service, LaTeX generator, updater
│   └── electron/              # Desktop Electron shell
│
├── backend/
│   ├── jobscrap/              # JobScrap Direct Career Engine (FastAPI + SQLite FTS5)
│   │   ├── api.py             # REST API (/health, /filters, /search, /search/nl, /match, /scrapers, ...)
│   │   └── jobscrap/          # 24 ATS engines + JSON-LD, 74,466 employer catalog, resolver, dedup, JobStore
│   ├── scrapers/              # Isolated multi-scraper install directory (registry.json + <id>/)
│   └── scraper_manager.py     # Install, select, and delete GitHub scrapers under backend/scrapers/
│
├── main.py                    # Root ASGI entrypoint (exports backend/jobscrap/api.py)
├── CONTRIBUTING.md            # Fork, local setup, and pull request guide
├── SECURITY.md                # Security controls and vulnerability reporting
└── LICENSE                    # MIT License
```

---

## Quickstart

### Prerequisites

- **Node.js**: `v20+`
- **Python**: `3.10+`

### 1. Clone the Repository

```bash
git clone https://github.com/bytebldr/jobfinder.git
cd jobfinder
```

### 2. Install Frontend & JobScrap Backend

```bash
npm install
npm run setup:backend
```

`npm run setup:backend` installs `backend/jobscrap` (editable) and all Python dependencies (`fastapi`, `uvicorn`, `curl_cffi`, `pydantic`).

### 3. Start Both Frontend & Backend Together

```bash
npm run dev:all
```

- **Frontend**: `http://localhost:5173`
- **JobScrap Backend API**: `http://localhost:8000` (with live `[jobscrap.api]` request & fetch logs in the terminal)

*(Optional)* You can also run them separately via `npm run dev:frontend` and `npm run dev:backend`.

---

## Backend REST API

When running the local FastAPI server on port `8000`, the following endpoints are exposed:

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service status, version, catalog size, and stored job counts |
| `GET` | `/sources/health` | Measured snapshot quality and source health diagnostics |
| `GET` | `/stats` | Employer breakdown by ATS engine, tier, and industry |
| `GET` | `/filters` | Live filter facets, role categories, locations, and options for the UI |
| `GET` | `/geo` | Client geo-location suggestion with remote recommendation |
| `GET` | `/companies` | SQLite FTS5 BM25 search across cataloged employers |
| `GET` | `/companies/{target}/jobs` | Live job extraction for a specific company or domain |
| `GET` | `/search` | Filtered/Boolean FTS5 search against `jobs.db` (or `live=true` for live ATS sweep) |
| `GET` | `/jobs/{job_id}/details` | Fetch and cache full job description and enriched fields on demand |
| `POST` | `/search/nl` | Natural-language prompt search (`{"prompt": "...", "live": false}`) |
| `POST` | `/match` | Score and rank live ATS jobs against candidate skills & resume text |
| `GET` | `/watches` | List saved-search webhook watches (webhook URLs redacted) |
| `POST` | `/watches` | Register a saved-search webhook alert |
| `DELETE` | `/watches/{watch_id}` | Remove a saved-search webhook alert |
| `GET` | `/pulse` | Company hiring velocity (newly opened vs closed roles) |
| `POST` | `/sync` | Queue a background incremental sync across matching companies |
| `GET` | `/scrapers` | List installed scrapers in `backend/scrapers/` and active preference |
| `POST` | `/scrapers/install` | Install a GitHub scraper into `backend/scrapers/<id>/` |
| `POST` | `/scrapers/select` | Switch active preferred scraper |
| `DELETE` | `/scrapers/{id}` | Delete an installed third-party scraper directory |
| `GET` | `/updater/check` | Check for updates on `bytebldr/jobscrap` |
| `POST` | `/updater/update` | Pull and apply latest `bytebldr/jobscrap` release |
| `GET` | `/export` | Export cataloged companies as `json` or `csv` |
| `GET` | `/export/jobs` | Export synced jobs as `json` or `csv` |

---

## Verification

Run the frontend TypeScript and production build check:

```bash
cd frontend
npm run build
```

Run the backend unit and integration test suite:

```bash
cd backend/jobscrap
python -m unittest discover tests
```

---

## Contributing & Security

- **Contributing**: See [CONTRIBUTING.md](CONTRIBUTING.md) for fork setup, branch workflow, coding standards, and pull request guidelines.
- **Security**: See [SECURITY.md](SECURITY.md) for built-in safeguards and responsible vulnerability reporting.
- **Issues**: Report bugs or request features on the [issues page](https://github.com/bytebldr/jobfinder/issues).

---

## License

Licensed under the [MIT License](LICENSE).

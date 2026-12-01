# JobFinder

**Local-First Direct-to-Company Job Discovery Platform & ATS Resume Studio**

`v0.0.1` &middot; React 19 + TypeScript &middot; FastAPI + JobScrap `v0.5.0-alpha` &middot; MIT License

---

## Overview

**JobFinder** is an open-source, local-first career workspace and job discovery application powered by **[JobScrap](https://github.com/bytebldr/jobscrap)**.

Instead of relying on third-party job boards that introduce stale listings, tracking redirects, and broken links, JobFinder queries corporate Applicant Tracking System (ATS) APIs directly across **3,197+ pre-indexed employers**. Every job links directly to the employer's official career page, while all candidate profiles, resumes, and application records remain stored locally on your device in IndexedDB.

```
+------------------------------------------------------------------------+
|                          JobFinder v0.0.1                              |
+------------------------------------------------------------------------+
|  Frontend (React 19 + TypeScript + Astryx + Tailwind v4)               |
|    - Direct ATS Search & Role Explorer                                 |
|    - Found Jobs Feed (Deduplication, Experience Tiers, Liveness Check) |
|    - Application Kanban & Pipeline Tracker (Dexie.js IndexedDB)        |
|    - Jake's ATS Resume Studio & Live LaTeX (.tex) Editor               |
+------------------------------------------------------------------------+
                                    |
                          REST API (Port 8000)
                                    v
+------------------------------------------------------------------------+
|  Backend (JobScrap v0.5.0-alpha - FastAPI + SQLite FTS5)               |
|    - Greenhouse | Ashby HQ | Lever | SmartRecruiters | Workday CX      |
|    - 3,197+ Employers (SQLite FTS5 BM25) + Auto-Resolver               |
+------------------------------------------------------------------------+
```

---

## Core Capabilities

### 1. Direct-to-Company ATS Job Discovery

Powered by `JobScrap v0.5.0-alpha`, JobFinder extracts active openings directly from official corporate career portals:

| Engine | Protocol | Coverage |
|---|---|---|
| **Greenhouse** | Board JSON API | Full board extraction |
| **Ashby HQ** | GraphQL (`ApiJobBoardWithTeams`) | Full board + team mapping |
| **Lever** | Postings v0 JSON API | Full board extraction |
| **SmartRecruiters** | Postings v1 REST API | Offset pagination |
| **Workday CX** | Career Experience REST API | Offset pagination |

- **3,197+ Pre-Indexed Employers**: Instant company lookup backed by SQLite FTS5 BM25 ranking.
- **Autonomous Career Resolver**: Fingerprints unlisted company domains to detect their underlying ATS engine automatically.
- **Offline Dataset Fallback**: Continues operating with bundled verified listings when the local backend is offline.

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
│   │   ├── adapters/          # Direct ATS adapters (Greenhouse, Ashby, Lever, SmartRecruiters, Workday)
│   │   ├── components/        # SearchView, FoundJobsView, TrackerView, ProfileView, SettingsView
│   │   ├── db/                # Dexie.js IndexedDB schema
│   │   ├── store/             # Zustand state management
│   │   └── utils/             # Backend client, AI service, LaTeX generator, updater
│   └── electron/              # Desktop Electron shell
│
├── backend/jobscrap/          # JobScrap v0.5.0-alpha Direct Career Engine (FastAPI + SQLite FTS5)
│   ├── api.py                 # REST API (/health, /stats, /companies, /search, /sync, /export)
│   └── jobscrap/              # ATS engines, 3,197+ company catalog, resolver, dedup, JobStore
│
├── CONTRIBUTING.md            # Fork, local setup, and pull request guide
├── SECURITY.md                # Security controls and vulnerability reporting
└── LICENSE                    # MIT License
```

---

## Quickstart

### Prerequisites

- **Node.js**: `v20+`
- **Python**: `3.10+` (optional, required only for live local ATS scraping)

### 1. Clone the Repository

```bash
git clone https://github.com/bytebldr/jobfinder.git
cd jobfinder
```

### 2. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Start the JobScrap Backend (Optional)

```bash
cd backend
pip install -r requirements.txt
cd jobscrap
python -m uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

---

## Backend REST API

When running the local FastAPI server on port `8000`, the following endpoints are exposed:

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service status, version, catalog size, and stored job counts |
| `GET` | `/stats` | Employer breakdown by ATS engine and industry |
| `GET` | `/companies` | SQLite FTS5 BM25 search across cataloged employers |
| `GET` | `/companies/{target}/jobs` | Live job extraction for a specific company or domain |
| `GET` | `/search` | Filtered search against `jobs.db` (or `live=true` for live ATS sweep) |
| `POST` | `/sync` | Queue a background incremental sync across matching companies |
| `GET` | `/export` | Export cataloged companies as `json` or `csv` |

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

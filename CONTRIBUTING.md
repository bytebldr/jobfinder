# Contributing to JobFinder

Thank you for your interest in contributing to **JobFinder**. This guide covers everything you need to fork the repository, run the project locally, follow project conventions, and submit a pull request.

---

## Quick Fork & Setup Workflow

### 1. Fork and Clone

1. Click **Fork** on [github.com/bytebldr/jobfinder](https://github.com/bytebldr/jobfinder).
2. Clone your fork and configure the `upstream` remote so you can stay synced:

```bash
git clone https://github.com/<your-username>/jobfinder.git
cd jobfinder
git remote add upstream https://github.com/bytebldr/jobfinder.git
```

### 2. Create a Feature Branch

Always branch off an up-to-date `master`:

```bash
git checkout master
git pull upstream master
git checkout -b feat/short-descriptive-name
```

Use clear branch prefixes:
- `feat/` for new features
- `fix/` for bug fixes
- `docs/` for documentation updates
- `refactor/` for code structure improvements

---

## Local Development Environment

### Prerequisites

- **Node.js**: `v20+` and `npm`
- **Python**: `3.10+` (optional, for the `JobScrap v0.5` backend)

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The development server runs at `http://localhost:5173`.

### Backend Setup (`JobScrap v0.5.0-alpha`)

```bash
cd backend
pip install -r requirements.txt
cd jobscrap
python -m uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

The FastAPI server runs at `http://localhost:8000` (interactive API docs at `http://localhost:8000/docs`).

---

## Project Architecture

| Path | Responsibility |
|---|---|
| `frontend/src/adapters/` | Direct ATS adapters (`greenhouse`, `ashby`, `lever`, `smartrecruiters`, `workday`) and response normalization |
| `frontend/src/components/` | UI views (`SearchView`, `FoundJobsView`, `TrackerView`, `ProfileView`, `SettingsView`) |
| `frontend/src/db/` | Dexie.js IndexedDB schema and local persistence helpers |
| `frontend/src/store/` | Zustand state stores (`useUIStore`, `useDiscoveredJobsStore`) |
| `frontend/src/utils/` | Backend HTTP client, AI resume tailoring, LaTeX generator, updater |
| `backend/jobscrap/` | Embedded `JobScrap v0.5.0-alpha` FastAPI service, 3,197+ company catalog, and ATS engines |

---

## Engineering & Design Standards

### UI & Styling Rules

- **Design System**: Use `@astryxdesign/core` components and CSS variables from `frontend/src/index.css`.
- **Dual Theme Support**: Every new component or style must work cleanly in both **Dark** (`#141415`) and **Light** (`#fafafa`) Graphite themes with at least `4.5:1` text contrast.
- **Typography**: Use `Plus Jakarta Sans` for UI copy and `JetBrains Mono` with `tabular-nums` for counts, metrics, and dates.
- **Restraint**: Avoid neon/hue gradients, heavy drop shadows, decorative emoji in interface labels, and bouncy hover transforms.

### Code Quality

- Keep TypeScript strict with zero `tsc -b` errors.
- Validate external inputs and preserve local-first privacy (never send user profile data to unauthorized servers).
- Keep pull requests focused on a single concern with minimal, surgical diffs.

---

## Verification Checklist

Before opening a pull request, run:

1. **Frontend Type Check & Production Build**:
   ```bash
   cd frontend
   npm run build
   ```
2. **Backend Unit & Integration Tests** (if modifying `backend/`):
   ```bash
   cd backend/jobscrap
   python -m unittest discover tests
   ```
3. **Clean Workspace Check**:
   Ensure you have not committed `frontend/dist/`, `frontend/release/`, `.env` files, API keys, or local `jobs.db` artifacts.

---

## Submitting a Pull Request

1. Push your branch to your fork:
   ```bash
   git push origin feat/short-descriptive-name
   ```
2. Open a Pull Request against `bytebldr/jobfinder` (`master`).
3. Describe **what** changed, **why** it was needed, and **how** you verified it (include screenshots for UI changes in both Dark and Light themes).
